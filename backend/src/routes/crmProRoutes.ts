import { Router } from "express";
import isAuth from "../middleware/isAuth";
import * as CrmProController from "../controllers/CrmProController";

const crmProRoutes = Router();

// Public document review & e-signature
crmProRoutes.get("/crm-pro/public/documents/:token", CrmProController.getPublicDocument);
crmProRoutes.post("/crm-pro/public/documents/:token/sign", CrmProController.signPublicDocument);

// Options
crmProRoutes.get("/crm-pro/options", isAuth, CrmProController.getOptions);

// Products & Services catalog + Opportunity link
crmProRoutes.get("/crm-pro/catalog", isAuth, CrmProController.listCatalog);
crmProRoutes.post("/crm-pro/catalog", isAuth, CrmProController.saveCatalogItem);
crmProRoutes.put("/crm-pro/catalog/:id", isAuth, CrmProController.saveCatalogItem);
crmProRoutes.delete("/crm-pro/catalog/:id", isAuth, CrmProController.deleteCatalogItem);
crmProRoutes.put("/crm-pro/opportunities/:leadId/products", isAuth, CrmProController.linkProductsToOpportunity);

// Follow-up Cadences
crmProRoutes.get("/crm-pro/cadences", isAuth, CrmProController.listCadences);
crmProRoutes.post("/crm-pro/cadences", isAuth, CrmProController.saveCadence);
crmProRoutes.put("/crm-pro/cadences/:id", isAuth, CrmProController.saveCadence);
crmProRoutes.delete("/crm-pro/cadences/:id", isAuth, CrmProController.deleteCadence);
crmProRoutes.post("/crm-pro/cadences/:id/enroll", isAuth, CrmProController.enrollCadence);
crmProRoutes.post("/crm-pro/cadences/run-now", isAuth, CrmProController.runCadencesNow);

// Recovery Campaigns
crmProRoutes.get("/crm-pro/recovery", isAuth, CrmProController.listRecoveryCampaigns);
crmProRoutes.post("/crm-pro/recovery", isAuth, CrmProController.saveRecoveryCampaign);
crmProRoutes.put("/crm-pro/recovery/:id", isAuth, CrmProController.saveRecoveryCampaign);
crmProRoutes.delete("/crm-pro/recovery/:id", isAuth, CrmProController.deleteRecoveryCampaign);
crmProRoutes.post("/crm-pro/recovery/:id/run", isAuth, CrmProController.executeRecoveryCampaign);

// Documents & Proposals Templates
crmProRoutes.get("/crm-pro/document-templates", isAuth, CrmProController.listDocumentTemplates);
crmProRoutes.post("/crm-pro/document-templates", isAuth, CrmProController.saveDocumentTemplate);
crmProRoutes.put("/crm-pro/document-templates/:id", isAuth, CrmProController.saveDocumentTemplate);
crmProRoutes.delete("/crm-pro/document-templates/:id", isAuth, CrmProController.deleteDocumentTemplate);

crmProRoutes.get("/crm-pro/documents", isAuth, CrmProController.listDocuments);
crmProRoutes.post("/crm-pro/documents", isAuth, CrmProController.createDocument);
crmProRoutes.post("/crm-pro/documents/:id/send", isAuth, CrmProController.sendDocument);
crmProRoutes.delete("/crm-pro/documents/:id", isAuth, CrmProController.deleteDocument);

// Loss Reasons, Forecast & Scheduled Reports
crmProRoutes.get("/crm-pro/loss-reasons", isAuth, CrmProController.listLossReasons);
crmProRoutes.post("/crm-pro/loss-reasons", isAuth, CrmProController.saveLossReason);
crmProRoutes.put("/crm-pro/loss-reasons/:id", isAuth, CrmProController.saveLossReason);
crmProRoutes.delete("/crm-pro/loss-reasons/:id", isAuth, CrmProController.deleteLossReason);

crmProRoutes.get("/crm-pro/reports/forecast", isAuth, CrmProController.getReportsForecast);
crmProRoutes.get("/crm-pro/reports/scheduled", isAuth, CrmProController.listScheduledReports);
crmProRoutes.post("/crm-pro/reports/scheduled", isAuth, CrmProController.saveScheduledReport);
crmProRoutes.put("/crm-pro/reports/scheduled/:id", isAuth, CrmProController.saveScheduledReport);
crmProRoutes.post("/crm-pro/reports/scheduled/:id/send-now", isAuth, CrmProController.sendReportNow);
crmProRoutes.delete("/crm-pro/reports/scheduled/:id", isAuth, CrmProController.deleteScheduledReport);

// Base Cleanup
crmProRoutes.get("/crm-pro/cleanup/preview", isAuth, CrmProController.getCleanupPreview);
crmProRoutes.post("/crm-pro/cleanup/execute", isAuth, CrmProController.runBaseCleanup);

// CRM Automations Pro
crmProRoutes.get("/crm-pro/automations", isAuth, CrmProController.listAutomations);
crmProRoutes.post("/crm-pro/automations", isAuth, CrmProController.saveAutomation);
crmProRoutes.put("/crm-pro/automations/:id", isAuth, CrmProController.saveAutomation);
crmProRoutes.delete("/crm-pro/automations/:id", isAuth, CrmProController.deleteAutomation);
crmProRoutes.post("/crm-pro/automations/run-timed", isAuth, CrmProController.runTimedAutomationsNow);

// Governance & Audit
crmProRoutes.get("/crm-pro/permissions", isAuth, CrmProController.getPermissions);
crmProRoutes.put("/crm-pro/permissions", isAuth, CrmProController.updatePermissions);
crmProRoutes.get("/crm-pro/audit-logs", isAuth, CrmProController.getAuditLogs);

export default crmProRoutes;
