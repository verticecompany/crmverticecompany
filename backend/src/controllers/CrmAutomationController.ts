import { Request, Response } from "express";
import CrmAutomationRule from "../models/CrmAutomationRule";
import AppError from "../errors/AppError";

export const index = async (req: Request, res: Response): Promise<Response> => {
  const { companyId } = req.user;
  const rules = await CrmAutomationRule.findAll({
    where: { companyId },
    order: [["id", "DESC"]]
  });
  return res.status(200).json({ rules });
};

export const store = async (req: Request, res: Response): Promise<Response> => {
  const { companyId } = req.user;
  const { name, active, triggerType, triggerConfig, actionType, actionConfig } =
    req.body || {};

  if (!String(name || "").trim() || !triggerType || !actionType) {
    throw new AppError("Nome, gatilho e ação são obrigatórios.", 400);
  }

  const rule = await CrmAutomationRule.create({
    companyId,
    name: String(name).trim(),
    active: active !== false,
    triggerType: String(triggerType),
    triggerConfig: triggerConfig || {},
    actionType: String(actionType),
    actionConfig: actionConfig || {}
  } as any);

  return res.status(201).json(rule);
};

export const update = async (req: Request, res: Response): Promise<Response> => {
  const { companyId } = req.user;
  const { id } = req.params;

  const rule = await CrmAutomationRule.findOne({
    where: { id: Number(id), companyId }
  });
  if (!rule) {
    throw new AppError("Regra de automação não encontrada.", 404);
  }

  const { name, active, triggerType, triggerConfig, actionType, actionConfig } =
    req.body || {};

  await rule.update({
    ...(name !== undefined ? { name: String(name).trim() } : {}),
    ...(active !== undefined ? { active: Boolean(active) } : {}),
    ...(triggerType !== undefined ? { triggerType: String(triggerType) } : {}),
    ...(triggerConfig !== undefined ? { triggerConfig } : {}),
    ...(actionType !== undefined ? { actionType: String(actionType) } : {}),
    ...(actionConfig !== undefined ? { actionConfig } : {})
  });

  return res.status(200).json(rule);
};

export const remove = async (req: Request, res: Response): Promise<Response> => {
  const { companyId } = req.user;
  const { id } = req.params;

  const rule = await CrmAutomationRule.findOne({
    where: { id: Number(id), companyId }
  });
  if (!rule) {
    throw new AppError("Regra de automação não encontrada.", 404);
  }

  await rule.destroy();
  return res.status(200).json({ deleted: true });
};
