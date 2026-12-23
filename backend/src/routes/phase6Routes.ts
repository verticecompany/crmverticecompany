import { Router } from "express";
import isAuth from "../middleware/isAuth";
import * as Phase6Controller from "../controllers/Phase6Controller";

const phase6Routes = Router();

// Público: Widget/Embed & SDK JS
phase6Routes.get("/public/embed/sdk.js", Phase6Controller.publicEmbedSdkJs);
phase6Routes.get("/public/embed/:key", Phase6Controller.publicEmbedAccess);

// Webhooks & API Request Logs
phase6Routes.get("/plataforma/webhooks", isAuth, Phase6Controller.webhooksCatalogAndList);
phase6Routes.post("/plataforma/webhooks", isAuth, Phase6Controller.webhookSave);
phase6Routes.put("/plataforma/webhooks/:id", isAuth, Phase6Controller.webhookSave);
phase6Routes.delete("/plataforma/webhooks/:id", isAuth, Phase6Controller.webhookRemove);
phase6Routes.post("/plataforma/webhooks/:id/test", isAuth, Phase6Controller.webhookTest);
phase6Routes.post("/plataforma/webhooks/retry-now", isAuth, Phase6Controller.webhookRetryNow);
phase6Routes.get("/plataforma/api-logs", isAuth, Phase6Controller.apiTokensAndLogs);

// Campos Personalizados 3 níveis
phase6Routes.get("/plataforma/custom-fields", isAuth, Phase6Controller.customFieldsList);
phase6Routes.post("/plataforma/custom-fields", isAuth, Phase6Controller.customFieldSave);
phase6Routes.put("/plataforma/custom-fields/:id", isAuth, Phase6Controller.customFieldSave);
phase6Routes.get("/plataforma/custom-values/:entityType/:entityId", isAuth, Phase6Controller.entityCustomValuesGet);
phase6Routes.put("/plataforma/custom-values/:entityType/:entityId", isAuth, Phase6Controller.entityCustomValuesSave);

// Papéis Customizados & Departamentos
phase6Routes.get("/plataforma/roles", isAuth, Phase6Controller.customRolesList);
phase6Routes.post("/plataforma/roles", isAuth, Phase6Controller.customRoleSave);
phase6Routes.put("/plataforma/roles/:id", isAuth, Phase6Controller.customRoleSave);
phase6Routes.get("/plataforma/departments", isAuth, Phase6Controller.departmentsList);
phase6Routes.post("/plataforma/departments", isAuth, Phase6Controller.departmentSave);
phase6Routes.put("/plataforma/departments/:id", isAuth, Phase6Controller.departmentSave);

// LGPD
phase6Routes.get("/plataforma/lgpd", isAuth, Phase6Controller.lgpdList);
phase6Routes.post("/plataforma/lgpd", isAuth, Phase6Controller.lgpdRegister);
phase6Routes.get("/plataforma/lgpd/blacklist-check", isAuth, Phase6Controller.lgpdCheckBlacklist);
phase6Routes.post("/plataforma/lgpd/export/:contactId", isAuth, Phase6Controller.lgpdExportContact);
phase6Routes.post("/plataforma/lgpd/anonymize/:contactId", isAuth, Phase6Controller.lgpdAnonymizeContact);

// Embed / Widget / SDK
phase6Routes.get("/plataforma/embeds", isAuth, Phase6Controller.embedsList);
phase6Routes.post("/plataforma/embeds", isAuth, Phase6Controller.embedSave);
phase6Routes.put("/plataforma/embeds/:id", isAuth, Phase6Controller.embedSave);

// Áudios, Importação Legado & Central de Ajuda
phase6Routes.get("/plataforma/audios", isAuth, Phase6Controller.audiosList);
phase6Routes.post("/plataforma/audios", isAuth, Phase6Controller.audioSave);
phase6Routes.delete("/plataforma/audios/:id", isAuth, Phase6Controller.audioDelete);
phase6Routes.post("/plataforma/legacy-import", isAuth, Phase6Controller.legacyImport);

phase6Routes.get("/plataforma/help-tickets", isAuth, Phase6Controller.helpTicketsList);
phase6Routes.post("/plataforma/help-tickets", isAuth, Phase6Controller.helpTicketCreate);
phase6Routes.put("/plataforma/help-tickets/:id", isAuth, Phase6Controller.helpTicketResolve);
phase6Routes.get("/plataforma/kb", isAuth, Phase6Controller.kbList);
phase6Routes.post("/plataforma/kb", isAuth, Phase6Controller.kbSave);

export default phase6Routes;
