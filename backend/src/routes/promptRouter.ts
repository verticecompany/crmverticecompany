import { Router } from "express";
import * as PromptController from "../controllers/PromptController";
import isAuth from "../middleware/isAuth";
import uploadAttendanceFlowMedia from "../middleware/uploadAttendanceFlowMedia";
import uploadPromptExtract from "../middleware/uploadPromptExtract";

const promptRoutes = Router();

promptRoutes.get("/prompt", isAuth, PromptController.index);

promptRoutes.post("/prompt", isAuth, PromptController.store);

promptRoutes.post(
  "/prompt/attendance-flow/upload",
  isAuth,
  uploadAttendanceFlowMedia,
  PromptController.uploadAttendanceFlowAttachment
);

promptRoutes.post(
  "/prompt/extract-document",
  isAuth,
  uploadPromptExtract,
  PromptController.extractDocumentText
);

promptRoutes.post("/prompt/composer-assist", isAuth, PromptController.composerAssist);
promptRoutes.post("/prompt/validate-key", isAuth, PromptController.validatePromptKey);
promptRoutes.post("/prompt/test-sandbox", isAuth, PromptController.testPromptSandbox);

promptRoutes.get("/prompt/:promptId", isAuth, PromptController.show);

promptRoutes.get(
  "/prompt/:promptId/flow-understanding",
  isAuth,
  PromptController.showFlowUnderstanding
);

promptRoutes.get(
  "/prompt/:promptId/flow-timeline",
  isAuth,
  PromptController.showFlowTimeline
);

promptRoutes.get(
  "/prompt-action-presets",
  isAuth,
  PromptController.getAvailableActionPresets
);

promptRoutes.post(
  "/prompt/:promptId/smart-actions",
  isAuth,
  PromptController.createPromptSmartActionFromPreset
);

promptRoutes.get(
  "/prompt/:promptId/smart-actions",
  isAuth,
  PromptController.listPromptSmartActions
);

promptRoutes.patch(
  "/prompt/:promptId/smart-actions/:actionId",
  isAuth,
  PromptController.updatePromptSmartAction
);

promptRoutes.get("/prompt-llm-providers", isAuth, PromptController.listLlmProviders);
promptRoutes.get("/prompt-global-rules", isAuth, PromptController.getGlobalBehaviorRules);
promptRoutes.put("/prompt-global-rules", isAuth, PromptController.updateGlobalBehaviorRules);
promptRoutes.get("/prompt-templates", isAuth, PromptController.listAgentTemplates);
promptRoutes.post("/prompt/from-template", isAuth, PromptController.createAgentFromTemplate);
promptRoutes.post("/prompt/generate-image", isAuth, PromptController.generateAgentImage);
promptRoutes.post("/prompt/:promptId/external-mcp-test", isAuth, PromptController.testExternalMcp);

promptRoutes.put("/prompt/:promptId", isAuth, PromptController.update);

promptRoutes.delete("/prompt/:promptId", isAuth, PromptController.remove);

export default promptRoutes;
