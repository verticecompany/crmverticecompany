import { Request, Response } from "express";
import { analyzeAiArchitectInput } from "../services/AiArchitectServices/AiArchitectAnalyzeService";
import {
  buildAiArchitectResources,
  refineAiArchitectFlow
} from "../services/AiArchitectServices/AiArchitectBuildService";

export const analyze = async (
  req: Request,
  res: Response
): Promise<Response> => {
  const { companyId } = req.user;
  const { scriptText, audioBase64, audioMimeType, channels } = req.body || {};

  const result = await analyzeAiArchitectInput({
    companyId,
    scriptText,
    audioBase64,
    audioMimeType,
    channels
  });

  return res.status(200).json(result);
};

export const build = async (
  req: Request,
  res: Response
): Promise<Response> => {
  const { companyId } = req.user;
  const userId = parseInt(req.user.id, 10) || 0;
  const {
    name,
    scriptText,
    channels,
    answers,
    createAgent,
    createFlow
  } = req.body || {};

  const result = await buildAiArchitectResources({
    companyId,
    userId,
    name,
    scriptText: String(scriptText || ""),
    channels: Array.isArray(channels) ? channels : ["whatsapp"],
    answers: Array.isArray(answers) ? answers : [],
    createAgent,
    createFlow
  });

  return res.status(201).json(result);
};

export const refine = async (
  req: Request,
  res: Response
): Promise<Response> => {
  const { companyId } = req.user;
  const { flowId, nodes, edges, instruction } = req.body || {};

  const result = await refineAiArchitectFlow({
    companyId,
    flowId: flowId ? Number(flowId) : undefined,
    nodes,
    edges,
    instruction: String(instruction || "")
  });

  return res.status(200).json(result);
};
