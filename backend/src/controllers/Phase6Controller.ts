import { Request, Response } from "express";
import {
  PLATFORM_BUSINESS_EVENTS,
  deletePlatformWebhook,
  listApiLogsAndTokens,
  listPlatformWebhooks,
  listWebhookDeliveries,
  retryPendingWebhookDeliveries,
  savePlatformWebhook,
  testPlatformWebhook
} from "../services/Phase6Services/WebhookAndApiPlatformService";
import {
  getEntityCustomValues,
  listCustomFields,
  listCustomRolesAndAudit,
  listDepartments,
  saveCustomField,
  saveCustomRoleWithConfirmation,
  saveDepartment,
  validateAndSaveEntityCustomValues
} from "../services/Phase6Services/CustomFieldsRolesAndDeptsService";
import {
  anonymizeContactLgpd,
  exportContactLgpdDossier,
  isSubjectOptedOutOrBlacklisted,
  listEmbedConfigs,
  listLgpdRecords,
  registerLgpdConsentOrOptOut,
  saveEmbedConfig,
  verifyAndLogEmbedAccess
} from "../services/Phase6Services/LgpdAndEmbedService";
import {
  createHelpTicket,
  deleteAudioAsset,
  importLegacyBatch,
  listAudioAssets,
  listHelpTickets,
  listKbAndRoadmap,
  resolveHelpTicket,
  saveAudioAsset,
  saveKbArticle
} from "../services/Phase6Services/HelpCenterAndAssetsService";

// ====== WEBHOOKS & API LOGS ======
export const webhooksCatalogAndList = async (req: Request, res: Response): Promise<Response> => {
  const { companyId } = req.user;
  const [webhooks, deliveries] = await Promise.all([
    listPlatformWebhooks(companyId),
    listWebhookDeliveries(companyId, req.query.webhookId ? Number(req.query.webhookId) : undefined)
  ]);
  return res.json({ eventsCatalog: PLATFORM_BUSINESS_EVENTS, webhooks, deliveries });
};

export const webhookSave = async (req: Request, res: Response): Promise<Response> => {
  const { companyId } = req.user;
  const row = await savePlatformWebhook({
    companyId,
    id: req.params.id ? Number(req.params.id) : undefined,
    data: req.body
  });
  return res.json(row);
};

export const webhookRemove = async (req: Request, res: Response): Promise<Response> => {
  return res.json(await deletePlatformWebhook(req.user.companyId, Number(req.params.id)));
};

export const webhookTest = async (req: Request, res: Response): Promise<Response> => {
  const delivery = await testPlatformWebhook(
    req.user.companyId,
    Number(req.params.id),
    req.body?.eventName || "contact.created"
  );
  return res.json(delivery);
};

export const webhookRetryNow = async (_req: Request, res: Response): Promise<Response> => {
  return res.json(await retryPendingWebhookDeliveries());
};

export const apiTokensAndLogs = async (req: Request, res: Response): Promise<Response> => {
  return res.json(await listApiLogsAndTokens(req.user.companyId));
};

// ====== CAMPOS PERSONALIZADOS 3 NÍVEIS ======
export const customFieldsList = async (req: Request, res: Response): Promise<Response> => {
  const entityType = req.query.entityType ? String(req.query.entityType) : undefined;
  return res.json(await listCustomFields(req.user.companyId, entityType));
};

export const customFieldSave = async (req: Request, res: Response): Promise<Response> => {
  return res.json(
    await saveCustomField({
      companyId: req.user.companyId,
      id: req.params.id ? Number(req.params.id) : undefined,
      data: req.body
    })
  );
};

export const entityCustomValuesGet = async (req: Request, res: Response): Promise<Response> => {
  return res.json(
    await getEntityCustomValues({
      companyId: req.user.companyId,
      entityType: req.params.entityType as any,
      entityId: Number(req.params.entityId)
    })
  );
};

export const entityCustomValuesSave = async (req: Request, res: Response): Promise<Response> => {
  return res.json(
    await validateAndSaveEntityCustomValues({
      companyId: req.user.companyId,
      entityType: req.params.entityType as any,
      entityId: Number(req.params.entityId),
      values: req.body?.values || req.body || {}
    })
  );
};

// ====== PAPÉIS CUSTOMIZADOS & DEPARTAMENTOS ======
export const customRolesList = async (req: Request, res: Response): Promise<Response> => {
  return res.json(await listCustomRolesAndAudit(req.user.companyId));
};

export const customRoleSave = async (req: Request, res: Response): Promise<Response> => {
  return res.json(
    await saveCustomRoleWithConfirmation({
      companyId: req.user.companyId,
      changedByUserId: Number(req.user.id),
      id: req.params.id ? Number(req.params.id) : undefined,
      name: req.body?.name,
      description: req.body?.description,
      matrix: req.body?.matrix || {},
      confirmed: req.body?.confirmed === true
    })
  );
};

export const departmentsList = async (req: Request, res: Response): Promise<Response> => {
  return res.json(await listDepartments(req.user.companyId));
};

export const departmentSave = async (req: Request, res: Response): Promise<Response> => {
  return res.json(
    await saveDepartment({
      companyId: req.user.companyId,
      id: req.params.id ? Number(req.params.id) : undefined,
      data: req.body
    })
  );
};

// ====== LGPD & PRIVACIDADE ======
export const lgpdList = async (req: Request, res: Response): Promise<Response> => {
  return res.json(await listLgpdRecords(req.user.companyId));
};

export const lgpdRegister = async (req: Request, res: Response): Promise<Response> => {
  return res.status(201).json(
    await registerLgpdConsentOrOptOut({
      companyId: req.user.companyId,
      userId: Number(req.user.id),
      ...req.body
    })
  );
};

export const lgpdCheckBlacklist = async (req: Request, res: Response): Promise<Response> => {
  const blocked = await isSubjectOptedOutOrBlacklisted(
    req.user.companyId,
    String(req.query.identifier || "")
  );
  return res.json({ blocked });
};

export const lgpdExportContact = async (req: Request, res: Response): Promise<Response> => {
  return res.json(
    await exportContactLgpdDossier({
      companyId: req.user.companyId,
      contactId: Number(req.params.contactId),
      userId: Number(req.user.id)
    })
  );
};

export const lgpdAnonymizeContact = async (req: Request, res: Response): Promise<Response> => {
  return res.json(
    await anonymizeContactLgpd({
      companyId: req.user.companyId,
      contactId: Number(req.params.contactId),
      userId: Number(req.user.id),
      reason: req.body?.reason
    })
  );
};

// ====== EMBED / WIDGET / SDK ======
export const embedsList = async (req: Request, res: Response): Promise<Response> => {
  return res.json(await listEmbedConfigs(req.user.companyId));
};

export const embedSave = async (req: Request, res: Response): Promise<Response> => {
  return res.json(
    await saveEmbedConfig({
      companyId: req.user.companyId,
      id: req.params.id ? Number(req.params.id) : undefined,
      data: req.body
    })
  );
};

export const publicEmbedAccess = async (req: Request, res: Response): Promise<Response> => {
  const origin = req.headers.origin || req.headers.referer || (req.query.origin as string) || "";
  const cfg = await verifyAndLogEmbedAccess({
    publicKey: String(req.params.key || ""),
    origin
  });
  return res.json({
    name: cfg.name,
    embedType: cfg.embedType,
    themeColor: cfg.themeColor,
    welcomeText: cfg.welcomeText,
    scopes: cfg.scopes,
    allowedDomains: cfg.allowedDomains
  });
};

export const publicEmbedSdkJs = async (req: Request, res: Response): Promise<Response> => {
  const key = String(req.query.key || "").replace(/[^a-zA-Z0-9_-]/g, "");
  const baseUrl = (process.env.FRONTEND_URL || "https://crm.grupoverticecompany.com.br").replace(/\/$/, "");
  res.setHeader("Content-Type", "application/javascript");
  return res.send(
    `(function(){var f=document.createElement('iframe');f.src='${baseUrl}/embed/widget/${key}';f.style.cssText='position:fixed;bottom:20px;right:20px;width:360px;height:520px;border:none;border-radius:16px;box-shadow:0 12px 32px rgba(0,0,0,.22);z-index:99999;';document.body.appendChild(f);})();`
  );
};

// ====== ÁUDIOS, IMPORTAÇÃO LEGADO E CENTRAL DE AJUDA ======
export const audiosList = async (req: Request, res: Response): Promise<Response> => {
  return res.json(await listAudioAssets(req.user.companyId));
};

export const audioSave = async (req: Request, res: Response): Promise<Response> => {
  return res.status(201).json(await saveAudioAsset({ companyId: req.user.companyId, data: req.body }));
};

export const audioDelete = async (req: Request, res: Response): Promise<Response> => {
  return res.json(await deleteAudioAsset(req.user.companyId, Number(req.params.id)));
};

export const legacyImport = async (req: Request, res: Response): Promise<Response> => {
  return res.json(
    await importLegacyBatch({
      companyId: req.user.companyId,
      entityType: req.body?.entityType === "opportunities" ? "opportunities" : "contacts",
      records: req.body?.records || []
    })
  );
};

export const helpTicketsList = async (req: Request, res: Response): Promise<Response> => {
  return res.json(await listHelpTickets(req.user.companyId));
};

export const helpTicketCreate = async (req: Request, res: Response): Promise<Response> => {
  return res.status(201).json(
    await createHelpTicket({ companyId: req.user.companyId, userId: Number(req.user.id), data: req.body })
  );
};

export const helpTicketResolve = async (req: Request, res: Response): Promise<Response> => {
  return res.json(
    await resolveHelpTicket({
      companyId: req.user.companyId,
      ticketId: Number(req.params.id),
      status: req.body?.status || "resolved",
      resolutionNote: req.body?.resolutionNote
    })
  );
};

export const kbList = async (req: Request, res: Response): Promise<Response> => {
  return res.json(await listKbAndRoadmap(req.user.companyId));
};

export const kbSave = async (req: Request, res: Response): Promise<Response> => {
  return res.status(201).json(await saveKbArticle({ companyId: req.user.companyId, data: req.body }));
};
