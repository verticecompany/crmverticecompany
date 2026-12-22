import { Request, Response } from "express";
import path from "path";
import fs from "fs";
import multer from "multer";
import { Op } from "sequelize";
import AppError from "../errors/AppError";
import CaptureForm from "../models/CaptureForm";
import CaptureFormField from "../models/CaptureFormField";
import CaptureSubmission from "../models/CaptureSubmission";
import MetaPageConnection from "../models/MetaPageConnection";
import MetaLeadForm from "../models/MetaLeadForm";
import MetaLeadMapping from "../models/MetaLeadMapping";
import CapiEventLog from "../models/CapiEventLog";
import TrackingLink from "../models/TrackingLink";
import LandingPage from "../models/LandingPage";
import LeadPipeline from "../models/LeadPipeline";
import Queue from "../models/Queue";
import User from "../models/User";
import Whatsapp from "../models/Whatsapp";
import Prompt from "../models/Prompt";
import { FlowBuilderModel } from "../models/FlowBuilder";
import Tag from "../models/Tag";
import Company from "../models/Company";
import Setting from "../models/Setting";
import {
  checkUserCapturePermission,
  getCaptureRolePermissions,
  saveCaptureRolePermissions,
  appendCaptureAuditLog,
  listCaptureAuditLogs
} from "../services/CaptureServices/CapturePermissionsService";
import {
  processFormSubmission,
  processCapturedLead
} from "../services/CaptureServices/CaptureProcessingService";
import { sendCapiEvent, resolveTenantCapiConfig } from "../services/CaptureServices/CapiService";
import {
  connectMetaPageConnection,
  importExistingFacebookConnections,
  syncMetaPageLeadForms,
  importRetroactiveMetaLeads,
  getPaidTrafficDashboard,
  REQUIRED_META_LEAD_PERMISSIONS
} from "../services/CaptureServices/MetaCaptureService";
import {
  buildTrackingWhatsAppUrl,
  resolvePublicRedirectUrl
} from "../services/CaptureServices/TrackingLinkService";

const publicUploadsDir = path.resolve(__dirname, "..", "..", "public", "capture_uploads");
fs.mkdirSync(publicUploadsDir, { recursive: true });

export const publicCaptureUpload = multer({
  storage: multer.diskStorage({
    destination: (_req, _file, cb) => cb(null, publicUploadsDir),
    filename: (_req, file, cb) => {
      const safeName = String(file.originalname || "arquivo")
        .replace(/[^a-zA-Z0-9._-]+/g, "_")
        .slice(0, 80);
      cb(null, `${Date.now()}_${Math.random().toString(36).slice(2, 8)}_${safeName}`);
    }
  }),
  limits: { fileSize: 15 * 1024 * 1024 }
});

function sanitizeSlug(raw: string, prefix = "item"): string {
  const cleaned = String(raw || "")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9-]+/g, "-")
    .replace(/-+/g, "-")
    .replace(/^-|-$/g, "");
  return cleaned || `${prefix}-${Date.now().toString(36)}`;
}

async function ensurePermission(
  req: Request,
  action: "view" | "create" | "edit" | "delete"
): Promise<{ companyId: number; userId: number }> {
  const user = req.user as any;
  if (!user?.companyId) {
    throw new AppError("ERR_SESSION_EXPIRED", 401);
  }
  const allowed = await checkUserCapturePermission(user, action);
  if (!allowed) {
    throw new AppError("Sem permissão para esta ação no módulo Captação.", 403);
  }
  return { companyId: Number(user.companyId), userId: Number(user.id) };
}

export const getOptions = async (req: Request, res: Response): Promise<Response> => {
  const { companyId } = await ensurePermission(req, "view");
  const [pipelines, queues, users, whatsapps, flows, prompts, tags, company] = await Promise.all([
    LeadPipeline.findAll({ where: { companyId }, order: [["id", "ASC"]] }),
    Queue.findAll({ where: { companyId }, order: [["name", "ASC"]] }),
    User.findAll({ where: { companyId }, attributes: ["id", "name", "email", "profile"] }),
    Whatsapp.findAll({ where: { companyId }, attributes: ["id", "name", "channel", "status", "number"] }),
    FlowBuilderModel.findAll({ where: { company_id: companyId }, attributes: ["id", "name"] }),
    Prompt.findAll({ where: { companyId }, attributes: ["id", "name"] }),
    Tag.findAll({ where: { companyId }, attributes: ["id", "name", "color"] }),
    Company.findByPk(companyId, { attributes: ["id", "name"] })
  ]);

  return res.json({
    pipelines,
    queues,
    users,
    whatsapps,
    flows,
    prompts,
    tags,
    company,
    requiredMetaPermissions: REQUIRED_META_LEAD_PERMISSIONS
  });
};

export const getOverview = async (req: Request, res: Response): Promise<Response> => {
  const { companyId } = await ensurePermission(req, "view");
  const [
    formsCount,
    activeFormsCount,
    submissionsCount,
    qualifiedCount,
    leadsCreatedCount,
    metaPagesCount,
    metaFormsCount,
    capiSentCount,
    capiErrorCount,
    trackingLinks,
    landingPages,
    recentSubmissions
  ] = await Promise.all([
    CaptureForm.count({ where: { companyId } }),
    CaptureForm.count({ where: { companyId, active: true } }),
    CaptureSubmission.count({ where: { companyId } }),
    CaptureSubmission.count({ where: { companyId, qualified: true } }),
    CaptureSubmission.count({ where: { companyId, leadSaleId: { [Op.ne]: null } } }),
    MetaPageConnection.count({ where: { companyId } }),
    MetaLeadForm.count({ where: { companyId } }),
    CapiEventLog.count({ where: { companyId, status: "sent" } }),
    CapiEventLog.count({ where: { companyId, status: "error" } }),
    TrackingLink.findAll({ where: { companyId } }),
    LandingPage.findAll({ where: { companyId } }),
    CaptureSubmission.findAll({
      where: { companyId },
      order: [["createdAt", "DESC"]],
      limit: 12
    })
  ]);

  const trackingClicks = trackingLinks.reduce((acc, item) => acc + Number(item.clicksCount || 0), 0);
  const trackingConversations = trackingLinks.reduce(
    (acc, item) => acc + Number(item.conversationsCount || 0),
    0
  );
  const landingViews = landingPages.reduce((acc, item) => acc + Number(item.viewsCount || 0), 0);

  return res.json({
    formsCount,
    activeFormsCount,
    submissionsCount,
    qualifiedCount,
    leadsCreatedCount,
    metaPagesCount,
    metaFormsCount,
    capiSentCount,
    capiErrorCount,
    trackingLinksCount: trackingLinks.length,
    trackingClicks,
    trackingConversations,
    landingPagesCount: landingPages.length,
    landingViews,
    recentSubmissions
  });
};

// -------------------- 1.1 CAPTURE FORMS --------------------

export const listForms = async (req: Request, res: Response): Promise<Response> => {
  const { companyId } = await ensurePermission(req, "view");
  const forms = await CaptureForm.findAll({
    where: { companyId },
    include: [{ model: CaptureFormField, as: "fields" }],
    order: [
      ["updatedAt", "DESC"],
      [{ model: CaptureFormField, as: "fields" }, "sortOrder", "ASC"]
    ]
  });

  const statsRaw = await CaptureSubmission.findAll({
    where: { companyId, formId: { [Op.ne]: null } },
    attributes: ["formId", "leadSaleId", "status", "qualified"]
  });

  const statsByForm = new Map<number, { total: number; qualified: number; leads: number; errors: number }>();
  for (const row of statsRaw) {
    const fId = Number(row.formId);
    if (!fId) continue;
    const prev = statsByForm.get(fId) || { total: 0, qualified: 0, leads: 0, errors: 0 };
    prev.total += 1;
    if (row.qualified) prev.qualified += 1;
    if (row.leadSaleId) prev.leads += 1;
    if (row.status === "error") prev.errors += 1;
    statsByForm.set(fId, prev);
  }

  const enriched = forms.map((f) => ({
    ...f.toJSON(),
    stats: statsByForm.get(f.id) || { total: 0, qualified: 0, leads: 0, errors: 0 }
  }));

  return res.json(enriched);
};

export const getForm = async (req: Request, res: Response): Promise<Response> => {
  const { companyId } = await ensurePermission(req, "view");
  const form = await CaptureForm.findOne({
    where: { id: Number(req.params.id), companyId },
    include: [{ model: CaptureFormField, as: "fields" }],
    order: [[{ model: CaptureFormField, as: "fields" }, "sortOrder", "ASC"]]
  });
  if (!form) throw new AppError("Formulário não encontrado.", 404);
  return res.json(form);
};

async function syncFormFields(formId: number, companyId: number, fields: any[] = []) {
  await CaptureFormField.destroy({ where: { formId, companyId } });
  const list = Array.isArray(fields) ? fields : [];
  for (let i = 0; i < list.length; i++) {
    const item = list[i];
    await CaptureFormField.create({
      formId,
      companyId,
      fieldKey: String(item.fieldKey || `field_${i + 1}`).trim(),
      label: String(item.label || `Campo ${i + 1}`).trim(),
      fieldType: String(item.fieldType || "text"),
      placeholder: item.placeholder || null,
      required: Boolean(item.required),
      validationRegex: item.validationRegex || null,
      options: Array.isArray(item.options) ? item.options : null,
      mapTarget: String(item.mapTarget || item.targetMapping || "custom"),
      sortOrder: Number.isFinite(Number(item.sortOrder)) ? Number(item.sortOrder) : i
    } as any);
  }
}

export const createForm = async (req: Request, res: Response): Promise<Response> => {
  const { companyId, userId } = await ensurePermission(req, "create");
  const body = req.body || {};
  const name = String(body.name || "").trim();
  if (!name) throw new AppError("Nome do formulário é obrigatório.", 400);

  let slug = sanitizeSlug(body.slug || name, "form");
  const exists = await CaptureForm.findOne({ where: { slug } });
  if (exists) slug = `${slug}-${Date.now().toString(36).slice(-4)}`;

  const form = await CaptureForm.create({
    companyId,
    name,
    slug,
    description: body.description || null,
    active: body.active !== undefined ? Boolean(body.active) : body.isActive !== undefined ? Boolean(body.isActive) : true,
    title: body.title || name,
    subtitle: body.subtitle || null,
    buttonText: body.buttonText || "Enviar",
    primaryColor: body.primaryColor || null,
    backgroundColor: body.backgroundColor || null,
    logoUrl: body.logoUrl || null,
    thankYouTitle: body.thankYouTitle || null,
    thankYouMessage: body.thankYouMessage || "Recebemos seus dados! Em breve entraremos em contato.",
    redirectUrl: body.redirectUrl || null,
    pipelineId: body.pipelineId || null,
    stageKey: body.stageKey || "new",
    origin: body.origin || body.originLabel || `Formulário - ${name}`,
    tagNames: Array.isArray(body.tagNames) ? body.tagNames : [],
    distributionMode: body.distributionMode || "queue",
    responsibleUserId: body.responsibleUserId || null,
    queueId: body.queueId || null,
    roundRobinUserIds: Array.isArray(body.roundRobinUserIds) ? body.roundRobinUserIds : [],
    roundRobinCursor: 0,
    minQualifyScore: Number(body.minQualifyScore ?? body.minScoreToQualify ?? 0),
    disqualifyAction: body.disqualifyAction || "contact_only",
    whatsappId: body.whatsappId || null,
    flowId: body.flowId || null,
    promptId: body.promptId || null,
    welcomeMessage: body.welcomeMessage || null,
    welcomeTemplateName: body.welcomeTemplateName || null,
    notifyUserIds: Array.isArray(body.notifyUserIds) ? body.notifyUserIds : [],
    notifyChannels: Array.isArray(body.notifyChannels) ? body.notifyChannels : [],
    webhookUrl: body.webhookUrl || null,
    webhookMethod: body.webhookMethod || "POST",
    webhookHeaders: body.webhookHeaders || null,
    fireCapiLead: body.fireCapiLead !== undefined ? Boolean(body.fireCapiLead) : true,
    capiPixelId: body.capiPixelId || body.pixelId || null
  } as any);

  await syncFormFields(form.id, companyId, body.fields);
  await appendCaptureAuditLog(companyId, {
    userId,
    action: "create",
    entity: "capture_form",
    entityId: form.id,
    details: { name: form.name, slug: form.slug }
  });

  const full = await CaptureForm.findByPk(form.id, {
    include: [{ model: CaptureFormField, as: "fields" }],
    order: [[{ model: CaptureFormField, as: "fields" }, "sortOrder", "ASC"]]
  });
  return res.status(201).json(full);
};

export const updateForm = async (req: Request, res: Response): Promise<Response> => {
  const { companyId, userId } = await ensurePermission(req, "edit");
  const form = await CaptureForm.findOne({
    where: { id: Number(req.params.id), companyId }
  });
  if (!form) throw new AppError("Formulário não encontrado.", 404);

  const body = req.body || {};
  let slug = form.slug;
  if (body.slug && sanitizeSlug(body.slug) !== form.slug) {
    const candidate = sanitizeSlug(body.slug, "form");
    const collision = await CaptureForm.findOne({
      where: { slug: candidate, id: { [Op.ne]: form.id } }
    });
    slug = collision ? `${candidate}-${Date.now().toString(36).slice(-4)}` : candidate;
  }

  const nextActive =
    body.active !== undefined
      ? Boolean(body.active)
      : body.isActive !== undefined
      ? Boolean(body.isActive)
      : form.active;

  await form.update({
    name: body.name !== undefined ? String(body.name).trim() || form.name : form.name,
    slug,
    active: nextActive,
    title: body.title !== undefined ? body.title : form.title,
    subtitle: body.subtitle !== undefined ? body.subtitle : form.subtitle,
    buttonText: body.buttonText !== undefined ? body.buttonText : form.buttonText,
    primaryColor: body.primaryColor !== undefined ? body.primaryColor : form.primaryColor,
    backgroundColor: body.backgroundColor !== undefined ? body.backgroundColor : form.backgroundColor,
    logoUrl: body.logoUrl !== undefined ? body.logoUrl : form.logoUrl,
    thankYouMessage: body.thankYouMessage !== undefined ? body.thankYouMessage : form.thankYouMessage,
    redirectUrl: body.redirectUrl !== undefined ? body.redirectUrl : form.redirectUrl,
    pipelineId: body.pipelineId !== undefined ? body.pipelineId || null : form.pipelineId,
    stageKey: body.stageKey !== undefined ? body.stageKey : form.stageKey,
    origin: body.origin !== undefined ? body.origin : body.originLabel !== undefined ? body.originLabel : form.origin,
    tagNames: body.tagNames !== undefined ? body.tagNames : form.tagNames,
    distributionMode: body.distributionMode !== undefined ? body.distributionMode : form.distributionMode,
    responsibleUserId:
      body.responsibleUserId !== undefined ? body.responsibleUserId || null : form.responsibleUserId,
    queueId: body.queueId !== undefined ? body.queueId || null : form.queueId,
    roundRobinUserIds:
      body.roundRobinUserIds !== undefined ? body.roundRobinUserIds : form.roundRobinUserIds,
    minQualifyScore:
      body.minQualifyScore !== undefined
        ? Number(body.minQualifyScore || 0)
        : body.minScoreToQualify !== undefined
        ? Number(body.minScoreToQualify || 0)
        : form.minQualifyScore,
    disqualifyAction: body.disqualifyAction !== undefined ? body.disqualifyAction : form.disqualifyAction,
    whatsappId: body.whatsappId !== undefined ? body.whatsappId || null : form.whatsappId,
    flowId: body.flowId !== undefined ? body.flowId || null : form.flowId,
    promptId: body.promptId !== undefined ? body.promptId || null : form.promptId,
    welcomeMessage: body.welcomeMessage !== undefined ? body.welcomeMessage : form.welcomeMessage,
    welcomeTemplateName:
      body.welcomeTemplateName !== undefined ? body.welcomeTemplateName : form.welcomeTemplateName,
    notifyUserIds: body.notifyUserIds !== undefined ? body.notifyUserIds : form.notifyUserIds,
    notifyChannels: body.notifyChannels !== undefined ? body.notifyChannels : form.notifyChannels,
    webhookUrl: body.webhookUrl !== undefined ? body.webhookUrl : form.webhookUrl,
    webhookMethod: body.webhookMethod !== undefined ? body.webhookMethod : form.webhookMethod,
    webhookHeaders: body.webhookHeaders !== undefined ? body.webhookHeaders : form.webhookHeaders,
    capiPixelId:
      body.capiPixelId !== undefined
        ? body.capiPixelId
        : body.pixelId !== undefined
        ? body.pixelId
        : form.capiPixelId
  });

  if (Array.isArray(body.fields)) {
    await syncFormFields(form.id, companyId, body.fields);
  }

  await appendCaptureAuditLog(companyId, {
    userId,
    action: "update",
    entity: "capture_form",
    entityId: form.id,
    details: { name: form.name, active: form.active }
  });

  const full = await CaptureForm.findByPk(form.id, {
    include: [{ model: CaptureFormField, as: "fields" }],
    order: [[{ model: CaptureFormField, as: "fields" }, "sortOrder", "ASC"]]
  });
  return res.json(full);
};

export const duplicateForm = async (req: Request, res: Response): Promise<Response> => {
  const { companyId, userId } = await ensurePermission(req, "create");
  const original = await CaptureForm.findOne({
    where: { id: Number(req.params.id), companyId },
    include: [{ model: CaptureFormField, as: "fields" }]
  });
  if (!original) throw new AppError("Formulário não encontrado.", 404);

  const plain: any = original.toJSON();
  const slug = sanitizeSlug(`${plain.slug}-copia-${Date.now().toString(36).slice(-4)}`);
  const copy = await CaptureForm.create({
    ...plain,
    id: undefined,
    createdAt: undefined,
    updatedAt: undefined,
    name: `${plain.name} (Cópia)`,
    slug,
    viewsCount: 0,
    submissionsCount: 0,
    roundRobinCursor: 0
  });
  await syncFormFields(copy.id, companyId, plain.fields || []);
  await appendCaptureAuditLog(companyId, {
    userId,
    action: "duplicate",
    entity: "capture_form",
    entityId: copy.id,
    details: { fromId: original.id }
  });

  const full = await CaptureForm.findByPk(copy.id, {
    include: [{ model: CaptureFormField, as: "fields" }],
    order: [[{ model: CaptureFormField, as: "fields" }, "sortOrder", "ASC"]]
  });
  return res.status(201).json(full);
};

export const deleteForm = async (req: Request, res: Response): Promise<Response> => {
  const { companyId, userId } = await ensurePermission(req, "delete");
  const form = await CaptureForm.findOne({
    where: { id: Number(req.params.id), companyId }
  });
  if (!form) throw new AppError("Formulário não encontrado.", 404);
  await CaptureFormField.destroy({ where: { formId: form.id, companyId } });
  await form.destroy();
  await appendCaptureAuditLog(companyId, {
    userId,
    action: "delete",
    entity: "capture_form",
    entityId: req.params.id,
    details: { name: form.name }
  });
  return res.json({ deleted: true });
};

export const listSubmissions = async (req: Request, res: Response): Promise<Response> => {
  const { companyId } = await ensurePermission(req, "view");
  const where: any = { companyId };
  if (req.query.formId) where.formId = Number(req.query.formId);
  if (req.query.sourceType) where.sourceType = String(req.query.sourceType);
  if (req.query.status) where.status = String(req.query.status);

  const submissions = await CaptureSubmission.findAll({
    where,
    order: [["createdAt", "DESC"]],
    limit: Math.min(Number(req.query.limit || 100), 300)
  });
  return res.json(submissions);
};

export const reprocessSubmission = async (req: Request, res: Response): Promise<Response> => {
  const { companyId, userId } = await ensurePermission(req, "edit");
  const submission = await CaptureSubmission.findOne({
    where: { id: Number(req.params.id), companyId }
  });
  if (!submission) throw new AppError("Submissão não encontrada.", 404);

  if (submission.formId) {
    const form = await CaptureForm.findOne({
      where: { id: submission.formId, companyId },
      include: [{ model: CaptureFormField, as: "fields" }],
      order: [[{ model: CaptureFormField, as: "fields" }, "sortOrder", "ASC"]]
    });
    if (!form) throw new AppError("Formulário de origem não encontrado.", 404);

    const reprocessed = await processFormSubmission({
      form,
      fields: form.fields || [],
      body: (submission.payload as Record<string, any>) || {},
      ipAddress: submission.ipAddress,
      userAgent: submission.userAgent
    });
    await appendCaptureAuditLog(companyId, {
      userId,
      action: "reprocess",
      entity: "capture_submission",
      entityId: submission.id,
      details: { newSubmissionId: reprocessed.id }
    });
    return res.json(reprocessed);
  }

  const raw = (submission.payload as Record<string, any>) || {};
  const result = await processCapturedLead({
    companyId,
    sourceType: (submission.sourceType as any) || "lead_ads",
    metaLeadFormId: submission.metaLeadFormId,
    name: raw.name || raw.full_name || "Lead reprocessado",
    email: raw.email || null,
    phone: raw.phone || raw.phone_number || null,
    rawPayload: raw,
    fireCapiLead: true
  });

  await submission.update({
    status: result.deduplicated ? "duplicate" : "created",
    contactId: result.contactId,
    leadSaleId: result.leadSaleId,
    errorMessage: null
  });
  await appendCaptureAuditLog(companyId, {
    userId,
    action: "reprocess",
    entity: "capture_submission",
    entityId: submission.id
  });
  return res.json(submission);
};

// -------------------- PUBLIC CAPTURE ENDPOINTS --------------------

export const getPublicForm = async (req: Request, res: Response): Promise<Response> => {
  const form = await CaptureForm.findOne({
    where: { slug: String(req.params.slug), active: true },
    include: [{ model: CaptureFormField, as: "fields" }],
    order: [[{ model: CaptureFormField, as: "fields" }, "sortOrder", "ASC"]]
  });
  if (!form) throw new AppError("Formulário não encontrado ou inativo.", 404);

  await form.increment("viewsCount", { by: 1 });
  const company = await Company.findByPk(form.companyId, { attributes: ["id", "name"] });
  const themeSetting = await Setting.findOne({
    where: { companyId: form.companyId, key: "theme_colors" }
  }).catch(() => null);

  let brandColors: any = null;
  if (themeSetting?.value) {
    try {
      brandColors = JSON.parse(themeSetting.value);
    } catch {
      brandColors = null;
    }
  }

  return res.json({
    id: form.id,
    slug: form.slug,
    name: form.name,
    title: form.title || form.name,
    subtitle: form.subtitle,
    buttonText: form.buttonText || "Enviar",
    primaryColor: form.primaryColor || brandColors?.primary || "#1976d2",
    backgroundColor: form.backgroundColor || "#f4f6f8",
    logoUrl: form.logoUrl,
    thankYouMessage: form.thankYouMessage,
    redirectUrl: form.redirectUrl,
    capiPixelId: form.capiPixelId,
    companyName: company?.name || "",
    fields: (form.fields || []).map((f) => ({
      id: f.id,
      fieldKey: f.fieldKey,
      label: f.label,
      fieldType: f.fieldType,
      placeholder: f.placeholder,
      required: f.required,
      validationRegex: f.validationRegex,
      options: f.options,
      mapTarget: f.mapTarget,
      sortOrder: f.sortOrder
    }))
  });
};

export const uploadPublicFormFile = async (req: Request, res: Response): Promise<Response> => {
  const form = await CaptureForm.findOne({
    where: { slug: String(req.params.slug), active: true }
  });
  if (!form) throw new AppError("Formulário não encontrado.", 404);
  const file = (req as any).file;
  if (!file) throw new AppError("Nenhum arquivo enviado.", 400);

  return res.status(201).json({
    filename: file.filename,
    originalName: file.originalname,
    url: `/public/capture_uploads/${file.filename}`
  });
};

export const submitPublicForm = async (req: Request, res: Response): Promise<Response> => {
  const form = await CaptureForm.findOne({
    where: { slug: String(req.params.slug), active: true },
    include: [{ model: CaptureFormField, as: "fields" }],
    order: [[{ model: CaptureFormField, as: "fields" }, "sortOrder", "ASC"]]
  });
  if (!form) throw new AppError("Formulário não encontrado ou inativo.", 404);

  try {
    const submission = await processFormSubmission({
      form,
      fields: form.fields || [],
      body: req.body || {},
      ipAddress: String(req.headers["x-forwarded-for"] || req.ip || ""),
      userAgent: String(req.headers["user-agent"] || ""),
      eventSourceUrl: String(req.headers.referer || req.body?.eventSourceUrl || "")
    });

    return res.status(201).json({
      success: true,
      submissionId: submission.id,
      qualified: submission.qualified,
      computedScore: submission.computedScore,
      thankYouMessage: form.thankYouMessage,
      redirectUrl: form.redirectUrl
    });
  } catch (err: any) {
    throw new AppError(err?.message || "Erro ao enviar formulário.", 400);
  }
};

export const getPublicFormEmbedJs = async (req: Request, res: Response): Promise<Response> => {
  const slug = String(req.params.slug || "").replace(/[^a-zA-Z0-9_-]/g, "");
  const frontendBase = String(process.env.FRONTEND_URL || "").replace(/\/+$/, "");
  const targetUrl = `${frontendBase}/f/${slug}?embed=1`;

  const script = `(function(){
  var targetId = "vertice-form-${slug}";
  var container = document.getElementById(targetId) || (document.currentScript && document.currentScript.parentNode);
  if (!container) return;
  var iframe = document.createElement("iframe");
  iframe.src = "${targetUrl}";
  iframe.style.width = "100%";
  iframe.style.minHeight = "560px";
  iframe.style.border = "0";
  iframe.style.borderRadius = "12px";
  iframe.setAttribute("loading", "lazy");
  container.appendChild(iframe);
})();`;

  res.setHeader("Content-Type", "application/javascript; charset=utf-8");
  return res.send(script);
};

// -------------------- 1.2 META LEAD ADS --------------------

export const listMetaPages = async (req: Request, res: Response): Promise<Response> => {
  const { companyId } = await ensurePermission(req, "view");
  const pages = await MetaPageConnection.findAll({
    where: { companyId },
    include: [
      {
        model: MetaLeadForm,
        as: "leadForms",
        include: [{ model: MetaLeadMapping, as: "mappings" }]
      }
    ],
    order: [["updatedAt", "DESC"]]
  });
  return res.json(pages);
};

export const connectMetaPage = async (req: Request, res: Response): Promise<Response> => {
  const { companyId, userId } = await ensurePermission(req, "create");
  const body = req.body || {};
  if (!body.pageId || !body.accessToken) {
    throw new AppError("pageId e accessToken da página Meta são obrigatórios.", 400);
  }
  const conn = await connectMetaPageConnection({
    companyId,
    pageId: String(body.pageId).trim(),
    pageName: body.pageName,
    instagramAccountId: body.instagramAccountId,
    accessToken: String(body.accessToken).trim(),
    adAccountId: body.adAccountId,
    adAccountName: body.adAccountName,
    pixelId: body.pixelId,
    pixelName: body.pixelName,
    capiAccessToken: body.capiAccessToken
  });
  await appendCaptureAuditLog(companyId, {
    userId,
    action: "connect_meta_page",
    entity: "meta_page_connection",
    entityId: conn.id,
    details: { pageId: conn.pageId, pageName: conn.pageName }
  });
  return res.status(201).json(conn);
};

export const deleteMetaPage = async (req: Request, res: Response): Promise<Response> => {
  const { companyId, userId } = await ensurePermission(req, "delete");
  const conn = await MetaPageConnection.findOne({
    where: { id: Number(req.params.id), companyId }
  });
  if (!conn) throw new AppError("Conexão Meta não encontrada.", 404);
  await conn.destroy();
  await appendCaptureAuditLog(companyId, {
    userId,
    action: "delete",
    entity: "meta_page_connection",
    entityId: req.params.id
  });
  return res.json({ deleted: true });
};

export const importExistingMetaPages = async (req: Request, res: Response): Promise<Response> => {
  const { companyId, userId } = await ensurePermission(req, "create");
  const imported = await importExistingFacebookConnections(companyId);
  await appendCaptureAuditLog(companyId, {
    userId,
    action: "import_existing_meta",
    entity: "meta_page_connection",
    details: { importedCount: imported.length }
  });
  return res.json({ importedCount: imported.length, pages: imported });
};

export const syncMetaForms = async (req: Request, res: Response): Promise<Response> => {
  const { companyId, userId } = await ensurePermission(req, "edit");
  const forms = await syncMetaPageLeadForms(companyId, Number(req.params.id));
  await appendCaptureAuditLog(companyId, {
    userId,
    action: "sync_meta_forms",
    entity: "meta_page_connection",
    entityId: req.params.id,
    details: { count: forms.length }
  });
  return res.json(forms);
};

export const listMetaForms = async (req: Request, res: Response): Promise<Response> => {
  const { companyId } = await ensurePermission(req, "view");
  const forms = await MetaLeadForm.findAll({
    where: { companyId },
    include: [
      { model: MetaPageConnection, as: "pageConnection", attributes: ["id", "pageId", "pageName", "pixelId"] },
      { model: MetaLeadMapping, as: "mappings" }
    ],
    order: [["updatedAt", "DESC"]]
  });
  return res.json(forms);
};

export const updateMetaForm = async (req: Request, res: Response): Promise<Response> => {
  const { companyId, userId } = await ensurePermission(req, "edit");
  const form = await MetaLeadForm.findOne({
    where: { id: Number(req.params.id), companyId }
  });
  if (!form) throw new AppError("Formulário Meta não encontrado.", 404);

  const body = req.body || {};
  await form.update({
    autoSync: body.autoSync !== undefined ? Boolean(body.autoSync) : form.autoSync,
    pipelineId: body.pipelineId !== undefined ? body.pipelineId || null : form.pipelineId,
    stageKey: body.stageKey !== undefined ? body.stageKey : form.stageKey,
    origin: body.origin !== undefined ? body.origin : body.originLabel !== undefined ? body.originLabel : form.origin,
    tagNames: body.tagNames !== undefined ? body.tagNames : form.tagNames,
    distributionMode: body.distributionMode !== undefined ? body.distributionMode : form.distributionMode,
    responsibleUserId:
      body.responsibleUserId !== undefined ? body.responsibleUserId || null : form.responsibleUserId,
    queueId: body.queueId !== undefined ? body.queueId || null : form.queueId,
    roundRobinUserIds:
      body.roundRobinUserIds !== undefined ? body.roundRobinUserIds : form.roundRobinUserIds,
    whatsappId: body.whatsappId !== undefined ? body.whatsappId || null : form.whatsappId,
    flowId: body.flowId !== undefined ? body.flowId || null : form.flowId,
    welcomeMessage: body.welcomeMessage !== undefined ? body.welcomeMessage : form.welcomeMessage,
    welcomeTemplateName:
      body.welcomeTemplateName !== undefined ? body.welcomeTemplateName : form.welcomeTemplateName
  });

  if (Array.isArray(body.mappings)) {
    await MetaLeadMapping.destroy({ where: { metaLeadFormId: form.id, companyId } });
    for (const m of body.mappings) {
      await MetaLeadMapping.create({
        metaLeadFormId: form.id,
        companyId,
        metaFieldName: String(m.metaFieldName || ""),
        metaFieldLabel: m.metaFieldLabel || m.metaFieldName,
        crmTarget: String(m.crmTarget || "custom"),
        customFieldName: m.customFieldName || null
      } as any);
    }
  }

  await appendCaptureAuditLog(companyId, {
    userId,
    action: "update",
    entity: "meta_lead_form",
    entityId: form.id
  });

  const updated = await MetaLeadForm.findByPk(form.id, {
    include: [
      { model: MetaPageConnection, as: "pageConnection", attributes: ["id", "pageId", "pageName", "pixelId"] },
      { model: MetaLeadMapping, as: "mappings" }
    ]
  });
  return res.json(updated);
};

export const importRetroactiveLeads = async (req: Request, res: Response): Promise<Response> => {
  const { companyId, userId } = await ensurePermission(req, "create");
  const result = await importRetroactiveMetaLeads({
    companyId,
    metaLeadFormId: Number(req.params.id),
    since: req.body?.since,
    until: req.body?.until
  });
  await appendCaptureAuditLog(companyId, {
    userId,
    action: "retroactive_import",
    entity: "meta_lead_form",
    entityId: req.params.id,
    details: result
  });
  return res.json(result);
};

// -------------------- 1.3 META CAPI & TRAFFIC DASHBOARD --------------------

export const saveCapiConfig = async (req: Request, res: Response): Promise<Response> => {
  const { companyId, userId } = await ensurePermission(req, "edit");
  const body = req.body || {};
  const pixelId = String(body.pixelId || "").trim();
  const capiAccessToken = String(body.capiAccessToken || "").trim();
  if (!pixelId) throw new AppError("pixelId é obrigatório.", 400);

  let conn: MetaPageConnection | null = null;
  if (body.connectionId) {
    conn = await MetaPageConnection.findOne({ where: { id: Number(body.connectionId), companyId } });
  }
  if (!conn) {
    conn = await MetaPageConnection.findOne({ where: { companyId }, order: [["updatedAt", "DESC"]] });
  }

  if (conn) {
    await conn.update({
      pixelId,
      pixelName: body.pixelName || conn.pixelName || `Pixel ${pixelId}`,
      adAccountId: body.adAccountId !== undefined ? body.adAccountId : conn.adAccountId,
      adAccountName: body.adAccountName !== undefined ? body.adAccountName : conn.adAccountName,
      capiAccessToken: capiAccessToken || conn.capiAccessToken
    });
  } else {
    conn = await MetaPageConnection.create({
      companyId,
      pageId: body.pageId || `pixel_${pixelId}`,
      pageName: body.pixelName || `Meta CAPI (${pixelId})`,
      accessToken: capiAccessToken || "",
      pixelId,
      pixelName: body.pixelName || `Pixel ${pixelId}`,
      adAccountId: body.adAccountId || null,
      adAccountName: body.adAccountName || null,
      capiAccessToken: capiAccessToken || null,
      status: capiAccessToken ? "connected" : "pending"
    } as any);
  }

  await appendCaptureAuditLog(companyId, {
    userId,
    action: "update_capi_config",
    entity: "meta_page_connection",
    entityId: conn.id,
    details: { pixelId }
  });

  return res.json(conn);
};

export const listCapiLogs = async (req: Request, res: Response): Promise<Response> => {
  const { companyId } = await ensurePermission(req, "view");
  const [logs, config] = await Promise.all([
    CapiEventLog.findAll({
      where: { companyId },
      order: [["createdAt", "DESC"]],
      limit: Math.min(Number(req.query.limit || 100), 300)
    }),
    resolveTenantCapiConfig(companyId)
  ]);
  return res.json({ logs, activeConfig: { pixelId: config.pixelId, hasToken: Boolean(config.accessToken) } });
};

export const sendTestCapiEvent = async (req: Request, res: Response): Promise<Response> => {
  const { companyId, userId } = await ensurePermission(req, "create");
  const body = req.body || {};
  const log = await sendCapiEvent({
    companyId,
    pixelId: body.pixelId || undefined,
    accessToken: body.accessToken || undefined,
    eventName: body.eventName || "Lead",
    eventId: body.eventId || undefined,
    isTest: true,
    testEventCode: body.testEventCode || "TEST12345",
    customData: body.value != null ? { value: Number(body.value), currency: body.currency || "BRL" } : undefined,
    sourceType: "test",
    userData: {
      email: body.email || "teste@verticecompany.com.br",
      phone: body.phone || "5511999999999",
      name: body.fullName || body.name || "Lead Teste Vertice",
      clientIpAddress: req.ip,
      clientUserAgent: String(req.headers["user-agent"] || "")
    }
  });
  await appendCaptureAuditLog(companyId, {
    userId,
    action: "test_capi_event",
    entity: "capi_event_log",
    entityId: log.id,
    details: { eventName: log.eventName, status: log.status }
  });
  return res.json(log);
};

export const getTrafficDashboard = async (req: Request, res: Response): Promise<Response> => {
  const { companyId } = await ensurePermission(req, "view");
  const data = await getPaidTrafficDashboard(companyId, {
    since: req.query.since ? String(req.query.since) : undefined,
    until: req.query.until ? String(req.query.until) : undefined
  });
  return res.json(data);
};

// -------------------- 1.4 TRACKING LINKS (UTM) --------------------

export const listTrackingLinks = async (req: Request, res: Response): Promise<Response> => {
  const { companyId } = await ensurePermission(req, "view");
  const [links, whatsapps] = await Promise.all([
    TrackingLink.findAll({ where: { companyId }, order: [["updatedAt", "DESC"]] }),
    Whatsapp.findAll({ where: { companyId }, attributes: ["id", "name", "number", "channel"] })
  ]);
  const wMap = new Map(whatsapps.map((w) => [w.id, w]));

  return res.json(
    links.map((item) => {
      const whatsapp = item.whatsappId ? wMap.get(item.whatsappId) || null : null;
      return {
        ...item.toJSON(),
        whatsapp,
        whatsappDirectUrl: buildTrackingWhatsAppUrl({
          slug: item.slug,
          phoneNumber: item.phoneNumber,
          whatsapp,
          prefillMessage: item.prefillMessage
        })
      };
    })
  );
};

export const createTrackingLink = async (req: Request, res: Response): Promise<Response> => {
  const { companyId, userId } = await ensurePermission(req, "create");
  const body = req.body || {};
  const name = String(body.name || "").trim();
  if (!name) throw new AppError("Nome da campanha/link é obrigatório.", 400);

  let slug = sanitizeSlug(body.slug || name, "utm");
  const collision = await TrackingLink.findOne({ where: { slug } });
  if (collision) slug = `${slug}-${Date.now().toString(36).slice(-4)}`;

  const link = await TrackingLink.create({
    companyId,
    name,
    slug,
    whatsappId: body.whatsappId || null,
    phoneNumber: body.phoneNumber || null,
    prefillMessage:
      body.prefillMessage || body.prefilledMessage || `Olá! Gostaria de mais informações.`,
    utmSource: body.utmSource || null,
    utmMedium: body.utmMedium || null,
    utmCampaign: body.utmCampaign || null,
    utmContent: body.utmContent || null,
    utmTerm: body.utmTerm || null,
    queueId: body.queueId || null,
    responsibleUserId: body.responsibleUserId || null,
    pipelineId: body.pipelineId || null,
    stageKey: body.stageKey || "new",
    tagNames: Array.isArray(body.tagNames) ? body.tagNames : [],
    active: body.active !== undefined ? Boolean(body.active) : body.isActive !== undefined ? Boolean(body.isActive) : true
  } as any);

  const whatsapp = link.whatsappId
    ? await Whatsapp.findByPk(link.whatsappId, { attributes: ["id", "name", "number"] })
    : null;

  await appendCaptureAuditLog(companyId, {
    userId,
    action: "create",
    entity: "tracking_link",
    entityId: link.id,
    details: { slug: link.slug, utmCampaign: link.utmCampaign }
  });

  return res.status(201).json({
    ...link.toJSON(),
    whatsappDirectUrl: buildTrackingWhatsAppUrl({
      slug: link.slug,
      phoneNumber: link.phoneNumber,
      prefillMessage: link.prefillMessage,
      whatsapp
    })
  });
};

export const updateTrackingLink = async (req: Request, res: Response): Promise<Response> => {
  const { companyId, userId } = await ensurePermission(req, "edit");
  const link = await TrackingLink.findOne({
    where: { id: Number(req.params.id), companyId }
  });
  if (!link) throw new AppError("Link rastreável não encontrado.", 404);

  const body = req.body || {};
  await link.update({
    name: body.name !== undefined ? String(body.name).trim() || link.name : link.name,
    whatsappId: body.whatsappId !== undefined ? body.whatsappId || null : link.whatsappId,
    phoneNumber: body.phoneNumber !== undefined ? body.phoneNumber : link.phoneNumber,
    prefillMessage:
      body.prefillMessage !== undefined
        ? body.prefillMessage
        : body.prefilledMessage !== undefined
        ? body.prefilledMessage
        : link.prefillMessage,
    utmSource: body.utmSource !== undefined ? body.utmSource : link.utmSource,
    utmMedium: body.utmMedium !== undefined ? body.utmMedium : link.utmMedium,
    utmCampaign: body.utmCampaign !== undefined ? body.utmCampaign : link.utmCampaign,
    utmContent: body.utmContent !== undefined ? body.utmContent : link.utmContent,
    utmTerm: body.utmTerm !== undefined ? body.utmTerm : link.utmTerm,
    queueId: body.queueId !== undefined ? body.queueId || null : link.queueId,
    responsibleUserId:
      body.responsibleUserId !== undefined ? body.responsibleUserId || null : link.responsibleUserId,
    pipelineId: body.pipelineId !== undefined ? body.pipelineId || null : link.pipelineId,
    stageKey: body.stageKey !== undefined ? body.stageKey : link.stageKey,
    tagNames: body.tagNames !== undefined ? body.tagNames : link.tagNames,
    active:
      body.active !== undefined
        ? Boolean(body.active)
        : body.isActive !== undefined
        ? Boolean(body.isActive)
        : link.active
  });

  const whatsapp = link.whatsappId
    ? await Whatsapp.findByPk(link.whatsappId, { attributes: ["id", "name", "number"] })
    : null;

  await appendCaptureAuditLog(companyId, {
    userId,
    action: "update",
    entity: "tracking_link",
    entityId: link.id
  });

  return res.json({
    ...link.toJSON(),
    whatsappDirectUrl: buildTrackingWhatsAppUrl({
      slug: link.slug,
      phoneNumber: link.phoneNumber,
      prefillMessage: link.prefillMessage,
      whatsapp
    })
  });
};

export const deleteTrackingLink = async (req: Request, res: Response): Promise<Response> => {
  const { companyId, userId } = await ensurePermission(req, "delete");
  const link = await TrackingLink.findOne({
    where: { id: Number(req.params.id), companyId }
  });
  if (!link) throw new AppError("Link rastreável não encontrado.", 404);
  await link.destroy();
  await appendCaptureAuditLog(companyId, {
    userId,
    action: "delete",
    entity: "tracking_link",
    entityId: req.params.id
  });
  return res.json({ deleted: true });
};

export const redirectPublicTrackingLink = async (req: Request, res: Response): Promise<void> => {
  const resolved = await resolvePublicRedirectUrl(String(req.params.slug), req.query as Record<string, any>);
  if (!resolved) {
    res.status(404).send("Link não encontrado ou expirado.");
    return;
  }
  res.redirect(302, resolved.redirectUrl);
};

// -------------------- 1.5 LANDING PAGES --------------------

export const listLandingPages = async (req: Request, res: Response): Promise<Response> => {
  const { companyId } = await ensurePermission(req, "view");
  const pages = await LandingPage.findAll({
    where: { companyId },
    order: [["updatedAt", "DESC"]]
  });
  return res.json(pages);
};

export const createLandingPage = async (req: Request, res: Response): Promise<Response> => {
  const { companyId, userId } = await ensurePermission(req, "create");
  const body = req.body || {};
  const title = String(body.title || "").trim();
  if (!title) throw new AppError("Título da landing page é obrigatório.", 400);

  let slug = sanitizeSlug(body.slug || title, "lp");
  const collision = await LandingPage.findOne({ where: { slug } });
  if (collision) slug = `${slug}-${Date.now().toString(36).slice(-4)}`;

  const published =
    body.published !== undefined ? Boolean(body.published) : Boolean(body.isPublished);

  const lp = await LandingPage.create({
    companyId,
    title,
    slug,
    published,
    metaPixelId: body.metaPixelId || body.pixelId || null,
    primaryColor: body.primaryColor || "#1976d2",
    logoUrl: body.logoUrl || null,
    captureFormId: body.captureFormId || null,
    whatsappTrackingLinkId: body.whatsappTrackingLinkId || null,
    blocks: Array.isArray(body.blocks) ? body.blocks : []
  } as any);

  await appendCaptureAuditLog(companyId, {
    userId,
    action: "create",
    entity: "landing_page",
    entityId: lp.id,
    details: { slug: lp.slug, published: lp.published }
  });
  return res.status(201).json(lp);
};

export const updateLandingPage = async (req: Request, res: Response): Promise<Response> => {
  const { companyId, userId } = await ensurePermission(req, "edit");
  const lp = await LandingPage.findOne({
    where: { id: Number(req.params.id), companyId }
  });
  if (!lp) throw new AppError("Landing page não encontrada.", 404);

  const body = req.body || {};
  let slug = lp.slug;
  if (body.slug && sanitizeSlug(body.slug) !== lp.slug) {
    const candidate = sanitizeSlug(body.slug, "lp");
    const collision = await LandingPage.findOne({
      where: { slug: candidate, id: { [Op.ne]: lp.id } }
    });
    slug = collision ? `${candidate}-${Date.now().toString(36).slice(-4)}` : candidate;
  }

  const nextPublished =
    body.published !== undefined
      ? Boolean(body.published)
      : body.isPublished !== undefined
      ? Boolean(body.isPublished)
      : lp.published;

  await lp.update({
    title: body.title !== undefined ? String(body.title).trim() || lp.title : lp.title,
    slug,
    published: nextPublished,
    metaPixelId:
      body.metaPixelId !== undefined
        ? body.metaPixelId
        : body.pixelId !== undefined
        ? body.pixelId
        : lp.metaPixelId,
    primaryColor: body.primaryColor !== undefined ? body.primaryColor : lp.primaryColor,
    logoUrl: body.logoUrl !== undefined ? body.logoUrl : lp.logoUrl,
    captureFormId: body.captureFormId !== undefined ? body.captureFormId || null : lp.captureFormId,
    whatsappTrackingLinkId:
      body.whatsappTrackingLinkId !== undefined
        ? body.whatsappTrackingLinkId || null
        : lp.whatsappTrackingLinkId,
    blocks: Array.isArray(body.blocks) ? body.blocks : lp.blocks
  });

  await appendCaptureAuditLog(companyId, {
    userId,
    action: "update",
    entity: "landing_page",
    entityId: lp.id,
    details: { published: lp.published }
  });
  return res.json(lp);
};

export const deleteLandingPage = async (req: Request, res: Response): Promise<Response> => {
  const { companyId, userId } = await ensurePermission(req, "delete");
  const lp = await LandingPage.findOne({
    where: { id: Number(req.params.id), companyId }
  });
  if (!lp) throw new AppError("Landing page não encontrada.", 404);
  await lp.destroy();
  await appendCaptureAuditLog(companyId, {
    userId,
    action: "delete",
    entity: "landing_page",
    entityId: req.params.id
  });
  return res.json({ deleted: true });
};

export const getPublicLandingPage = async (req: Request, res: Response): Promise<Response> => {
  const lp = await LandingPage.findOne({
    where: { slug: String(req.params.slug), published: true }
  });
  if (!lp) throw new AppError("Landing page não encontrada ou não publicada.", 404);

  await lp.increment("viewsCount", { by: 1 });
  let embeddedForm: any = null;
  if (lp.captureFormId) {
    const form = await CaptureForm.findOne({
      where: { id: lp.captureFormId, companyId: lp.companyId, active: true },
      include: [{ model: CaptureFormField, as: "fields" }],
      order: [[{ model: CaptureFormField, as: "fields" }, "sortOrder", "ASC"]]
    });
    if (form) embeddedForm = form;
  }

  let whatsappDirectUrl: string | null = null;
  if (lp.whatsappTrackingLinkId) {
    const link = await TrackingLink.findOne({
      where: { id: lp.whatsappTrackingLinkId, companyId: lp.companyId, active: true }
    });
    if (link) {
      const whatsapp = link.whatsappId
        ? await Whatsapp.findByPk(link.whatsappId, { attributes: ["id", "name", "number"] })
        : null;
      whatsappDirectUrl = buildTrackingWhatsAppUrl({
        slug: link.slug,
        phoneNumber: link.phoneNumber,
        prefillMessage: link.prefillMessage,
        whatsapp
      });
    }
  }

  return res.json({
    ...lp.toJSON(),
    embeddedForm,
    whatsappDirectUrl
  });
};

export const trackPublicLandingPage = async (req: Request, res: Response): Promise<Response> => {
  const lp = await LandingPage.findOne({
    where: { slug: String(req.params.slug), published: true }
  });
  if (!lp) throw new AppError("Landing page não encontrada.", 404);
  await lp.increment("conversionsCount", { by: 1 });
  return res.json({ ok: true, conversionsCount: Number(lp.conversionsCount || 0) });
};

// -------------------- PERMISSIONS & AUDIT --------------------

export const getPermissions = async (req: Request, res: Response): Promise<Response> => {
  const { companyId } = await ensurePermission(req, "view");
  const permissions = await getCaptureRolePermissions(companyId);
  return res.json(permissions);
};

export const updatePermissions = async (req: Request, res: Response): Promise<Response> => {
  const { companyId, userId } = await ensurePermission(req, "edit");
  const profile = String((req.user as any)?.profile || "").toLowerCase();
  if (!(req.user as any)?.super && profile !== "admin") {
    throw new AppError("Apenas administradores podem alterar permissões de papéis.", 403);
  }
  const saved = await saveCaptureRolePermissions(companyId, req.body || {});
  await appendCaptureAuditLog(companyId, {
    userId,
    action: "update_permissions",
    entity: "capture_role_permissions",
    details: saved
  });
  return res.json(saved);
};

export const getAuditLogs = async (req: Request, res: Response): Promise<Response> => {
  const { companyId } = await ensurePermission(req, "view");
  const logs = await listCaptureAuditLogs(companyId);
  return res.json(logs);
};
