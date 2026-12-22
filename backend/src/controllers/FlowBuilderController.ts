import { Request, Response } from "express";
import CreateWebHookService from "../services/WebhookService/CreateWebHookService";
import DeleteWebHookService from "../services/WebhookService/DeleteWebHookService";
import UpdateWebHookService from "../services/WebhookService/UpdateWebHookService";
import GetWebHookService from "../services/WebhookService/GetWebHookService";
import DispatchWebHookService from "../services/WebhookService/DispatchWebHookService";
import ListFlowBuilderService from "../services/FlowBuilderService/ListFlowBuilderService";
import CreateFlowBuilderService from "../services/FlowBuilderService/CreateFlowBuilderService";
import UpdateFlowBuilderService from "../services/FlowBuilderService/UpdateFlowBuilderService";
import DeleteFlowBuilderService from "../services/FlowBuilderService/DeleteFlowBuilderService";
import GetFlowBuilderService from "../services/FlowBuilderService/GetFlowBuilderService";
import FlowUpdateDataService from "../services/FlowBuilderService/FlowUpdateDataService";
import FlowsGetDataService from "../services/FlowBuilderService/FlowsGetDataService";
import UploadImgFlowBuilderService from "../services/FlowBuilderService/UploadImgFlowBuilderService";
import UploadAudioFlowBuilderService from "../services/FlowBuilderService/UploadAudioFlowBuilderService";
import DuplicateFlowBuilderService from "../services/FlowBuilderService/DuplicateFlowBuilderService";
import UploadAllFlowBuilderService from "../services/FlowBuilderService/UploadAllFlowBuilderService";
import CreateFlowFromTemplateService from "../services/FlowBuilderService/CreateFlowFromTemplateService";
import { AUTOMATION_TEMPLATES } from "../services/FlowBuilderService/automationTemplates";
import { testPromptSandboxChat } from "../services/PromptServices/PromptCapacityAndKeyService";
import ImportExternalFlowService from "../services/FlowBuilderService/ImportExternalFlowService";
import {
  RICH_FLOW_TEMPLATES,
  SYSTEM_FLOW_VARIABLES,
  createRichFlowFromTemplate,
  simulateFlowExecution
} from "../services/FlowBuilderService/FlowCatalogAndSimulationService";
import { FlowBuilderModel } from "../models/FlowBuilder";
import AppError from "../errors/AppError";

export const createFlow = async (
  req: Request,
  res: Response
): Promise<Response> => {
  const { name } = req.body;
  const userId = parseInt(req.user.id);
  const { companyId } = req.user;

  const flow = await CreateFlowBuilderService({
    userId,
    name,
    companyId
  });

  if(flow === 'exist'){
    return res.status(402).json('exist')
  }

  return res.status(200).json(flow);
};

export const updateFlow = async (
  req: Request,
  res: Response
): Promise<Response> => {
  const { companyId } = req.user;
  const { flowId, name } = req.body;

  const flow = await UpdateFlowBuilderService({ companyId, name, flowId });

  if(flow === 'exist'){
    return res.status(402).json('exist')
  }

  return res.status(200).json(flow);
};

export const deleteFlow = async (
  req: Request,
  res: Response
): Promise<Response> => {
  const { idFlow } = req.params;

  const flowIdInt = parseInt(idFlow);

  const flow = await DeleteFlowBuilderService(flowIdInt);

  return res.status(200).json(flow);
};

export const myFlows = async (
  req: Request,
  res: Response
): Promise<Response> => {
  const { companyId } = req.user;

  const flows = await ListFlowBuilderService({
    companyId
  });

  return res.status(200).json(flows);
};

export const flowOne = async (
  req: Request,
  res: Response
): Promise<Response> => {
  const { idFlow } = req.params;

  const { companyId } = req.user;

  const idFlowInt = parseInt(idFlow);

  const webhook = await GetFlowBuilderService({
    companyId,
    idFlow: idFlowInt
  });

  return res.status(200).json(webhook);
};

export const FlowDataUpdate = async (
  req: Request,
  res: Response
): Promise<Response> => {
  const userId = parseInt(req.user.id);

  const bodyData = req.body;

  const { companyId } = req.user;

  const keys = Object.keys(bodyData);

  console.log(keys);

  const webhook = await FlowUpdateDataService({
    companyId,
    bodyData
  });

  return res.status(200).json(webhook);
};

export const FlowDataGetOne = async (
  req: Request,
  res: Response
): Promise<Response> => {
  const { idFlow } = req.params;

  const { companyId } = req.user;

  const idFlowInt = parseInt(idFlow);

  const webhook = await FlowsGetDataService({
    companyId,
    idFlow: idFlowInt
  });

  return res.status(200).json(webhook);
};

export const FlowUploadImg = async (req: Request, res: Response) => {
  const medias = req.files as Express.Multer.File[];
  const { companyId } = req.user;
  const userId = parseInt(req.user.id);

  if (medias.length === 0) {
    return res.status(400).json("No File");
  }

  let nameFile = medias[0].filename;

  if (medias[0].filename.split(".").length === 1) {
    nameFile = medias[0].filename + "." + medias[0].mimetype.split("/")[1];
  }

  const img = await UploadImgFlowBuilderService({
    userId,
    name: nameFile,
    companyId
  });
  return res.status(200).json(img);
};

export const FlowUploadAudio = async (req: Request, res: Response) => {
  const medias = req.files as Express.Multer.File[];
  const { companyId } = req.user;
  const userId = parseInt(req.user.id);

  if (medias.length === 0) {
    return res.status(400).json("No File");
  }

  let nameFile = medias[0].filename;

  if (medias[0].filename.split(".").length === 1) {
    nameFile = medias[0].filename + "." + medias[0].mimetype.split("/")[1];
  }

  const img = await UploadAudioFlowBuilderService({
    userId,
    name: nameFile,
    companyId
  });
  return res.status(200).json(img);
};

export const FlowDuplicate = async (req: Request, res: Response) => {
  const { flowId } = req.body;

  const newFlow = await DuplicateFlowBuilderService({ id: flowId });

  return res.status(200).json(newFlow);
};

export const listTemplates = async (
  req: Request,
  res: Response
): Promise<Response> => {
  return res.status(200).json({ templates: AUTOMATION_TEMPLATES });
};

export const createFromTemplate = async (
  req: Request,
  res: Response
): Promise<Response> => {
  const { templateId, message, phrase, connectionIds } = req.body;
  const userId = parseInt(req.user.id, 10);
  const { companyId } = req.user;

  if (!templateId) {
    throw new AppError("Informe o modelo de automação", 400);
  }

  const created = await CreateFlowFromTemplateService({
    userId,
    companyId,
    templateId,
    message,
    phrase,
    connectionIds
  });

  return res.status(201).json(created);
};

export const FlowUploadAll = async (req: Request, res: Response) => {
  const medias = req.files as Express.Multer.File[];

  const { companyId } = req.user;
  const userId = parseInt(req.user.id);

  if (medias.length === 0) {
    return res.status(400).json("No File");
  }

  const items = await UploadAllFlowBuilderService({
    userId,
    medias: medias,
    companyId
  });
  return res.status(200).json(items);
};

export const simulateFlowAi = async (
  req: Request,
  res: Response
): Promise<Response> => {
  const { companyId } = req.user;
  const {
    nodeType,
    nodeData,
    userMessage,
    history = [],
    variables = {}
  } = req.body || {};

  const cfg = nodeData?.typebotIntegration || nodeData || {};
  let rawPrompt = String(
    cfg.prompt ||
      cfg.systemPrompt ||
      "Você é um assistente virtual cordial e objetivo."
  );

  // Interpola variáveis capturadas no fluxo (${var} ou {{var}}) em modo dry-run
  if (variables && typeof variables === "object") {
    for (const [key, val] of Object.entries(variables)) {
      const safeVal = String(val ?? "");
      rawPrompt = rawPrompt
        .replace(new RegExp(`\\$\\{${key}\\}`, "g"), safeVal)
        .replace(new RegExp(`\\{\\{${key}\\}\\}`, "g"), safeVal);
    }
  }

  const provider =
    nodeType === "gemini"
      ? "gemini"
      : cfg.provider || undefined;

  const normalizedHistory = Array.isArray(history)
    ? history
        .filter((m: any) => m && m.content)
        .map((m: any) => ({
          role: m.role === "assistant" ? "assistant" : "user",
          content: String(m.content)
        }))
    : [];

  const msgText = String(userMessage || "").trim() || "Olá";
  const messages = [
    ...normalizedHistory,
    { role: "user", content: msgText }
  ];

  const result = await testPromptSandboxChat({
    companyId,
    provider,
    apiKey: cfg.apiKey ? String(cfg.apiKey).trim() : undefined,
    model: cfg.model ? String(cfg.model).trim() : undefined,
    systemPrompt: rawPrompt,
    messages
  });

  return res.status(200).json({
    ...result,
    promptPreview: rawPrompt
  });
};

export const importFlow = async (
  req: Request,
  res: Response
): Promise<Response> => {
  const { companyId } = req.user;
  const userId = parseInt(req.user.id, 10);
  const { name, flowJson } = req.body || {};

  const imported = await ImportExternalFlowService({
    companyId,
    userId,
    name,
    flowJson
  });

  return res.status(200).json(imported);
};

export const listSystemVariables = async (
  req: Request,
  res: Response
): Promise<Response> => {
  return res.status(200).json({ variables: SYSTEM_FLOW_VARIABLES });
};

export const listRichTemplates = async (
  req: Request,
  res: Response
): Promise<Response> => {
  return res.status(200).json({ templates: RICH_FLOW_TEMPLATES });
};

export const createFromRichTemplate = async (
  req: Request,
  res: Response
): Promise<Response> => {
  const { companyId } = req.user;
  const userId = parseInt(req.user.id, 10);
  const { templateId, name } = req.body || {};
  if (!templateId) {
    throw new AppError("Informe o templateId para criar o fluxo.", 400);
  }
  const flow = await createRichFlowFromTemplate({
    companyId,
    userId,
    templateId: String(templateId),
    customName: name ? String(name) : undefined
  });
  return res.status(201).json(flow);
};

export const updateFlowSettings = async (
  req: Request,
  res: Response
): Promise<Response> => {
  const { companyId } = req.user;
  const idFlow = Number(req.params.idFlow);
  const flow = await FlowBuilderModel.findOne({
    where: { id: idFlow, company_id: companyId }
  });
  if (!flow) {
    throw new AppError("Fluxo não encontrado.", 404);
  }
  const { active, name, settings } = req.body || {};
  const currentFlow: any =
    typeof flow.flow === "string" ? JSON.parse(flow.flow) : flow.flow || {};
  await flow.update({
    ...(active !== undefined ? { active: Boolean(active) } : {}),
    ...(name ? { name: String(name).trim() } : {}),
    ...(settings && typeof settings === "object"
      ? {
          flow: {
            ...currentFlow,
            settings: {
              ...(currentFlow.settings || {}),
              ...settings
            }
          }
        }
      : {})
  });
  return res.status(200).json(flow);
};

export const getFlowLogs = async (
  req: Request,
  res: Response
): Promise<Response> => {
  const { companyId } = req.user;
  const idFlow = Number(req.params.idFlow);
  const flow = await FlowBuilderModel.findOne({
    where: { id: idFlow, company_id: companyId }
  });
  if (!flow) {
    throw new AppError("Fluxo não encontrado.", 404);
  }
  const currentFlow: any =
    typeof flow.flow === "string" ? JSON.parse(flow.flow) : flow.flow || {};
  return res.status(200).json({
    logs: Array.isArray(currentFlow.executionLogs)
      ? currentFlow.executionLogs
      : []
  });
};

export const simulateFlow = async (
  req: Request,
  res: Response
): Promise<Response> => {
  const { companyId } = req.user;
  const idFlow = Number(req.params.idFlow);
  const { userMessage, initialVariables, startNodeId } = req.body || {};
  const result = await simulateFlowExecution({
    companyId,
    flowId: idFlow,
    userMessage,
    initialVariables,
    startNodeId
  });
  return res.status(200).json(result);
};