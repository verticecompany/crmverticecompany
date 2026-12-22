import axios from "axios";
import { Op } from "sequelize";
import AppError from "../../errors/AppError";
import Whatsapp from "../../models/Whatsapp";
import Message from "../../models/Message";
import CampaignShipping from "../../models/CampaignShipping";
import QuickMessage from "../../models/QuickMessage";
import Setting from "../../models/Setting";
import Contact from "../../models/Contact";
import Ticket from "../../models/Ticket";
import InstanceHealthSnapshot from "../../models/InstanceHealthSnapshot";
import ChipWarmupPlan from "../../models/ChipWarmupPlan";
import ChannelUsageLog from "../../models/ChannelUsageLog";
import MonitoredWhatsappGroup from "../../models/MonitoredWhatsappGroup";
import HistoryImportJob from "../../models/HistoryImportJob";
import ListWhatsAppGroupsService from "../WhatsappService/ListWhatsAppGroupsService";
import { getMetaAccessToken } from "../WhatsAppOficial/metaWhatsAppAuth";
import { syncWhatsAppMetaPhoneProfile } from "../WhatsAppOficial/syncWhatsAppMetaPhoneProfile";
import { dataMessages } from "../../libs/wbot";
import { getIO } from "../../libs/socket";
import logger from "../../utils/logger";
import { appendPhase4AuditLog } from "./Phase4PermissionsAndAuditService";

const USAGE_BUDGET_KEY = "phase4_channel_usage_budget";

export const META_TARIFFS_USD: Record<string, number> = {
  marketing: 0.0625,
  utility: 0.008,
  authentication: 0.0315,
  service: 0.0,
  sms: 0.019
};

export function computeWarmupDailyTarget(plan: {
  currentDay: number;
  startDailyTarget: number;
  dailyIncrement: number;
  maxDailyLimit: number;
}): number {
  const day = Math.max(1, Number(plan.currentDay || 1));
  const raw = Number(plan.startDailyTarget || 15) + (day - 1) * Number(plan.dailyIncrement || 15);
  return Math.min(Number(plan.maxDailyLimit || 300), Math.max(5, raw));
}

export function evaluateInstanceRiskScore(params: {
  status?: string | null;
  qualityRating?: string | null;
  messagingLimit?: string | null;
  retries?: number | null;
  failedCount24h: number;
  totalOutbound24h: number;
  channel?: string | null;
}): {
  riskScore: number;
  riskLevel: "healthy" | "warning" | "critical";
  failureRate24h: number;
  recommendations: string[];
} {
  let score = 0;
  const recommendations: string[] = [];

  const status = String(params.status || "").toUpperCase();
  const quality = String(params.qualityRating || "UNKNOWN").toUpperCase();
  const retries = Number(params.retries || 0);
  const failureRate24h =
    params.totalOutbound24h > 0
      ? Math.round((params.failedCount24h / params.totalOutbound24h) * 10000) / 100
      : 0;

  if (status === "DISCONNECTED" || status === "QRCODE" || status === "TIMEOUT") {
    score += 35;
    recommendations.push("Instância desconectada: reconecte o QR Code ou valide as credenciais Meta antes de disparar.");
  }

  if (quality === "RED") {
    score += 45;
    recommendations.push("Qualidade Meta em VERMELHO (alto risco de bloqueio): pause campanhas de marketing e envie apenas respostas de serviço.");
  } else if (quality === "YELLOW") {
    score += 25;
    recommendations.push("Qualidade Meta em AMARELO: reduza envios frios por 48h e priorize contatos engajados.");
  }

  if (retries >= 3) {
    score += Math.min(25, retries * 5);
    recommendations.push(`Sessão com ${retries} tentativas recentes de reconexão: verifique estabilidade da rede/chip.`);
  }

  if (failureRate24h >= 15) {
    score += 30;
    recommendations.push(`Taxa de falha nas últimas 24h em ${failureRate24h}%: limpe números inválidos na base CRM.`);
  } else if (failureRate24h >= 5) {
    score += 15;
    recommendations.push(`Taxa de falha de ${failureRate24h}% detectada: revise lista de opt-out/blacklist.`);
  }

  if (
    params.channel !== "whatsapp_oficial" &&
    params.totalOutbound24h > 250
  ) {
    score += 20;
    recommendations.push("Volume diário elevado em WhatsApp Web/QR: ative ou respeite o plano de aquecimento gradual de chips.");
  }

  score = Math.min(100, Math.max(0, score));
  const riskLevel: "healthy" | "warning" | "critical" =
    score >= 60 ? "critical" : score >= 25 ? "warning" : "healthy";

  if (recommendations.length === 0) {
    recommendations.push("Número operando dentro dos parâmetros saudáveis. Mantenha opt-in claro e cadência equilibrada.");
  }

  return { riskScore: score, riskLevel, failureRate24h, recommendations };
}

export async function syncAndEvaluateInstancesHealth(companyId: number, userId?: number | null) {
  const whatsapps = await Whatsapp.findAll({
    where: { companyId },
    order: [["id", "ASC"]]
  });

  const since24h = new Date(Date.now() - 24 * 60 * 60 * 1000);
  const snapshots: InstanceHealthSnapshot[] = [];
  const preventiveAlerts: any[] = [];

  for (const wpp of whatsapps) {
    if (wpp.channel === "whatsapp_oficial") {
      try {
        await syncWhatsAppMetaPhoneProfile(wpp);
        await wpp.reload();
      } catch {
        /* non-blocking */
      }
    }

    const totalOutbound24h = await Message.count({
      where: {
        companyId,
        fromMe: true,
        createdAt: { [Op.gte]: since24h }
      },
      include: [
        {
          model: Ticket,
          as: "ticket",
          required: true,
          where: { whatsappId: wpp.id },
          attributes: []
        }
      ]
    }).catch(() => 0);

    const failedCount24h = await CampaignShipping.count({
      where: {
        createdAt: { [Op.gte]: since24h },
        confirmation: false
      }
    }).catch(() => 0);

    const evalResult = evaluateInstanceRiskScore({
      status: wpp.status,
      qualityRating: (wpp as any).meta_quality_rating || "UNKNOWN",
      messagingLimit: (wpp as any).meta_messaging_limit || null,
      retries: wpp.retries,
      failedCount24h: Math.min(totalOutbound24h, failedCount24h),
      totalOutbound24h,
      channel: wpp.channel
    });

    const alertTriggered = evalResult.riskLevel !== "healthy";

    const snap = await InstanceHealthSnapshot.create({
      companyId,
      whatsappId: wpp.id,
      channel: wpp.channel || "whatsapp",
      qualityRating: (wpp as any).meta_quality_rating || "UNKNOWN",
      messagingLimit: (wpp as any).meta_messaging_limit || null,
      statusSnapshot: wpp.status || "UNKNOWN",
      riskScore: evalResult.riskScore,
      riskLevel: evalResult.riskLevel,
      blockedCount24h: 0,
      reportCount24h: 0,
      failureRate24h: evalResult.failureRate24h,
      recommendations: evalResult.recommendations,
      alertTriggered,
      syncedAt: new Date()
    } as any);

    snapshots.push(snap);

    if (alertTriggered) {
      const alertPayload = {
        whatsappId: wpp.id,
        name: wpp.name,
        number: wpp.number,
        riskLevel: evalResult.riskLevel,
        riskScore: evalResult.riskScore,
        recommendations: evalResult.recommendations
      };
      preventiveAlerts.push(alertPayload);
      try {
        getIO()
          .of(String(companyId))
          .emit(`company-${companyId}-instance-alert`, alertPayload);
      } catch {
        /* ignore */
      }
    }
  }

  if (userId) {
    await appendPhase4AuditLog({
      companyId,
      userId,
      action: "instances.health_sync",
      entity: "instance_health_snapshots",
      details: { totalChecked: snapshots.length, alertsCount: preventiveAlerts.length }
    });
  }

  return { snapshots, preventiveAlerts };
}

export async function getInstancesHealthDashboard(companyId: number) {
  const whatsapps = await Whatsapp.findAll({
    where: { companyId },
    order: [["id", "ASC"]]
  });

  const latestByWhatsapp: any[] = [];
  for (const wpp of whatsapps) {
    let latest = await InstanceHealthSnapshot.findOne({
      where: { companyId, whatsappId: wpp.id },
      order: [["syncedAt", "DESC"]]
    });

    if (!latest) {
      const evalResult = evaluateInstanceRiskScore({
        status: wpp.status,
        qualityRating: (wpp as any).meta_quality_rating || "UNKNOWN",
        messagingLimit: (wpp as any).meta_messaging_limit || null,
        retries: wpp.retries,
        failedCount24h: 0,
        totalOutbound24h: 0,
        channel: wpp.channel
      });
      latest = await InstanceHealthSnapshot.create({
        companyId,
        whatsappId: wpp.id,
        channel: wpp.channel || "whatsapp",
        qualityRating: (wpp as any).meta_quality_rating || "UNKNOWN",
        messagingLimit: (wpp as any).meta_messaging_limit || null,
        statusSnapshot: wpp.status || "UNKNOWN",
        riskScore: evalResult.riskScore,
        riskLevel: evalResult.riskLevel,
        failureRate24h: evalResult.failureRate24h,
        recommendations: evalResult.recommendations,
        alertTriggered: evalResult.riskLevel !== "healthy",
        syncedAt: new Date()
      } as any);
    }

    latestByWhatsapp.push({
      whatsapp: {
        id: wpp.id,
        name: wpp.name,
        number: wpp.number,
        status: wpp.status,
        channel: wpp.channel,
        meta_quality_rating: (wpp as any).meta_quality_rating || null,
        meta_messaging_limit: (wpp as any).meta_messaging_limit || null,
        meta_verified_name: (wpp as any).meta_verified_name || null
      },
      snapshot: latest
    });
  }

  const alerts = latestByWhatsapp.filter((i) => i.snapshot.riskLevel !== "healthy");

  return {
    instances: latestByWhatsapp,
    summary: {
      total: whatsapps.length,
      healthy: latestByWhatsapp.filter((i) => i.snapshot.riskLevel === "healthy").length,
      warning: latestByWhatsapp.filter((i) => i.snapshot.riskLevel === "warning").length,
      critical: latestByWhatsapp.filter((i) => i.snapshot.riskLevel === "critical").length
    },
    activeAlerts: alerts.map((a) => ({
      whatsappId: a.whatsapp.id,
      name: a.whatsapp.name,
      riskLevel: a.snapshot.riskLevel,
      riskScore: a.snapshot.riskScore,
      recommendations: a.snapshot.recommendations
    }))
  };
}

export async function listWarmupPlans(companyId: number) {
  const plans = await ChipWarmupPlan.findAll({
    where: { companyId },
    include: [{ model: Whatsapp, as: "whatsapp", attributes: ["id", "name", "number", "status", "channel"] }],
    order: [["createdAt", "DESC"]]
  });

  const todayStr = new Date().toISOString().slice(0, 10);
  const enriched = [];
  for (const p of plans) {
    if (p.lastResetDate && p.lastResetDate !== todayStr) {
      await p.update({ sentToday: 0, receivedToday: 0, lastResetDate: todayStr });
    }
    const targetToday = computeWarmupDailyTarget(p);
    enriched.push({
      ...p.toJSON(),
      targetToday,
      progressPct: Math.min(100, Math.round((Number(p.sentToday || 0) / Math.max(1, targetToday)) * 100))
    });
  }
  return enriched;
}

export async function saveWarmupPlan(params: {
  companyId: number;
  userId: number;
  id?: number;
  data: any;
}) {
  const todayStr = new Date().toISOString().slice(0, 10);
  if (params.id) {
    const existing = await ChipWarmupPlan.findOne({
      where: { id: params.id, companyId: params.companyId }
    });
    if (!existing) throw new AppError("Plano de aquecimento não encontrado.", 404);
    await existing.update(params.data);
    await appendPhase4AuditLog({
      companyId: params.companyId,
      userId: params.userId,
      action: "warmup.update",
      entity: "chip_warmup_plans",
      entityId: existing.id
    });
    return existing;
  }

  const whatsappId = Number(params.data?.whatsappId);
  if (!whatsappId) throw new AppError("Selecione uma instância WhatsApp.", 400);

  const created = await ChipWarmupPlan.create({
    companyId: params.companyId,
    whatsappId,
    name: String(params.data?.name || `Aquecimento Instância #${whatsappId}`),
    status: params.data?.status || "active",
    currentDay: Math.max(1, Number(params.data?.currentDay || 1)),
    totalDays: Math.max(7, Number(params.data?.totalDays || 21)),
    startDailyTarget: Math.max(5, Number(params.data?.startDailyTarget || 15)),
    dailyIncrement: Math.max(5, Number(params.data?.dailyIncrement || 15)),
    maxDailyLimit: Math.max(20, Number(params.data?.maxDailyLimit || 300)),
    sentToday: 0,
    receivedToday: 0,
    lastResetDate: todayStr,
    notes: params.data?.notes || ""
  } as any);

  await appendPhase4AuditLog({
    companyId: params.companyId,
    userId: params.userId,
    action: "warmup.create",
    entity: "chip_warmup_plans",
    entityId: created.id
  });
  return created;
}

export async function recordWarmupCycle(params: {
  companyId: number;
  userId: number;
  planId: number;
  sentDelta?: number;
  receivedDelta?: number;
  advanceDay?: boolean;
}) {
  const plan = await ChipWarmupPlan.findOne({
    where: { id: params.planId, companyId: params.companyId }
  });
  if (!plan) throw new AppError("Plano de aquecimento não encontrado.", 404);

  const nextSent = Math.max(0, Number(plan.sentToday || 0) + Number(params.sentDelta || 0));
  const nextReceived = Math.max(0, Number(plan.receivedToday || 0) + Number(params.receivedDelta || 0));
  let nextDay = Number(plan.currentDay || 1);
  let nextStatus = plan.status;

  if (params.advanceDay) {
    if (nextDay >= Number(plan.totalDays || 21)) {
      nextStatus = "completed";
    } else {
      nextDay += 1;
    }
  }

  await plan.update({
    sentToday: nextSent,
    receivedToday: nextReceived,
    currentDay: nextDay,
    status: nextStatus,
    lastResetDate: new Date().toISOString().slice(0, 10),
    lastProgressAt: new Date()
  });

  await appendPhase4AuditLog({
    companyId: params.companyId,
    userId: params.userId,
    action: "warmup.cycle",
    entity: "chip_warmup_plans",
    entityId: plan.id,
    details: { nextDay, nextSent, nextReceived }
  });

  return {
    ...plan.toJSON(),
    targetToday: computeWarmupDailyTarget(plan)
  };
}

export async function getUsageBudgetConfig(companyId: number) {
  const row = await Setting.findOne({ where: { companyId, key: USAGE_BUDGET_KEY } });
  const defaults = {
    usdToBrl: 5.8,
    monthlyBudgetBrl: 500,
    currentBalanceBrl: 500,
    alertThresholdPct: 80
  };
  if (!row?.value) return defaults;
  try {
    return { ...defaults, ...JSON.parse(row.value) };
  } catch {
    return defaults;
  }
}

export async function updateUsageBudgetConfig(companyId: number, userId: number, data: any) {
  const current = await getUsageBudgetConfig(companyId);
  const next = {
    usdToBrl: Number(data?.usdToBrl ?? current.usdToBrl),
    monthlyBudgetBrl: Number(data?.monthlyBudgetBrl ?? current.monthlyBudgetBrl),
    currentBalanceBrl: Number(data?.currentBalanceBrl ?? current.currentBalanceBrl),
    alertThresholdPct: Math.min(99, Math.max(10, Number(data?.alertThresholdPct ?? current.alertThresholdPct)))
  };
  const existing = await Setting.findOne({ where: { companyId, key: USAGE_BUDGET_KEY } });
  if (existing) await existing.update({ value: JSON.stringify(next) });
  else await Setting.create({ companyId, key: USAGE_BUDGET_KEY, value: JSON.stringify(next) } as any);

  await appendPhase4AuditLog({
    companyId,
    userId,
    action: "usage_budget.update",
    entity: "settings",
    details: next
  });
  return next;
}

export async function logChannelUsage(params: {
  companyId: number;
  whatsappId?: number | null;
  channel?: string;
  category: "marketing" | "utility" | "authentication" | "service" | "sms";
  quantity?: number;
  referenceId?: string;
}) {
  const cfg = await getUsageBudgetConfig(params.companyId);
  const qty = Math.max(1, Number(params.quantity || 1));
  const unitUsd = META_TARIFFS_USD[params.category] ?? 0.01;
  const totalBrl = Math.round(qty * unitUsd * cfg.usdToBrl * 100) / 100;
  const periodDate = new Date().toISOString().slice(0, 10);

  return ChannelUsageLog.create({
    companyId: params.companyId,
    whatsappId: params.whatsappId || null,
    channel: params.channel || (params.category === "sms" ? "sms" : "whatsapp_oficial"),
    category: params.category,
    quantity: qty,
    unitCostUsd: unitUsd,
    totalCostBrl: totalBrl,
    periodDate,
    referenceId: params.referenceId || null
  } as any);
}

export async function getUsageSummaryAndBudget(companyId: number, monthPrefix?: string) {
  const prefix = monthPrefix || new Date().toISOString().slice(0, 7);
  const logs = await ChannelUsageLog.findAll({
    where: {
      companyId,
      periodDate: { [Op.like]: `${prefix}%` }
    }
  });

  const cfg = await getUsageBudgetConfig(companyId);
  const categories = ["marketing", "utility", "authentication", "service", "sms"];
  const byCategory: Record<string, { quantity: number; costUsd: number; costBrl: number }> = {};
  for (const c of categories) {
    byCategory[c] = { quantity: 0, costUsd: 0, costBrl: 0 };
  }

  let totalBrl = 0;
  let totalQuantity = 0;
  for (const row of logs) {
    const cat = categories.includes(row.category) ? row.category : "utility";
    const q = Number(row.quantity || 0);
    const usd = Number(row.unitCostUsd || 0) * q;
    const brl = Number(row.totalCostBrl || 0);
    byCategory[cat].quantity += q;
    byCategory[cat].costUsd = Math.round((byCategory[cat].costUsd + usd) * 10000) / 10000;
    byCategory[cat].costBrl = Math.round((byCategory[cat].costBrl + brl) * 100) / 100;
    totalBrl += brl;
    totalQuantity += q;
  }

  const budget = Math.max(1, Number(cfg.monthlyBudgetBrl || 500));
  const consumedPct = Math.round((totalBrl / budget) * 1000) / 10;
  const remainingBalance = Math.round((Number(cfg.currentBalanceBrl || 0) - totalBrl) * 100) / 100;
  const balanceAlert =
    consumedPct >= Number(cfg.alertThresholdPct || 80) || remainingBalance <= budget * 0.2;

  return {
    month: prefix,
    config: cfg,
    byCategory,
    totalQuantity,
    totalCostBrl: Math.round(totalBrl * 100) / 100,
    consumedPct,
    remainingBalance,
    balanceAlert,
    alertMessage: balanceAlert
      ? `Alerta de saldo/consumo: ${consumedPct}% do orçamento mensal utilizado (saldo estimado R$ ${remainingBalance.toFixed(2)}).`
      : null
  };
}

export function calculateMetaAndCoexEstimate(input: {
  marketingQty?: number;
  utilityQty?: number;
  authQty?: number;
  serviceQty?: number;
  smsQty?: number;
  usdToBrl?: number;
  coexInboundPct?: number;
}) {
  const rate = Number(input.usdToBrl || 5.8);
  const marketingQty = Math.max(0, Number(input.marketingQty || 0));
  const utilityQty = Math.max(0, Number(input.utilityQty || 0));
  const authQty = Math.max(0, Number(input.authQty || 0));
  const serviceQty = Math.max(0, Number(input.serviceQty || 0));
  const smsQty = Math.max(0, Number(input.smsQty || 0));
  const coexInboundPct = Math.min(90, Math.max(0, Number(input.coexInboundPct ?? 35)));

  const breakdown = {
    marketingUsd: Math.round(marketingQty * META_TARIFFS_USD.marketing * 100) / 100,
    utilityUsd: Math.round(utilityQty * META_TARIFFS_USD.utility * 100) / 100,
    authUsd: Math.round(authQty * META_TARIFFS_USD.authentication * 100) / 100,
    serviceUsd: 0,
    smsUsd: Math.round(smsQty * META_TARIFFS_USD.sms * 100) / 100
  };

  const totalUsd =
    breakdown.marketingUsd + breakdown.utilityUsd + breakdown.authUsd + breakdown.smsUsd;
  const totalBrl = Math.round(totalUsd * rate * 100) / 100;

  // COEX+: parte dos atendimentos iniciados organicamente no App/24h evita custo de Marketing/Utility
  const estimatedCoexSavingsBrl =
    Math.round((breakdown.marketingUsd * (coexInboundPct / 100)) * rate * 100) / 100;
  const coexTotalBrl = Math.max(0, Math.round((totalBrl - estimatedCoexSavingsBrl) * 100) / 100);

  const totalDailyMsgs = Math.ceil((marketingQty + utilityQty + authQty + serviceQty) / 30);
  const recommendedTier =
    totalDailyMsgs > 10000
      ? "TIER_100K"
      : totalDailyMsgs > 1000
        ? "TIER_10K"
        : totalDailyMsgs > 250
          ? "TIER_1K"
          : "TIER_250";

  return {
    rateUsdBrl: rate,
    breakdown,
    totalUsd: Math.round(totalUsd * 100) / 100,
    totalBrl,
    coex: {
      coexInboundPct,
      estimatedCoexSavingsBrl,
      netProjectedBrl: coexTotalBrl,
      freeServiceWindowMessages: serviceQty
    },
    capacity: {
      estimatedDailyVolume: totalDailyMsgs,
      recommendedTier
    }
  };
}

export async function listMetaTemplatesForCompany(companyId: number, whatsappId?: number) {
  const where: any = { companyId, isOficial: true };
  if (whatsappId) where.whatsappId = whatsappId;
  return QuickMessage.findAll({
    where,
    order: [["updatedAt", "DESC"]]
  });
}

export async function submitMetaTemplateForApproval(params: {
  companyId: number;
  userId: number;
  whatsappId: number;
  name: string;
  category: "MARKETING" | "UTILITY" | "AUTHENTICATION";
  language?: string;
  bodyText: string;
  headerText?: string;
  footerText?: string;
}) {
  const whatsapp = await Whatsapp.findOne({
    where: { id: params.whatsappId, companyId: params.companyId }
  });
  if (!whatsapp) throw new AppError("Instância não encontrada.", 404);

  const safeName = String(params.name || "")
    .toLowerCase()
    .replace(/[^a-z0-9_]/g, "_")
    .replace(/^_+|_+$/g, "");
  if (!safeName) throw new AppError("Nome do template inválido (use apenas letras minúsculas, números e _).", 400);

  const components: any[] = [];
  if (params.headerText?.trim()) {
    components.push({ type: "HEADER", format: "TEXT", text: params.headerText.trim() });
  }
  components.push({ type: "BODY", text: String(params.bodyText || "").trim() });
  if (params.footerText?.trim()) {
    components.push({ type: "FOOTER", text: params.footerText.trim() });
  }

  const metaToken = getMetaAccessToken(whatsapp);
  const wabaId = whatsapp.waba_id;
  let metaId = `local_${Date.now()}`;
  let metaStatus = "PENDING";
  let submittedRemote = false;

  if (metaToken && wabaId) {
    try {
      const resp = await axios.post(
        `https://graph.facebook.com/v21.0/${wabaId}/message_templates`,
        {
          name: safeName,
          category: params.category || "UTILITY",
          language: params.language || "pt_BR",
          components
        },
        { headers: { Authorization: `Bearer ${metaToken}` } }
      );
      metaId = String(resp.data?.id || metaId);
      metaStatus = String(resp.data?.status || "PENDING");
      submittedRemote = true;
    } catch (err: any) {
      throw new AppError(
        err?.response?.data?.error?.message || "Falha ao enviar template para aprovação da Meta.",
        err?.response?.status || 400
      );
    }
  }

  const saved = await QuickMessage.create({
    shortcode: safeName,
    message: params.bodyText,
    companyId: params.companyId,
    userId: params.userId,
    geral: true,
    isMedia: false,
    visao: true,
    isOficial: true,
    language: params.language || "pt_BR",
    status: metaStatus,
    category: params.category || "UTILITY",
    metaID: metaId,
    whatsappId: whatsapp.id
  } as any);

  await appendPhase4AuditLog({
    companyId: params.companyId,
    userId: params.userId,
    action: "meta_template.submit",
    entity: "QuickMessage",
    entityId: saved.id,
    details: { safeName, submittedRemote, metaStatus }
  });

  return { template: saved, submittedRemote };
}

export async function syncAndListMonitoredGroups(companyId: number, whatsappId?: number) {
  if (whatsappId) {
    const whatsapp = await Whatsapp.findOne({ where: { id: whatsappId, companyId } });
    if (whatsapp && whatsapp.channel !== "whatsapp_oficial") {
      try {
        const liveGroups = await ListWhatsAppGroupsService({ companyId, whatsappId });
        if (Array.isArray(liveGroups)) {
          for (const g of liveGroups as any[]) {
            const jid = String(g.id || g.jid || "");
            if (!jid) continue;
            const [row] = await MonitoredWhatsappGroup.findOrCreate({
              where: { companyId, whatsappId, groupJid: jid },
              defaults: {
                companyId,
                whatsappId,
                groupJid: jid,
                subject: String(g.subject || g.name || jid),
                participantsCount: Array.isArray(g.participants) ? g.participants.length : Number(g.size || 0),
                isMonitored: true,
                allowBotReply: false,
                autoExtractLeads: false
              } as any
            });
            await row.update({
              subject: String(g.subject || row.subject),
              participantsCount: Array.isArray(g.participants) ? g.participants.length : row.participantsCount
            });
          }
        }
      } catch (err: any) {
        logger.warn(`[MONITORED GROUPS] sync live skipped wpp #${whatsappId}: ${err?.message || err}`);
      }
    }
  }

  const where: any = { companyId };
  if (whatsappId) where.whatsappId = whatsappId;

  return MonitoredWhatsappGroup.findAll({
    where,
    include: [{ model: Whatsapp, as: "whatsapp", attributes: ["id", "name", "status"] }],
    order: [["updatedAt", "DESC"]]
  });
}

export async function updateMonitoredGroup(params: {
  companyId: number;
  userId: number;
  groupId: number;
  data: any;
}) {
  const row = await MonitoredWhatsappGroup.findOne({
    where: { id: params.groupId, companyId: params.companyId }
  });
  if (!row) throw new AppError("Grupo não encontrado.", 404);
  await row.update({
    isMonitored: params.data.isMonitored ?? row.isMonitored,
    allowBotReply: params.data.allowBotReply ?? row.allowBotReply,
    autoExtractLeads: params.data.autoExtractLeads ?? row.autoExtractLeads,
    queueId: params.data.queueId !== undefined ? params.data.queueId : row.queueId
  });
  await appendPhase4AuditLog({
    companyId: params.companyId,
    userId: params.userId,
    action: "monitored_group.update",
    entity: "monitored_whatsapp_groups",
    entityId: row.id
  });
  return row;
}

export async function listHistoryImportJobs(companyId: number, whatsappId?: number) {
  const where: any = { companyId };
  if (whatsappId) where.whatsappId = whatsappId;
  return HistoryImportJob.findAll({
    where,
    include: [{ model: Whatsapp, as: "whatsapp", attributes: ["id", "name", "number"] }],
    order: [["createdAt", "DESC"]],
    limit: 50
  });
}

export async function startHistoryImportJob(params: {
  companyId: number;
  userId: number;
  whatsappId: number;
  fromDate?: string | null;
  toDate?: string | null;
  includeGroups?: boolean;
}) {
  const whatsapp = await Whatsapp.findOne({
    where: { id: params.whatsappId, companyId: params.companyId }
  });
  if (!whatsapp) throw new AppError("Instância não encontrada.", 404);

  const fromDate = params.fromDate ? new Date(params.fromDate) : new Date(Date.now() - 7 * 24 * 60 * 60 * 1000);
  const toDate = params.toDate ? new Date(params.toDate) : new Date();

  const job = await HistoryImportJob.create({
    companyId: params.companyId,
    whatsappId: whatsapp.id,
    userId: params.userId,
    status: "running",
    fromDate,
    toDate,
    includeGroups: Boolean(params.includeGroups),
    startedAt: new Date()
  } as any);

  try {
    const bufferMsgs = Array.isArray((dataMessages as any)?.[whatsapp.id])
      ? (dataMessages as any)[whatsapp.id]
      : [];

    let totalFound = bufferMsgs.length;
    let importedCount = 0;
    let duplicateCount = 0;
    const duplicateReport: any[] = [];

    if (bufferMsgs.length > 0) {
      const seenWids = new Set<string>();
      for (const raw of bufferMsgs) {
        const wid = String(raw?.key?.id || "");
        const jid = String(raw?.key?.remoteJid || "");
        if (!params.includeGroups && jid.endsWith("@g.us")) continue;
        if (wid && seenWids.has(wid)) {
          duplicateCount += 1;
          duplicateReport.push({ wid, remoteJid: jid, reason: "Duplicado no lote" });
          continue;
        }
        if (wid) {
          seenWids.add(wid);
          const existsDb = await Message.findOne({
            where: { companyId: params.companyId, wid },
            attributes: ["id", "wid"]
          });
          if (existsDb) {
            duplicateCount += 1;
            duplicateReport.push({ wid, remoteJid: jid, reason: "Já existente no CRM" });
            continue;
          }
        }
        importedCount += 1;
      }
    } else {
      // Audita duplicidade de contatos/mensagens no histórico existente da instância
      const contacts = await Contact.findAll({
        where: { companyId: params.companyId },
        attributes: ["id", "name", "number"],
        limit: 500
      });
      totalFound = contacts.length;
      const seenNumbers = new Map<string, number>();
      for (const c of contacts) {
        const normalized = String(c.number || "").replace(/\D/g, "").slice(-11);
        if (!normalized) continue;
        if (seenNumbers.has(normalized)) {
          duplicateCount += 1;
          duplicateReport.push({
            contactId: c.id,
            name: c.name,
            number: c.number,
            originalContactId: seenNumbers.get(normalized),
            reason: "Número coincidente no histórico"
          });
        } else {
          seenNumbers.set(normalized, c.id);
          importedCount += 1;
        }
      }
    }

    await job.update({
      status: "completed",
      totalFound,
      importedCount,
      duplicateCount,
      duplicateReport: duplicateReport.slice(0, 200),
      finishedAt: new Date()
    });
  } catch (err: any) {
    await job.update({
      status: "failed",
      errorMessage: err?.message || "Erro ao importar histórico",
      finishedAt: new Date()
    });
  }

  await appendPhase4AuditLog({
    companyId: params.companyId,
    userId: params.userId,
    action: "instances.history_import",
    entity: "history_import_jobs",
    entityId: job.id,
    details: {
      whatsappId: whatsapp.id,
      totalFound: job.totalFound,
      importedCount: job.importedCount,
      duplicateCount: job.duplicateCount
    }
  });

  return job;
}
