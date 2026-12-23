import crypto from "crypto";
import axios from "axios";
import { Op } from "sequelize";
import AppError from "../../errors/AppError";
import ApiCredential from "../../models/ApiCredential";
import PlatformWebhook from "../../models/PlatformWebhook";
import PlatformWebhookDelivery from "../../models/PlatformWebhookDelivery";
import PlatformApiRequestLog from "../../models/PlatformApiRequestLog";

export const PLATFORM_BUSINESS_EVENTS = [
  { event: "contact.created", description: "Novo contato cadastrado no CRM" },
  { event: "contact.updated", description: "Dados do contato atualizados" },
  { event: "ticket.created", description: "Novo atendimento aberto" },
  { event: "ticket.closed", description: "Atendimento finalizado" },
  { event: "opportunity.created", description: "Nova oportunidade no funil" },
  { event: "opportunity.stage_changed", description: "Oportunidade mudou de etapa" },
  { event: "opportunity.won", description: "Oportunidade marcada como ganha" },
  { event: "opportunity.lost", description: "Oportunidade marcada como perdida" },
  { event: "appointment.created", description: "Agendamento criado" },
  { event: "appointment.confirmed", description: "Agendamento confirmado pelo cliente" },
  { event: "invoice.created", description: "Fatura WL emitida" },
  { event: "invoice.paid", description: "Fatura paga ou reconciliada" },
  { event: "lgpd.opt_out", description: "Solicitação de opt-out/blacklist LGPD" }
];

export function signWebhookPayload(secret: string, bodyString: string): string {
  return crypto.createHmac("sha256", secret || "vertice-webhook-secret").update(bodyString).digest("hex");
}

export async function listPlatformWebhooks(companyId: number) {
  return PlatformWebhook.findAll({
    where: { companyId },
    order: [["createdAt", "DESC"]]
  });
}

export async function savePlatformWebhook(params: {
  companyId: number;
  id?: number;
  data: any;
}) {
  const d = params.data || {};
  if (params.id) {
    const existing = await PlatformWebhook.findOne({ where: { id: params.id, companyId: params.companyId } });
    if (!existing) throw new AppError("Webhook não encontrado.", 404);
    await existing.update({
      name: d.name ?? existing.name,
      url: d.url ?? existing.url,
      events: Array.isArray(d.events) ? d.events : existing.events,
      headers: d.headers && typeof d.headers === "object" ? d.headers : existing.headers,
      maxRetries: d.maxRetries !== undefined ? Number(d.maxRetries) : existing.maxRetries,
      isActive: d.isActive !== undefined ? Boolean(d.isActive) : existing.isActive
    });
    return existing;
  }

  if (!d.name || !d.url) throw new AppError("Nome e URL do webhook são obrigatórios.", 400);
  const secret = String(d.secret || `whsec_${crypto.randomBytes(16).toString("hex")}`);
  return PlatformWebhook.create({
    companyId: params.companyId,
    name: String(d.name).trim(),
    url: String(d.url).trim(),
    secret,
    events: Array.isArray(d.events) ? d.events : ["*"],
    headers: d.headers && typeof d.headers === "object" ? d.headers : {},
    maxRetries: Math.min(10, Math.max(1, Number(d.maxRetries || 3))),
    isActive: d.isActive !== false
  } as any);
}

export async function deletePlatformWebhook(companyId: number, id: number) {
  const existing = await PlatformWebhook.findOne({ where: { id, companyId } });
  if (!existing) throw new AppError("Webhook não encontrado.", 404);
  await existing.destroy();
  return { ok: true };
}

export async function deliverWebhookOnce(
  webhook: PlatformWebhook,
  eventName: string,
  payload: Record<string, any>,
  attempt = 1
): Promise<PlatformWebhookDelivery> {
  const envelope = {
    event: eventName,
    timestamp: new Date().toISOString(),
    companyId: webhook.companyId,
    data: payload
  };
  const bodyString = JSON.stringify(envelope);
  const signature = signWebhookPayload(webhook.secret, bodyString);

  let httpStatus: number | null = null;
  let responseBody = "";
  let status: "delivered" | "retrying" | "failed" = "delivered";
  let errorMessage: string | null = null;
  let nextRetryAt: Date | null = null;
  let deliveredAt: Date | null = null;

  try {
    const resp = await axios.post(webhook.url, bodyString, {
      timeout: 8000,
      headers: {
        "Content-Type": "application/json",
        "X-Vertice-Event": eventName,
        "X-Vertice-Signature": `sha256=${signature}`,
        ...(webhook.headers || {})
      }
    });
    httpStatus = Number(resp.status || 200);
    responseBody = typeof resp.data === "string" ? resp.data.slice(0, 500) : JSON.stringify(resp.data || {}).slice(0, 500);
    if (httpStatus >= 200 && httpStatus < 300) {
      status = "delivered";
      deliveredAt = new Date();
    } else {
      throw new Error(`HTTP ${httpStatus}`);
    }
  } catch (err: any) {
    httpStatus = err?.response?.status ? Number(err.response.status) : null;
    errorMessage = err?.message || "Falha de entrega HTTP";
    if (attempt < Number(webhook.maxRetries || 3)) {
      status = "retrying";
      nextRetryAt = new Date(Date.now() + attempt * 5 * 60 * 1000);
    } else {
      status = "failed";
    }
  }

  const delivery = await PlatformWebhookDelivery.create({
    companyId: webhook.companyId,
    webhookId: webhook.id,
    eventName,
    payload: envelope,
    httpStatus,
    responseBody,
    attempt,
    status,
    nextRetryAt,
    errorMessage,
    deliveredAt
  } as any);

  await webhook.update({
    lastStatus: status,
    lastTriggeredAt: new Date()
  });

  return delivery;
}

export async function dispatchPlatformWebhookEvent(
  companyId: number,
  eventName: string,
  payload: Record<string, any>
): Promise<PlatformWebhookDelivery[]> {
  const hooks = await PlatformWebhook.findAll({
    where: { companyId, isActive: true }
  });
  const matched = hooks.filter(
    (h) => Array.isArray(h.events) && (h.events.includes("*") || h.events.includes(eventName))
  );
  const deliveries: PlatformWebhookDelivery[] = [];
  for (const h of matched) {
    deliveries.push(await deliverWebhookOnce(h, eventName, payload, 1));
  }
  return deliveries;
}

export async function testPlatformWebhook(companyId: number, webhookId: number, eventName = "contact.created") {
  const webhook = await PlatformWebhook.findOne({ where: { id: webhookId, companyId } });
  if (!webhook) throw new AppError("Webhook não encontrado.", 404);
  return deliverWebhookOnce(
    webhook,
    eventName,
    { test: true, message: "Evento de teste disparado pelo CRM Vértice" },
    1
  );
}

export async function retryPendingWebhookDeliveries() {
  const due = await PlatformWebhookDelivery.findAll({
    where: {
      status: "retrying",
      nextRetryAt: { [Op.lte]: new Date() }
    },
    limit: 30
  });
  let retried = 0;
  for (const d of due) {
    const webhook = await PlatformWebhook.findByPk(d.webhookId);
    if (!webhook || !webhook.isActive) {
      await d.update({ status: "failed" });
      continue;
    }
    const nextAttempt = Number(d.attempt || 1) + 1;
    await deliverWebhookOnce(webhook, d.eventName, d.payload?.data || d.payload || {}, nextAttempt);
    await d.update({ status: "superseded" });
    retried += 1;
  }
  return { retried };
}

export async function listWebhookDeliveries(companyId: number, webhookId?: number) {
  const where: any = { companyId };
  if (webhookId) where.webhookId = webhookId;
  return PlatformWebhookDelivery.findAll({
    where,
    order: [["createdAt", "DESC"]],
    limit: 100
  });
}

export async function recordApiRequestLog(params: {
  companyId: number;
  credentialId?: number | null;
  method: string;
  path: string;
  statusCode: number;
  ipAddress?: string;
  durationMs: number;
  scopesUsed?: string[];
}) {
  try {
    return await PlatformApiRequestLog.create({
      companyId: params.companyId,
      credentialId: params.credentialId || null,
      method: params.method,
      path: params.path.slice(0, 500),
      statusCode: params.statusCode,
      ipAddress: params.ipAddress || "",
      durationMs: Math.max(0, Math.round(params.durationMs)),
      scopesUsed: params.scopesUsed || []
    } as any);
  } catch {
    return null;
  }
}

export async function listApiLogsAndTokens(companyId: number) {
  const [tokens, logs] = await Promise.all([
    ApiCredential.findAll({
      where: { companyId },
      attributes: ["id", "name", "keyPrefix", "scopes", "lastUsedAt", "expiresAt", "revokedAt", "createdAt"],
      order: [["createdAt", "DESC"]]
    }),
    PlatformApiRequestLog.findAll({
      where: { companyId },
      order: [["createdAt", "DESC"]],
      limit: 100
    })
  ]);
  return { tokens, logs };
}
