import { Router } from "express";
import isAuth from "../middleware/isAuth";
import * as CaptureController from "../controllers/CaptureController";

const captureRoutes = Router();

// Public routes (no auth, must NOT collide with /public/* static assets handler)
captureRoutes.get("/capture/public/forms/:slug", CaptureController.getPublicForm);
captureRoutes.post("/capture/public/forms/:slug/submit", CaptureController.submitPublicForm);
captureRoutes.post(
  "/capture/public/forms/:slug/upload",
  CaptureController.publicCaptureUpload.single("file"),
  CaptureController.uploadPublicFormFile
);
captureRoutes.get("/capture/public/forms/:slug/embed.js", CaptureController.getPublicFormEmbedJs);

captureRoutes.get("/capture/public/landing-pages/:slug", CaptureController.getPublicLandingPage);
captureRoutes.post("/capture/public/landing-pages/:slug/track", CaptureController.trackPublicLandingPage);
captureRoutes.get("/r/:slug", CaptureController.redirectPublicTrackingLink);

// Protected Captação routes (multi-tenant + role permission checks)
captureRoutes.get("/capture/options", isAuth, CaptureController.getOptions);
captureRoutes.get("/capture/overview", isAuth, CaptureController.getOverview);

// 1.1 Forms
captureRoutes.get("/capture/forms", isAuth, CaptureController.listForms);
captureRoutes.get("/capture/forms/:id", isAuth, CaptureController.getForm);
captureRoutes.post("/capture/forms", isAuth, CaptureController.createForm);
captureRoutes.put("/capture/forms/:id", isAuth, CaptureController.updateForm);
captureRoutes.post("/capture/forms/:id/duplicate", isAuth, CaptureController.duplicateForm);
captureRoutes.delete("/capture/forms/:id", isAuth, CaptureController.deleteForm);

captureRoutes.get("/capture/submissions", isAuth, CaptureController.listSubmissions);
captureRoutes.post("/capture/submissions/:id/reprocess", isAuth, CaptureController.reprocessSubmission);

// 1.2 Meta Lead Ads
captureRoutes.get("/capture/meta/pages", isAuth, CaptureController.listMetaPages);
captureRoutes.post("/capture/meta/pages", isAuth, CaptureController.connectMetaPage);
captureRoutes.delete("/capture/meta/pages/:id", isAuth, CaptureController.deleteMetaPage);
captureRoutes.post("/capture/meta/pages/import-existing", isAuth, CaptureController.importExistingMetaPages);
captureRoutes.post("/capture/meta/pages/:id/sync-forms", isAuth, CaptureController.syncMetaForms);

captureRoutes.get("/capture/meta/forms", isAuth, CaptureController.listMetaForms);
captureRoutes.put("/capture/meta/forms/:id", isAuth, CaptureController.updateMetaForm);
captureRoutes.post("/capture/meta/forms/:id/import", isAuth, CaptureController.importRetroactiveLeads);
captureRoutes.get("/capture/meta/traffic-dashboard", isAuth, CaptureController.getTrafficDashboard);

// 1.3 Meta CAPI
captureRoutes.post("/capture/capi/config", isAuth, CaptureController.saveCapiConfig);
captureRoutes.get("/capture/capi/logs", isAuth, CaptureController.listCapiLogs);
captureRoutes.post("/capture/capi/test", isAuth, CaptureController.sendTestCapiEvent);

// 1.4 Tracking Links (UTM)
captureRoutes.get("/capture/tracking-links", isAuth, CaptureController.listTrackingLinks);
captureRoutes.post("/capture/tracking-links", isAuth, CaptureController.createTrackingLink);
captureRoutes.put("/capture/tracking-links/:id", isAuth, CaptureController.updateTrackingLink);
captureRoutes.delete("/capture/tracking-links/:id", isAuth, CaptureController.deleteTrackingLink);

// 1.5 Landing Pages
captureRoutes.get("/capture/landing-pages", isAuth, CaptureController.listLandingPages);
captureRoutes.post("/capture/landing-pages", isAuth, CaptureController.createLandingPage);
captureRoutes.put("/capture/landing-pages/:id", isAuth, CaptureController.updateLandingPage);
captureRoutes.delete("/capture/landing-pages/:id", isAuth, CaptureController.deleteLandingPage);

// Governance: role permissions & audit logs
captureRoutes.get("/capture/permissions", isAuth, CaptureController.getPermissions);
captureRoutes.put("/capture/permissions", isAuth, CaptureController.updatePermissions);
captureRoutes.get("/capture/audit-logs", isAuth, CaptureController.getAuditLogs);

export default captureRoutes;
