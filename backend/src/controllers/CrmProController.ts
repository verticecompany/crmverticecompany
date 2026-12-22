import { Request, Response } from "express";
import AppError from "../errors/AppError";
import Inventory from "../models/Inventory";
import LeadSale from "../models/LeadSale";
import LeadPipeline from "../models/LeadPipeline";
import User from "../models/User";
import Queue from "../models/Queue";
import Tag from "../models/Tag";
import Contact from "../models/Contact";
import CrmLossReason from "../models/CrmLossReason";
import CrmFollowUpCadence from "../models/CrmFollowUpCadence";
import CrmCadenceEnrollment from "../models/CrmCadenceEnrollment";
import CrmRecoveryCampaign from "../models/CrmRecoveryCampaign";
import CrmDocumentTemplate from "../models/CrmDocumentTemplate";
import CrmDocument from "../models/CrmDocument";
import CrmScheduledReport from "../models/CrmScheduledReport";
import CrmAutomationRule from "../models/CrmAutomationRule";
import {
  checkCrmProPermission,
  getCrmProPermissions,
  saveCrmProPermissions,
  appendCrmProAuditLog,
  listCrmProAuditLogs,
  CrmProModulePermission
} from "../services/CrmProServices/CrmProPermissionsService";
import {
  enrollLeadInCadence,
  processDueCadenceSteps,
  runRecoveryCampaign
} from "../services/CrmProServices/CadenceAndRecoveryService";
import {
  createProposalDocument,
  sendDocumentForSignature,
  signPublicDocumentByToken
} from "../services/CrmProServices/DocumentProposalService";
import {
  getForecastAndCrmReports,
  sendScheduledReportNow,
  previewBaseCleanup,
  executeBaseCleanup
} from "../services/CrmProServices/ReportsForecastAndCleanupService";
import { runTimedCrmAutomationsJob } from "../services/LeadSalesServices/EvaluateCrmAutomationsService";

async function ensurePerm(
  req: Request,
  action: keyof CrmProModulePermission
): Promise<{ companyId: number; userId: number }> {
  const user = req.user as any;
  if (!user?.companyId) throw new AppError("ERR_SESSION_EXPIRED", 401);
  const ok = await checkCrmProPermission(user, action);
  if (!ok) {
    throw new AppError("Sem permissão para esta ação no módulo CRM Pro.", 403);
  }
  return { companyId: Number(user.companyId), userId: Number(user.id) };
}

export const getOptions = async (req: Request, res: Response): Promise<Response> => {
  const { companyId } = await ensurePerm(req, "view");
  const [leads, pipelines, users, queues, tags, products, contacts, lossReasons] = await Promise.all([
    LeadSale.findAll({
      where: { companyId },
      attributes: ["id", "name", "status", "value", "pipelineId", "contactId", "responsibleId"],
      order: [["updatedAt", "DESC"]],
      limit: 200
    }),
    LeadPipeline.findAll({ where: { companyId }, order: [["id", "ASC"]] }),
    User.findAll({ where: { companyId }, attributes: ["id", "name", "email"] }),
    Queue.findAll({ where: { companyId }, attributes: ["id", "name"] }),
    Tag.findAll({ where: { companyId }, attributes: ["id", "name", "color"] }),
    Inventory.findAll({ where: { companyId }, order: [["name", "ASC"]], limit: 500 }),
    Contact.findAll({
      where: { companyId, active: true },
      attributes: ["id", "name", "number", "email"],
      order: [["updatedAt", "DESC"]],
      limit: 200
    }),
    CrmLossReason.findAll({ where: { companyId }, order: [["sortOrder", "ASC"], ["name", "ASC"]] })
  ]);

  return res.json({ leads, pipelines, users, queues, tags, products, contacts, lossReasons });
};

// -------------------- PRODUCTS & SERVICES --------------------

export const listCatalog = async (req: Request, res: Response): Promise<Response> => {
  const { companyId } = await ensurePerm(req, "view");
  const items = await Inventory.findAll({ where: { companyId }, order: [["updatedAt", "DESC"]] });
  return res.json(items);
};

export const saveCatalogItem = async (req: Request, res: Response): Promise<Response> => {
  const { companyId, userId } = await ensurePerm(req, "manageProducts");
  const body = req.body || {};
  const name = String(body.name || "").trim();
  if (!name) throw new AppError("Nome do produto ou serviço é obrigatório.", 400);

  const payload = {
    companyId,
    name,
    itemType: body.itemType || "product",
    price: Number(body.price || 0),
    costPrice: body.costPrice != null && body.costPrice !== "" ? Number(body.costPrice) : null,
    billingRecurrence: body.billingRecurrence || "one_time",
    unitLabel: body.unitLabel || null,
    sku: body.sku || null,
    quantity: body.itemType === "service" ? 999999 : Number(body.quantity ?? 0),
    currency: body.currency || "BRL",
    category: body.category || null,
    description: body.description || null,
    status: body.status || "in_stock"
  };

  let record: Inventory;
  if (req.params.id) {
    const existing = await Inventory.findOne({ where: { id: Number(req.params.id), companyId } });
    if (!existing) throw new AppError("Item não encontrado.", 404);
    await existing.update(payload as any);
    record = existing;
  } else {
    record = await Inventory.create(payload as any);
  }

  await appendCrmProAuditLog(companyId, {
    userId,
    action: req.params.id ? "update" : "create",
    entity: "inventory_item",
    entityId: record.id,
    details: { name: record.name, itemType: (record as any).itemType }
  });
  return res.status(req.params.id ? 200 : 201).json(record);
};

export const deleteCatalogItem = async (req: Request, res: Response): Promise<Response> => {
  const { companyId, userId } = await ensurePerm(req, "manageProducts");
  const existing = await Inventory.findOne({ where: { id: Number(req.params.id), companyId } });
  if (!existing) throw new AppError("Item não encontrado.", 404);
  await existing.destroy();
  await appendCrmProAuditLog(companyId, {
    userId,
    action: "delete",
    entity: "inventory_item",
    entityId: req.params.id
  });
  return res.json({ deleted: true });
};

export const linkProductsToOpportunity = async (req: Request, res: Response): Promise<Response> => {
  const { companyId, userId } = await ensurePerm(req, "view");
  const lead = await LeadSale.findOne({ where: { id: Number(req.params.leadId), companyId } });
  if (!lead) throw new AppError("Oportunidade não encontrada.", 404);

  const items = Array.isArray(req.body?.items) ? req.body.items : [];
  const totalValue = items.reduce(
    (sum: number, it: any) => sum + Number(it.quantity || 1) * Number(it.unitPrice || 0),
    0
  );

  await lead.update({
    products: items,
    ...(req.body?.syncValue !== false ? { value: Math.round(totalValue) } : {})
  } as any);

  await appendCrmProAuditLog(companyId, {
    userId,
    action: "link_products",
    entity: "lead_sale",
    entityId: lead.id,
    details: { count: items.length, totalValue }
  });
  return res.json(lead);
};

// -------------------- FOLLOW-UP CADENCES --------------------

export const listCadences = async (req: Request, res: Response): Promise<Response> => {
  const { companyId } = await ensurePerm(req, "view");
  const [cadences, enrollments] = await Promise.all([
    CrmFollowUpCadence.findAll({ where: { companyId }, order: [["updatedAt", "DESC"]] }),
    CrmCadenceEnrollment.findAll({
      where: { companyId },
      include: [
        { model: CrmFollowUpCadence, as: "cadence", attributes: ["id", "name"] },
        { model: LeadSale, as: "leadSale", attributes: ["id", "name", "status"] },
        { model: Contact, as: "contact", attributes: ["id", "name", "number"] }
      ],
      order: [["updatedAt", "DESC"]],
      limit: 100
    })
  ]);
  return res.json({ cadences, enrollments });
};

export const saveCadence = async (req: Request, res: Response): Promise<Response> => {
  const { companyId, userId } = await ensurePerm(req, "manageCadences");
  const body = req.body || {};
  const name = String(body.name || "").trim();
  if (!name) throw new AppError("Nome da cadência é obrigatório.", 400);

  const payload = {
    companyId,
    name,
    active: body.active !== undefined ? Boolean(body.active) : true,
    pipelineId: body.pipelineId ? Number(body.pipelineId) : null,
    stageKey: body.stageKey || null,
    triggerNoReplyHours: Number(body.triggerNoReplyHours || 24),
    stopOnReply: body.stopOnReply !== undefined ? Boolean(body.stopOnReply) : true,
    dailyMaxSendsPerLead: Math.max(1, Number(body.dailyMaxSendsPerLead || 2)),
    respectBusinessHours:
      body.respectBusinessHours !== undefined ? Boolean(body.respectBusinessHours) : true,
    steps: Array.isArray(body.steps) ? body.steps : []
  };

  let record: CrmFollowUpCadence;
  if (req.params.id) {
    const existing = await CrmFollowUpCadence.findOne({
      where: { id: Number(req.params.id), companyId }
    });
    if (!existing) throw new AppError("Cadência não encontrada.", 404);
    await existing.update(payload);
    record = existing;
  } else {
    record = await CrmFollowUpCadence.create(payload as any);
  }

  await appendCrmProAuditLog(companyId, {
    userId,
    action: req.params.id ? "update" : "create",
    entity: "crm_follow_up_cadence",
    entityId: record.id
  });
  return res.status(req.params.id ? 200 : 201).json(record);
};

export const deleteCadence = async (req: Request, res: Response): Promise<Response> => {
  const { companyId, userId } = await ensurePerm(req, "manageCadences");
  const existing = await CrmFollowUpCadence.findOne({
    where: { id: Number(req.params.id), companyId }
  });
  if (!existing) throw new AppError("Cadência não encontrada.", 404);
  await CrmCadenceEnrollment.destroy({ where: { cadenceId: existing.id, companyId } });
  await existing.destroy();
  await appendCrmProAuditLog(companyId, {
    userId,
    action: "delete",
    entity: "crm_follow_up_cadence",
    entityId: req.params.id
  });
  return res.json({ deleted: true });
};

export const enrollCadence = async (req: Request, res: Response): Promise<Response> => {
  const { companyId, userId } = await ensurePerm(req, "manageCadences");
  const enr = await enrollLeadInCadence({
    companyId,
    cadenceId: Number(req.params.id),
    leadSaleId: req.body?.leadSaleId ? Number(req.body.leadSaleId) : null,
    contactId: req.body?.contactId ? Number(req.body.contactId) : null
  });
  await appendCrmProAuditLog(companyId, {
    userId,
    action: "enroll",
    entity: "crm_cadence_enrollment",
    entityId: enr.id
  });
  return res.status(201).json(enr);
};

export const runCadencesNow = async (req: Request, res: Response): Promise<Response> => {
  const { companyId } = await ensurePerm(req, "manageCadences");
  const result = await processDueCadenceSteps(companyId);
  return res.json(result);
};

// -------------------- RECOVERY CAMPAIGNS --------------------

export const listRecoveryCampaigns = async (req: Request, res: Response): Promise<Response> => {
  const { companyId } = await ensurePerm(req, "view");
  const list = await CrmRecoveryCampaign.findAll({
    where: { companyId },
    order: [["updatedAt", "DESC"]]
  });
  return res.json(list);
};

export const saveRecoveryCampaign = async (req: Request, res: Response): Promise<Response> => {
  const { companyId, userId } = await ensurePerm(req, "manageRecovery");
  const body = req.body || {};
  const name = String(body.name || "").trim();
  const messageTemplate = String(body.messageTemplate || "").trim();
  if (!name || !messageTemplate) {
    throw new AppError("Nome e mensagem da campanha de recuperação são obrigatórios.", 400);
  }

  const payload = {
    companyId,
    name,
    active: body.active !== undefined ? Boolean(body.active) : true,
    inactivityDays: Math.max(1, Number(body.inactivityDays || 7)),
    queueIds: Array.isArray(body.queueIds) ? body.queueIds.map(Number) : [],
    tagNames: Array.isArray(body.tagNames) ? body.tagNames : [],
    messageTemplate,
    metaTemplateName: body.metaTemplateName || null,
    dailyLimit: Math.max(1, Number(body.dailyLimit || 50)),
    respectWindow24h: body.respectWindow24h !== undefined ? Boolean(body.respectWindow24h) : true
  };

  let record: CrmRecoveryCampaign;
  if (req.params.id) {
    const existing = await CrmRecoveryCampaign.findOne({
      where: { id: Number(req.params.id), companyId }
    });
    if (!existing) throw new AppError("Campanha não encontrada.", 404);
    await existing.update(payload);
    record = existing;
  } else {
    record = await CrmRecoveryCampaign.create(payload as any);
  }

  await appendCrmProAuditLog(companyId, {
    userId,
    action: req.params.id ? "update" : "create",
    entity: "crm_recovery_campaign",
    entityId: record.id
  });
  return res.status(req.params.id ? 200 : 201).json(record);
};

export const deleteRecoveryCampaign = async (req: Request, res: Response): Promise<Response> => {
  const { companyId, userId } = await ensurePerm(req, "manageRecovery");
  const existing = await CrmRecoveryCampaign.findOne({
    where: { id: Number(req.params.id), companyId }
  });
  if (!existing) throw new AppError("Campanha não encontrada.", 404);
  await existing.destroy();
  await appendCrmProAuditLog(companyId, {
    userId,
    action: "delete",
    entity: "crm_recovery_campaign",
    entityId: req.params.id
  });
  return res.json({ deleted: true });
};

export const executeRecoveryCampaign = async (req: Request, res: Response): Promise<Response> => {
  const { companyId, userId } = await ensurePerm(req, "manageRecovery");
  const result = await runRecoveryCampaign(Number(req.params.id), companyId);
  await appendCrmProAuditLog(companyId, {
    userId,
    action: "run_recovery",
    entity: "crm_recovery_campaign",
    entityId: req.params.id,
    details: result
  });
  return res.json(result);
};

// -------------------- DOCUMENTS & PROPOSALS & E-SIGN --------------------

export const listDocumentTemplates = async (req: Request, res: Response): Promise<Response> => {
  const { companyId } = await ensurePerm(req, "view");
  const list = await CrmDocumentTemplate.findAll({
    where: { companyId },
    order: [["updatedAt", "DESC"]]
  });
  return res.json(list);
};

export const saveDocumentTemplate = async (req: Request, res: Response): Promise<Response> => {
  const { companyId, userId } = await ensurePerm(req, "manageDocuments");
  const body = req.body || {};
  const name = String(body.name || "").trim();
  const bodyContent = String(body.bodyContent || "").trim();
  if (!name || !bodyContent) {
    throw new AppError("Nome e conteúdo do template são obrigatórios.", 400);
  }

  const payload = {
    companyId,
    name,
    docType: body.docType || "proposal",
    bodyContent,
    footerText: body.footerText || null,
    active: body.active !== undefined ? Boolean(body.active) : true
  };

  let record: CrmDocumentTemplate;
  if (req.params.id) {
    const existing = await CrmDocumentTemplate.findOne({
      where: { id: Number(req.params.id), companyId }
    });
    if (!existing) throw new AppError("Template não encontrado.", 404);
    await existing.update(payload);
    record = existing;
  } else {
    record = await CrmDocumentTemplate.create(payload as any);
  }

  await appendCrmProAuditLog(companyId, {
    userId,
    action: req.params.id ? "update" : "create",
    entity: "crm_document_template",
    entityId: record.id
  });
  return res.status(req.params.id ? 200 : 201).json(record);
};

export const deleteDocumentTemplate = async (req: Request, res: Response): Promise<Response> => {
  const { companyId, userId } = await ensurePerm(req, "manageDocuments");
  const existing = await CrmDocumentTemplate.findOne({
    where: { id: Number(req.params.id), companyId }
  });
  if (!existing) throw new AppError("Template não encontrado.", 404);
  await existing.destroy();
  await appendCrmProAuditLog(companyId, {
    userId,
    action: "delete",
    entity: "crm_document_template",
    entityId: req.params.id
  });
  return res.json({ deleted: true });
};

export const listDocuments = async (req: Request, res: Response): Promise<Response> => {
  const { companyId } = await ensurePerm(req, "view");
  const docs = await CrmDocument.findAll({
    where: { companyId },
    include: [
      { model: LeadSale, as: "leadSale", attributes: ["id", "name", "status"] },
      { model: Contact, as: "contact", attributes: ["id", "name", "number", "email"] }
    ],
    order: [["updatedAt", "DESC"]],
    limit: 200
  });
  return res.json(docs);
};

export const createDocument = async (req: Request, res: Response): Promise<Response> => {
  const { companyId, userId } = await ensurePerm(req, "manageDocuments");
  const doc = await createProposalDocument({
    companyId,
    createdById: userId,
    templateId: req.body?.templateId ? Number(req.body.templateId) : null,
    leadSaleId: req.body?.leadSaleId ? Number(req.body.leadSaleId) : null,
    contactId: req.body?.contactId ? Number(req.body.contactId) : null,
    title: req.body?.title,
    docType: req.body?.docType,
    customBody: req.body?.customBody,
    items: req.body?.items
  });
  await appendCrmProAuditLog(companyId, {
    userId,
    action: "create",
    entity: "crm_document",
    entityId: doc.id,
    details: { title: doc.title, totalValue: doc.totalValue }
  });
  return res.status(201).json(doc);
};

export const sendDocument = async (req: Request, res: Response): Promise<Response> => {
  const { companyId, userId } = await ensurePerm(req, "manageDocuments");
  const result = await sendDocumentForSignature({
    companyId,
    documentId: Number(req.params.id),
    channels: req.body?.channels,
    recipientEmail: req.body?.recipientEmail
  });
  await appendCrmProAuditLog(companyId, {
    userId,
    action: "send_signature",
    entity: "crm_document",
    entityId: req.params.id
  });
  return res.json(result);
};

export const deleteDocument = async (req: Request, res: Response): Promise<Response> => {
  const { companyId, userId } = await ensurePerm(req, "manageDocuments");
  const doc = await CrmDocument.findOne({ where: { id: Number(req.params.id), companyId } });
  if (!doc) throw new AppError("Documento não encontrado.", 404);
  await doc.destroy();
  await appendCrmProAuditLog(companyId, {
    userId,
    action: "delete",
    entity: "crm_document",
    entityId: req.params.id
  });
  return res.json({ deleted: true });
};

export const getPublicDocument = async (req: Request, res: Response): Promise<Response> => {
  const doc = await CrmDocument.findOne({
    where: { signToken: String(req.params.token) },
    include: [
      { model: LeadSale, as: "leadSale", attributes: ["id", "name"] },
      { model: Contact, as: "contact", attributes: ["id", "name", "email"] }
    ]
  });
  if (!doc) throw new AppError("Documento não encontrado.", 404);
  return res.json(doc);
};

export const signPublicDocument = async (req: Request, res: Response): Promise<Response> => {
  try {
    const doc = await signPublicDocumentByToken({
      token: String(req.params.token),
      signerName: req.body?.signerName,
      signerDocument: req.body?.signerDocument,
      signerEmail: req.body?.signerEmail,
      signatureDataUrl: req.body?.signatureDataUrl,
      signerIp: String(req.headers["x-forwarded-for"] || req.ip || "")
    });
    return res.json(doc);
  } catch (err: any) {
    throw new AppError(err?.message || "Erro ao assinar documento.", 400);
  }
};

// -------------------- LOSS REASONS, FORECAST & SCHEDULED REPORTS --------------------

export const listLossReasons = async (req: Request, res: Response): Promise<Response> => {
  const { companyId } = await ensurePerm(req, "view");
  const reasons = await CrmLossReason.findAll({
    where: { companyId },
    order: [["sortOrder", "ASC"], ["name", "ASC"]]
  });
  return res.json(reasons);
};

export const saveLossReason = async (req: Request, res: Response): Promise<Response> => {
  const { companyId, userId } = await ensurePerm(req, "manageReports");
  const body = req.body || {};
  const name = String(body.name || "").trim();
  if (!name) throw new AppError("Nome do motivo de perda é obrigatório.", 400);

  const payload = {
    companyId,
    name,
    category: body.category || "other",
    sortOrder: Number(body.sortOrder || 0),
    active: body.active !== undefined ? Boolean(body.active) : true
  };

  let record: CrmLossReason;
  if (req.params.id) {
    const existing = await CrmLossReason.findOne({ where: { id: Number(req.params.id), companyId } });
    if (!existing) throw new AppError("Motivo não encontrado.", 404);
    await existing.update(payload);
    record = existing;
  } else {
    record = await CrmLossReason.create(payload as any);
  }

  await appendCrmProAuditLog(companyId, {
    userId,
    action: req.params.id ? "update" : "create",
    entity: "crm_loss_reason",
    entityId: record.id
  });
  return res.status(req.params.id ? 200 : 201).json(record);
};

export const deleteLossReason = async (req: Request, res: Response): Promise<Response> => {
  const { companyId, userId } = await ensurePerm(req, "manageReports");
  const existing = await CrmLossReason.findOne({ where: { id: Number(req.params.id), companyId } });
  if (!existing) throw new AppError("Motivo não encontrado.", 404);
  await existing.destroy();
  await appendCrmProAuditLog(companyId, {
    userId,
    action: "delete",
    entity: "crm_loss_reason",
    entityId: req.params.id
  });
  return res.json({ deleted: true });
};

export const getReportsForecast = async (req: Request, res: Response): Promise<Response> => {
  const { companyId } = await ensurePerm(req, "view");
  const data = await getForecastAndCrmReports(companyId, {
    since: req.query.since ? String(req.query.since) : undefined,
    until: req.query.until ? String(req.query.until) : undefined,
    pipelineId: req.query.pipelineId ? Number(req.query.pipelineId) : undefined,
    responsibleId: req.query.responsibleId ? Number(req.query.responsibleId) : undefined
  });
  return res.json(data);
};

export const listScheduledReports = async (req: Request, res: Response): Promise<Response> => {
  const { companyId } = await ensurePerm(req, "view");
  const list = await CrmScheduledReport.findAll({
    where: { companyId },
    order: [["updatedAt", "DESC"]]
  });
  return res.json(list);
};

export const saveScheduledReport = async (req: Request, res: Response): Promise<Response> => {
  const { companyId, userId } = await ensurePerm(req, "manageReports");
  const body = req.body || {};
  const name = String(body.name || "").trim();
  if (!name) throw new AppError("Nome do agendamento é obrigatório.", 400);

  const payload = {
    companyId,
    name,
    reportType: body.reportType || "sales",
    frequency: body.frequency || "weekly",
    recipientEmails: Array.isArray(body.recipientEmails) ? body.recipientEmails : [],
    filters: body.filters || null,
    active: body.active !== undefined ? Boolean(body.active) : true
  };

  let record: CrmScheduledReport;
  if (req.params.id) {
    const existing = await CrmScheduledReport.findOne({
      where: { id: Number(req.params.id), companyId }
    });
    if (!existing) throw new AppError("Agendamento não encontrado.", 404);
    await existing.update(payload);
    record = existing;
  } else {
    record = await CrmScheduledReport.create(payload as any);
  }

  await appendCrmProAuditLog(companyId, {
    userId,
    action: req.params.id ? "update" : "create",
    entity: "crm_scheduled_report",
    entityId: record.id
  });
  return res.status(req.params.id ? 200 : 201).json(record);
};

export const sendReportNow = async (req: Request, res: Response): Promise<Response> => {
  const { companyId } = await ensurePerm(req, "manageReports");
  const result = await sendScheduledReportNow(Number(req.params.id), companyId);
  return res.json(result);
};

export const deleteScheduledReport = async (req: Request, res: Response): Promise<Response> => {
  const { companyId } = await ensurePerm(req, "manageReports");
  const existing = await CrmScheduledReport.findOne({
    where: { id: Number(req.params.id), companyId }
  });
  if (!existing) throw new AppError("Agendamento não encontrado.", 404);
  await existing.destroy();
  return res.json({ deleted: true });
};

// -------------------- BASE CLEANUP --------------------

export const getCleanupPreview = async (req: Request, res: Response): Promise<Response> => {
  const { companyId } = await ensurePerm(req, "manageBaseCleanup");
  const days = Number(req.query.inactiveDays || 60);
  const data = await previewBaseCleanup(companyId, days);
  return res.json(data);
};

export const runBaseCleanup = async (req: Request, res: Response): Promise<Response> => {
  const { companyId, userId } = await ensurePerm(req, "manageBaseCleanup");
  const mode = req.body?.mode === "delete" ? "delete" : "archive";
  const result = await executeBaseCleanup({
    companyId,
    contactIds: Array.isArray(req.body?.contactIds) ? req.body.contactIds : [],
    mode
  });
  await appendCrmProAuditLog(companyId, {
    userId,
    action: `base_cleanup_${mode}`,
    entity: "contact",
    details: result
  });
  return res.json(result);
};

// -------------------- AUTOMATIONS PRO --------------------

export const listAutomations = async (req: Request, res: Response): Promise<Response> => {
  const { companyId } = await ensurePerm(req, "view");
  const rules = await CrmAutomationRule.findAll({
    where: { companyId },
    order: [["updatedAt", "DESC"]]
  });
  return res.json(rules);
};

export const saveAutomation = async (req: Request, res: Response): Promise<Response> => {
  const { companyId, userId } = await ensurePerm(req, "manageAutomations");
  const body = req.body || {};
  const name = String(body.name || "").trim();
  if (!name) throw new AppError("Nome da automação é obrigatório.", 400);

  const payload = {
    companyId,
    name,
    active: body.active !== undefined ? Boolean(body.active) : true,
    triggerType: body.triggerType || "stage_entered",
    triggerConfig: body.triggerConfig || {},
    actionType: body.actionType || "create_task",
    actionConfig: body.actionConfig || {}
  };

  let record: CrmAutomationRule;
  if (req.params.id) {
    const existing = await CrmAutomationRule.findOne({
      where: { id: Number(req.params.id), companyId }
    });
    if (!existing) throw new AppError("Automação não encontrada.", 404);
    await existing.update(payload);
    record = existing;
  } else {
    record = await CrmAutomationRule.create(payload as any);
  }

  await appendCrmProAuditLog(companyId, {
    userId,
    action: req.params.id ? "update" : "create",
    entity: "crm_automation_rule",
    entityId: record.id,
    details: { triggerType: record.triggerType, actionType: record.actionType }
  });
  return res.status(req.params.id ? 200 : 201).json(record);
};

export const deleteAutomation = async (req: Request, res: Response): Promise<Response> => {
  const { companyId, userId } = await ensurePerm(req, "manageAutomations");
  const existing = await CrmAutomationRule.findOne({
    where: { id: Number(req.params.id), companyId }
  });
  if (!existing) throw new AppError("Automação não encontrada.", 404);
  await existing.destroy();
  await appendCrmProAuditLog(companyId, {
    userId,
    action: "delete",
    entity: "crm_automation_rule",
    entityId: req.params.id
  });
  return res.json({ deleted: true });
};

export const runTimedAutomationsNow = async (req: Request, res: Response): Promise<Response> => {
  const { companyId } = await ensurePerm(req, "manageAutomations");
  const result = await runTimedCrmAutomationsJob(companyId);
  return res.json(result);
};

// -------------------- PERMISSIONS & AUDIT --------------------

export const getPermissions = async (req: Request, res: Response): Promise<Response> => {
  const { companyId } = await ensurePerm(req, "view");
  const permissions = await getCrmProPermissions(companyId);
  return res.json(permissions);
};

export const updatePermissions = async (req: Request, res: Response): Promise<Response> => {
  const { companyId, userId } = await ensurePerm(req, "view");
  const profile = String((req.user as any)?.profile || "").toLowerCase();
  if (!(req.user as any)?.super && profile !== "admin") {
    throw new AppError("Apenas administradores podem alterar permissões.", 403);
  }
  const saved = await saveCrmProPermissions(companyId, req.body || {});
  await appendCrmProAuditLog(companyId, {
    userId,
    action: "update_permissions",
    entity: "crm_pro_permissions",
    details: saved
  });
  return res.json(saved);
};

export const getAuditLogs = async (req: Request, res: Response): Promise<Response> => {
  const { companyId } = await ensurePerm(req, "view");
  const logs = await listCrmProAuditLogs(companyId);
  return res.json(logs);
};
