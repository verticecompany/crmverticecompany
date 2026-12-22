import { Op } from "sequelize";
import Ticket from "../../models/Ticket";
import Contact from "../../models/Contact";
import User from "../../models/User";
import Queue from "../../models/Queue";
import Whatsapp from "../../models/Whatsapp";
import Message from "../../models/Message";
import TicketTraking from "../../models/TicketTraking";
import SlaPolicy from "../../models/SlaPolicy";
import QuickMessage from "../../models/QuickMessage";
import { getPresenceOverview } from "./PresenceService";
import { getMetaWhatsAppSessionInfo } from "../WhatsAppOficial/getMetaWhatsAppSessionInfo";
import {
  buildMetaTemplateSend,
  parseTemplateVariables
} from "../WhatsAppOficial/buildMetaTemplatePayload";
import SendWhatsAppOficialMessage from "../WhatsAppOficial/SendWhatsAppOficialMessage";
import ShowTicketService from "../TicketServices/ShowTicketService";
import EnsureTicketWhatsApp from "../../helpers/EnsureTicketWhatsApp";
import { resolveSlaPolicyForTicket } from "./SlaAndMetricsService";

const H24_MS = 24 * 60 * 60 * 1000;
const EXPIRING_THRESHOLD_HOURS = 4;

export async function getOperationalRealtimePanel(
  companyId: number,
  filters?: {
    kpiFilter?: string;
    queueId?: number;
    userId?: number;
    channel?: string;
  }
) {
  const startOfDay = new Date();
  startOfDay.setHours(0, 0, 0, 0);

  const ticketWhere: any = {
    companyId,
    status: { [Op.in]: ["open", "pending", "chatbot", "lgpd"] }
  };
  if (filters?.queueId) ticketWhere.queueId = Number(filters.queueId);
  if (filters?.userId) ticketWhere.userId = Number(filters.userId);
  if (filters?.channel) ticketWhere.channel = String(filters.channel);

  const [activeTickets, queues, presence, closedToday, slaPolicies] = await Promise.all([
    Ticket.findAll({
      where: ticketWhere,
      include: [
        { model: Contact, as: "contact", attributes: ["id", "name", "number", "email", "profilePicUrl", "sentiment"] },
        { model: User, as: "user", attributes: ["id", "name", "presenceStatus", "maxConcurrentTickets"] },
        { model: Queue, as: "queue", attributes: ["id", "name", "color"] },
        { model: Whatsapp, as: "whatsapp", attributes: ["id", "name", "channel"] }
      ],
      order: [["updatedAt", "DESC"]],
      limit: 400
    }),
    Queue.findAll({ where: { companyId }, order: [["orderQueue", "ASC"], ["name", "ASC"]] }),
    getPresenceOverview(companyId),
    Ticket.findAll({
      where: {
        companyId,
        status: "closed",
        updatedAt: { [Op.gte]: startOfDay }
      },
      attributes: [
        "id",
        "queueId",
        "userId",
        "firstResponseSeconds",
        "resolutionSeconds",
        "slaBreached",
        "sentiment"
      ]
    }),
    SlaPolicy.findAll({ where: { companyId, active: true } })
  ]);

  const ticketIds = activeTickets.map((t) => t.id);
  const lastMessages = ticketIds.length
    ? await Message.findAll({
        where: { ticketId: { [Op.in]: ticketIds } },
        attributes: ["id", "ticketId", "fromMe", "body", "createdAt"],
        order: [["createdAt", "DESC"]],
        limit: ticketIds.length * 4
      })
    : [];

  const lastAnyMap = new Map<number, any>();
  const lastInboundMap = new Map<number, any>();
  for (const m of lastMessages) {
    const tid = Number(m.ticketId);
    if (!lastAnyMap.has(tid)) lastAnyMap.set(tid, m);
    if (!m.fromMe && !lastInboundMap.has(tid)) lastInboundMap.set(tid, m);
  }

  const now = Date.now();
  const enriched = await Promise.all(
    activeTickets.map(async (t: any) => {
      const lastMsg = lastAnyMap.get(t.id);
      const lastIn = lastInboundMap.get(t.id);
      const awaitingReply = Boolean(lastMsg && !lastMsg.fromMe && t.status !== "closed");
      const inBot = Boolean(t.isBot || t.status === "chatbot" || t.useIntegration);
      const waiting = t.status === "pending" && !inBot;
      const isNewToday = new Date(t.createdAt).getTime() >= startOfDay.getTime();
      const active = t.status === "open" && !inBot;

      let h24HoursRemaining: number | null = null;
      let h24Status: "ok" | "expiring" | "expired" | "na" = "na";
      if (t.channel === "whatsapp_oficial") {
        if (lastIn?.createdAt) {
          const expiresAt = new Date(lastIn.createdAt).getTime() + H24_MS;
          const remHours = (expiresAt - now) / (60 * 60 * 1000);
          h24HoursRemaining = Math.round(Math.max(0, remHours) * 10) / 10;
          if (remHours <= 0) h24Status = "expired";
          else if (remHours <= EXPIRING_THRESHOLD_HOURS) h24Status = "expiring";
          else h24Status = "ok";
        } else {
          h24Status = "expired";
          h24HoursRemaining = 0;
        }
      }

      const policy =
        slaPolicies.find((p) => Number(p.queueId) === Number(t.queueId) && p.priority === t.priority) ||
        slaPolicies.find((p) => p.queueId == null && p.priority === t.priority) ||
        slaPolicies[0] ||
        null;
      const targetFirstMin = t.slaFirstResponseMinutes || policy?.firstResponseMinutes || 15;
      const targetResMin = t.slaResolutionMinutes || policy?.resolutionMinutes || 240;
      const ageMin = Math.round((now - new Date(t.aiHandoffAt || t.createdAt).getTime()) / 60000);
      const slaRisk =
        Boolean(t.slaBreached) ||
        (!t.firstResponseAt && ageMin >= targetFirstMin) ||
        ageMin >= targetResMin;

      const aiHandoffWaitMinutes = t.aiHandoffAt
        ? Math.max(0, Math.round((now - new Date(t.aiHandoffAt).getTime()) / 60000))
        : t.status === "pending" && t.isBot === false
        ? Math.max(0, Math.round((now - new Date(t.updatedAt).getTime()) / 60000))
        : null;

      return {
        id: t.id,
        uuid: t.uuid,
        protocol: t.protocol || `#${t.id}`,
        status: t.status,
        priority: t.priority || "medium",
        channel: t.channel,
        isBot: Boolean(t.isBot),
        userId: t.userId,
        userName: t.user?.name || null,
        queueId: t.queueId,
        queueName: t.queue?.name || "Sem departamento",
        queueColor: t.queue?.color || "#64748b",
        whatsappId: t.whatsappId,
        whatsappName: t.whatsapp?.name || null,
        contact: t.contact,
        lastMessage: t.lastMessage,
        unreadMessages: t.unreadMessages,
        createdAt: t.createdAt,
        updatedAt: t.updatedAt,
        firstResponseSeconds: t.firstResponseSeconds,
        slaBreached: Boolean(t.slaBreached) || slaRisk,
        slaFirstResponseMinutes: targetFirstMin,
        slaResolutionMinutes: targetResMin,
        ageMinutes: ageMin,
        sentiment: t.sentiment || t.contact?.sentiment || "neutral",
        aiHandoffAt: t.aiHandoffAt,
        aiHandoffWaitMinutes,
        h24Status,
        h24HoursRemaining,
        flags: {
          waiting,
          awaitingReply,
          newToday: isNewToday,
          active,
          inBot,
          expiring24h: h24Status === "expiring" || h24Status === "expired"
        }
      };
    })
  );

  const kpis = {
    waiting: enriched.filter((x) => x.flags.waiting).length,
    awaitingReply: enriched.filter((x) => x.flags.awaitingReply).length,
    newToday: enriched.filter((x) => x.flags.newToday).length,
    active: enriched.filter((x) => x.flags.active).length,
    inBot: enriched.filter((x) => x.flags.inBot).length,
    expiring24h: enriched.filter((x) => x.flags.expiring24h).length,
    closedToday: closedToday.length,
    slaBreachedOpen: enriched.filter((x) => x.slaBreached).length
  };

  const kpiKey = String(filters?.kpiFilter || "").trim();
  const conversations = kpiKey
    ? enriched.filter((item) => Boolean((item.flags as any)[kpiKey]))
    : enriched;

  // Department table
  const deptMap = new Map<
    string,
    {
      queueId: number | null;
      name: string;
      color: string;
      waiting: number;
      active: number;
      inBot: number;
      expiring24h: number;
      slaBreached: number;
      closedToday: number;
      avgFirstResponseSec: number;
    }
  >();

  for (const q of queues) {
    deptMap.set(String(q.id), {
      queueId: q.id,
      name: q.name,
      color: q.color || "#3b82f6",
      waiting: 0,
      active: 0,
      inBot: 0,
      expiring24h: 0,
      slaBreached: 0,
      closedToday: 0,
      avgFirstResponseSec: 0
    });
  }

  for (const row of enriched) {
    const key = row.queueId ? String(row.queueId) : "unassigned";
    const cur = deptMap.get(key) || {
      queueId: null,
      name: "Sem departamento",
      color: "#64748b",
      waiting: 0,
      active: 0,
      inBot: 0,
      expiring24h: 0,
      slaBreached: 0,
      closedToday: 0,
      avgFirstResponseSec: 0
    };
    if (row.flags.waiting) cur.waiting += 1;
    if (row.flags.active) cur.active += 1;
    if (row.flags.inBot) cur.inBot += 1;
    if (row.flags.expiring24h) cur.expiring24h += 1;
    if (row.slaBreached) cur.slaBreached += 1;
    deptMap.set(key, cur);
  }

  const frByQueue = new Map<string, number[]>();
  for (const c of closedToday as any[]) {
    const key = c.queueId ? String(c.queueId) : "unassigned";
    const cur = deptMap.get(key);
    if (cur) cur.closedToday += 1;
    if (c.firstResponseSeconds != null) {
      const arr = frByQueue.get(key) || [];
      arr.push(Number(c.firstResponseSeconds));
      frByQueue.set(key, arr);
    }
  }
  for (const [key, arr] of frByQueue.entries()) {
    const cur = deptMap.get(key);
    if (cur && arr.length > 0) {
      cur.avgFirstResponseSec = Math.round(arr.reduce((a, b) => a + b, 0) / arr.length);
    }
  }

  // Agent table combining presence + active tickets + closed metrics
  const agentsTable = presence.agents.map((ag) => {
    const agTickets = enriched.filter((t) => Number(t.userId) === Number(ag.id));
    const agClosed = (closedToday as any[]).filter((t) => Number(t.userId) === Number(ag.id));
    const frVals = agClosed.map((t) => t.firstResponseSeconds).filter((v) => v != null);
    const resVals = agClosed.map((t) => t.resolutionSeconds).filter((v) => v != null);
    const breached = agTickets.filter((t) => t.slaBreached).length + agClosed.filter((t) => t.slaBreached).length;

    return {
      ...ag,
      awaitingReply: agTickets.filter((t) => t.flags.awaitingReply).length,
      closedToday: agClosed.length,
      slaBreached: breached,
      avgFirstResponseSec: frVals.length
        ? Math.round(frVals.reduce((a: number, b: number) => a + Number(b), 0) / frVals.length)
        : 0,
      avgResolutionSec: resVals.length
        ? Math.round(resVals.reduce((a: number, b: number) => a + Number(b), 0) / resVals.length)
        : 0
    };
  });

  const aiHandoffQueue = enriched.filter((x) => x.flags.waiting || x.aiHandoffAt);
  const window24hQueue = enriched.filter(
    (x) => x.channel === "whatsapp_oficial" && (x.h24Status === "expiring" || x.h24Status === "expired")
  );

  return {
    kpis,
    presenceCounts: presence.counts,
    conversations,
    departmentsTable: Array.from(deptMap.values()),
    agentsTable,
    aiHandoffQueue,
    window24hQueue
  };
}

export async function extendTicket24hWindowWithTemplate(params: {
  companyId: number;
  ticketId: number;
  templateId: number;
  variables?: any;
}) {
  let ticket = await ShowTicketService(params.ticketId, params.companyId);
  ticket = await EnsureTicketWhatsApp(ticket);

  if (ticket.channel !== "whatsapp_oficial") {
    throw new Error("Extensão de janela 24h via template se aplica a conexões WhatsApp API Oficial.");
  }

  const template = await QuickMessage.findOne({
    where: { id: params.templateId, companyId: params.companyId }
  });
  if (!template) {
    throw new Error("Template oficial não encontrado.");
  }

  const built = buildMetaTemplateSend(template, parseTemplateVariables(params.variables));

  await SendWhatsAppOficialMessage({
    body: built.view.previewText,
    ticket,
    quotedMsg: null,
    type: "template",
    media: null,
    template: built.payload,
    templateView: built.view
  });

  const session = await getMetaWhatsAppSessionInfo(ticket.id, params.companyId);
  return { ok: true, previewText: built.view.previewText, session };
}

export async function getSupervisionReports(
  companyId: number,
  filters?: { since?: string; until?: string; queueId?: number }
) {
  const sinceDate = filters?.since
    ? new Date(`${filters.since}T00:00:00`)
    : new Date(Date.now() - 30 * 24 * 60 * 60 * 1000);
  const untilDate = filters?.until ? new Date(`${filters.until}T23:59:59`) : new Date();

  const where: any = {
    companyId,
    createdAt: { [Op.between]: [sinceDate, untilDate] }
  };
  if (filters?.queueId) where.queueId = Number(filters.queueId);

  const [tickets, trakings] = await Promise.all([
    Ticket.findAll({
      where,
      attributes: [
        "id",
        "status",
        "queueId",
        "userId",
        "priority",
        "firstResponseSeconds",
        "resolutionSeconds",
        "slaBreached",
        "sentiment",
        "sentimentScore",
        "aiHandoffAt",
        "createdAt"
      ]
    }),
    TicketTraking.findAll({
      where: {
        companyId,
        createdAt: { [Op.gte]: sinceDate, [Op.lte]: untilDate }
      },
      attributes: ["ticketId", "chatbotAt", "startedAt", "finishedAt"]
    })
  ]);

  const frList = tickets
    .map((t: any) => t.firstResponseSeconds)
    .filter((v) => v != null)
    .map(Number);
  const resList = tickets
    .map((t: any) => t.resolutionSeconds)
    .filter((v) => v != null)
    .map(Number);

  const aiWaitSeconds: number[] = [];
  for (const tr of trakings) {
    if (tr.chatbotAt && tr.startedAt) {
      const diff = Math.round(
        (new Date(tr.startedAt).getTime() - new Date(tr.chatbotAt).getTime()) / 1000
      );
      if (diff >= 0 && diff < 86400 * 7) aiWaitSeconds.push(diff);
    }
  }

  const sentimentCounts = {
    positive: tickets.filter((t: any) => t.sentiment === "positive").length,
    neutral: tickets.filter((t: any) => !t.sentiment || t.sentiment === "neutral").length,
    negative: tickets.filter((t: any) => t.sentiment === "negative").length
  };

  const total = tickets.length;
  const breachedCount = tickets.filter((t: any) => Boolean(t.slaBreached)).length;
  const slaComplianceRate = total > 0 ? Math.round(((total - breachedCount) / total) * 100) : 100;

  return {
    totalTickets: total,
    closedTickets: tickets.filter((t) => t.status === "closed").length,
    breachedCount,
    slaComplianceRate,
    avgFirstResponseSeconds: frList.length
      ? Math.round(frList.reduce((a, b) => a + b, 0) / frList.length)
      : 0,
    avgResolutionSeconds: resList.length
      ? Math.round(resList.reduce((a, b) => a + b, 0) / resList.length)
      : 0,
    avgAiToHumanWaitSeconds: aiWaitSeconds.length
      ? Math.round(aiWaitSeconds.reduce((a, b) => a + b, 0) / aiWaitSeconds.length)
      : 0,
    sentimentCounts,
    priorityBreakdown: {
      urgent: tickets.filter((t: any) => t.priority === "urgent").length,
      high: tickets.filter((t: any) => t.priority === "high").length,
      medium: tickets.filter((t: any) => !t.priority || t.priority === "medium").length,
      low: tickets.filter((t: any) => t.priority === "low").length
    }
  };
}

export { resolveSlaPolicyForTicket };
