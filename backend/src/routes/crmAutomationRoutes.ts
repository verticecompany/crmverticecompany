import { Router } from "express";
import isAuth from "../middleware/isAuth";
import * as CrmAutomationController from "../controllers/CrmAutomationController";

const crmAutomationRoutes = Router();

crmAutomationRoutes.get("/crm-automations", isAuth, CrmAutomationController.index);
crmAutomationRoutes.post("/crm-automations", isAuth, CrmAutomationController.store);
crmAutomationRoutes.put("/crm-automations/:id", isAuth, CrmAutomationController.update);
crmAutomationRoutes.delete("/crm-automations/:id", isAuth, CrmAutomationController.remove);

export default crmAutomationRoutes;
