import { Request, Response } from "express";
import CrmAutomationRule from "../models/CrmAutomationRule";
import Setting from "../models/Setting";
import AppError from "../errors/AppError";
import {
  getCrmAutomationLogs,
  getCrmAutomationSettings,
  runTimedCrmAutomationsJob,
  saveCrmAutomationSettings
} from "../services/LeadSalesServices/EvaluateCrmAutomationsService";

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

export const runNow = async (req: Request, res: Response): Promise<Response> => {
  const { companyId } = req.user;
  const result = await runTimedCrmAutomationsJob(companyId);
  return res.status(200).json({
    ok: true,
    ...result
  });
};

export const getSettings = async (req: Request, res: Response): Promise<Response> => {
  const { companyId } = req.user;
  const settings = await getCrmAutomationSettings(companyId);
  return res.status(200).json({ settings });
};

export const updateSettings = async (req: Request, res: Response): Promise<Response> => {
  const { companyId } = req.user;
  const settings = await saveCrmAutomationSettings(companyId, req.body || {});
  return res.status(200).json({ settings });
};

export const getLogs = async (req: Request, res: Response): Promise<Response> => {
  const { companyId } = req.user;
  const logs = await getCrmAutomationLogs(companyId);
  return res.status(200).json({ logs });
};

export const exportRules = async (req: Request, res: Response): Promise<Response> => {
  const { companyId } = req.user;
  const rules = await CrmAutomationRule.findAll({
    where: { companyId },
    order: [["id", "ASC"]]
  });
  return res.status(200).json({
    version: 1,
    exportedAt: new Date().toISOString(),
    rules: rules.map((r) => ({
      name: r.name,
      active: r.active,
      triggerType: r.triggerType,
      triggerConfig: r.triggerConfig || {},
      actionType: r.actionType,
      actionConfig: r.actionConfig || {}
    }))
  });
};

export const importRules = async (req: Request, res: Response): Promise<Response> => {
  const { companyId } = req.user;
  const rawList = Array.isArray(req.body?.rules)
    ? req.body.rules
    : Array.isArray(req.body)
      ? req.body
      : [];

  if (rawList.length === 0) {
    throw new AppError("Nenhuma regra encontrada no JSON enviado.", 400);
  }

  const created: CrmAutomationRule[] = [];
  for (const item of rawList) {
    const name = String(item?.name || item?.title || "").trim();
    const triggerType = String(item?.triggerType || item?.rule_type || "stage_entered").trim();
    const actionType = String(item?.actionType || "move_stage").trim();
    if (!name) continue;
    const rule = await CrmAutomationRule.create({
      companyId,
      name,
      active: item?.active !== false && item?.is_active !== false,
      triggerType,
      triggerConfig: item?.triggerConfig || item?.criteria || {},
      actionType,
      actionConfig: item?.actionConfig || {}
    } as any);
    created.push(rule);
  }

  return res.status(201).json({ importedCount: created.length, rules: created });
};
