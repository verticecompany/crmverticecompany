import express from "express";
import isAuth from "../middleware/isAuth";
import isAdminEmailOnly from "../middleware/isAdminEmailOnly";
import multer from "multer";
// import uploadConfig from "../config/uploadExt";
import uploadConfig from "../config/upload";

import * as FlowBuilderController from "../controllers/FlowBuilderController";

const upload = multer(uploadConfig);

const flowBuilder = express.Router();

flowBuilder.post("/flowbuilder", isAuth, FlowBuilderController.createFlow);

flowBuilder.get("/flowbuilder/templates", isAuth, isAdminEmailOnly, FlowBuilderController.listTemplates);

flowBuilder.get("/flowbuilder/system-variables", isAuth, FlowBuilderController.listSystemVariables);

flowBuilder.get("/flowbuilder/rich-templates", isAuth, FlowBuilderController.listRichTemplates);

flowBuilder.post("/flowbuilder/from-rich-template", isAuth, FlowBuilderController.createFromRichTemplate);

flowBuilder.post("/flowbuilder/template", isAuth, isAdminEmailOnly, FlowBuilderController.createFromTemplate);

flowBuilder.put("/flowbuilder", isAuth, FlowBuilderController.updateFlow);

flowBuilder.delete("/flowbuilder/:idFlow", isAuth, FlowBuilderController.deleteFlow);

flowBuilder.get("/flowbuilder", isAuth, FlowBuilderController.myFlows);

flowBuilder.get("/flowbuilder/:idFlow/logs", isAuth, FlowBuilderController.getFlowLogs);

flowBuilder.put("/flowbuilder/:idFlow/settings", isAuth, FlowBuilderController.updateFlowSettings);

flowBuilder.post("/flowbuilder/:idFlow/simulate", isAuth, FlowBuilderController.simulateFlow);

flowBuilder.get("/flowbuilder/:idFlow", isAuth, FlowBuilderController.flowOne);

flowBuilder.post("/flowbuilder/flow", isAuth, FlowBuilderController.FlowDataUpdate);

flowBuilder.post("/flowbuilder/duplicate", isAuth, FlowBuilderController.FlowDuplicate);

flowBuilder.get("/flowbuilder/flow/:idFlow", isAuth, FlowBuilderController.FlowDataGetOne);

flowBuilder.post("/flowbuilder/img", isAuth, upload.array("medias"), FlowBuilderController.FlowUploadImg);

flowBuilder.post("/flowbuilder/audio", isAuth, upload.array("medias"), FlowBuilderController.FlowUploadAudio);

flowBuilder.post("/flowbuilder/content", isAuth, upload.array('medias'), FlowBuilderController.FlowUploadAll);

flowBuilder.post("/flowbuilder/simulate-ai", isAuth, FlowBuilderController.simulateFlowAi);

flowBuilder.post("/flowbuilder/import", isAuth, FlowBuilderController.importFlow);

export default flowBuilder;