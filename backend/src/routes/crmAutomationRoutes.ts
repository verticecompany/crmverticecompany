import { Router } from "express";
import isAuth from "../middleware/isAuth";
import * as CrmAutomationController from "../controllers/CrmAutomationController";

const crmAutomationRoutes = Router();

crmAutomationRoutes.get("/crm-automations", isAuth, CrmAutomationController.index);
crmAutomationRoutes.get("/crm-automations/settings", isAuth, CrmAutomationController.getSettings);
crmAutomationRoutes.put("/crm-automations/settings", isAuth, CrmAutomationController.updateSettings);
crmAutomationRoutes.get("/crm-automations/logs", isAuth, CrmAutomationController.getLogs);
crmAutomationRoutes.get("/crm-automations/export", isAuth, CrmAutomationController.exportRules);
crmAutomationRoutes.post("/crm-automations/import", isAuth, CrmAutomationController.importRules);
crmAutomationRoutes.post("/crm-automations/run-now", isAuth, CrmAutomationController.runNow);
crmAutomationRoutes.post("/crm-automations", isAuth, CrmAutomationController.store);
crmAutomationRoutes.put("/crm-automations/:id", isAuth, CrmAutomationController.update);
crmAutomationRoutes.delete("/crm-automations/:id", isAuth, CrmAutomationController.remove);

export default crmAutomationRoutes;
