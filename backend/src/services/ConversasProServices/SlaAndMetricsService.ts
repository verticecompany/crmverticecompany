import SlaPolicy from "../../models/SlaPolicy";
import Ticket from "../../models/Ticket";
import TicketTraking from "../../models/TicketTraking";
import Message from "../../models/Message";
import Contact from "../../models/Contact";

const DEFAULT_BUSINESS_HOURS = {
  start: "08:00",
  end: "18:00",
  days: [1, 2, 3, 4, 5] // Mon-Fri (0 = Sun .. 6 = Sat)
};

function parseHmToMinutes(hm: string | undefined, fallback: number): number {
  const m = String(hm || "").match(/^(\d{1,2}):(\d{2})$/);
  if (!m) return fallback;
  return Number(m[1]) * 60 + Number(m[2]);
}

export function computeBusinessMinutesBetween(
  start: Date,
  end: Date,
  businessHours?: { start?: string; end?: string; days?: number[] } | null
): number {
  const startMs = new Date(start).getTime();
  const endMs = new Date(end).getTime();
  if (!Number.isFinite(startMs) || !Number.isFinite(endMs) || endMs <= startMs) {
    return 0;
  }

  const cfg = {
    startMin: parseHmToMinutes(businessHours?.start || DEFAULT_BUSINESS_HOURS.start, 480),
    endMin: parseHmToMinutes(businessHours?.end || DEFAULT_BUSINESS_HOURS.end, 1080),
    days: Array.isArray(businessHours?.days) && businessHours!.days!.length > 0
      ? businessHours!.days!
      : DEFAULT_BUSINESS_HOURS.days
  };

  if (cfg.endMin <= cfg.startMin) {
    return Math.round((endMs - startMs) / 60000);
  }

  let totalMinutes = 0;
  const cursor = new Date(startMs);
  cursor.setHours(0, 0, 0, 0);

  const endDay = new Date(endMs);
  endDay.setHours(0, 0, 0, 0);

  let guard = 0;
  while (cursor.getTime() <= endDay.getTime() && guard < 365) {
    guard++;
    const dow = cursor.getDay();
    if (cfg.days.includes(dow)) {
      const workStart = cursor.getTime() + cfg.startMin * 60000;
      const workEnd = cursor.getTime() + cfg.endMin * 60000;
      const overlapStart = Math.max(startMs, workStart);
      const overlapEnd = Math.min(endMs, workEnd);
      if (overlapEnd > overlapStart) {
        totalMinutes += (overlapEnd - overlapStart) / 60000;
      }
    }
    cursor.setDate(cursor.getDate() + 1);
  }

  return Math.round(totalMinutes * 10) / 10;
}

export async function resolveSlaPolicyForTicket(
  companyId: number,
  queueId?: number | null,
  priority?: string | null
): Promise<SlaPolicy | null> {
  const policies = await SlaPolicy.findAll({
    where: { companyId, active: true },
    order: [["id", "ASC"]]
  });
  if (policies.length === 0) return null;

  const prio = String(priority || "medium").toLowerCase();
  const qId = queueId ? Number(queueId) : null;

  return (
    policies.find((p) => Number(p.queueId) === qId && p.priority === prio) ||
    policies.find((p) => Number(p.queueId) === qId && !p.priority) ||
    policies.find((p) => p.queueId == null && p.priority === prio) ||
    policies.find((p) => p.queueId == null) ||
    policies[0]
  );
}

export async function recordFirstHumanResponse(
  ticketId: number,
  companyId: number
): Promise<void> {
  try {
    const ticket = await Ticket.findOne({ where: { id: ticketId, companyId } });
    if (!ticket || (ticket as any).firstResponseAt || ticket.isBot) return;

    const now = new Date();
    const policy = await resolveSlaPolicyForTicket(
      companyId,
      ticket.queueId,
      (ticket as any).priority
    );

    const startAnchor = (ticket as any).aiHandoffAt || ticket.createdAt;
    const elapsedMinutes = policy?.businessHoursOnly
      ? computeBusinessMinutesBetween(startAnchor, now, policy.businessHours)
      : Math.max(0, (now.getTime() - new Date(startAnchor).getTime()) / 60000);

    const firstTarget = policy?.firstResponseMinutes ?? (ticket as any).slaFirstResponseMinutes ?? 15;
    const resTarget = policy?.resolutionMinutes ?? (ticket as any).slaResolutionMinutes ?? 240;
    const breached = Boolean((ticket as any).slaBreached) || elapsedMinutes > firstTarget;

    await ticket.update({
      firstResponseAt: now,
      firstResponseSeconds: Math.max(
        0,
        Math.round((now.getTime() - new Date(startAnchor).getTime()) / 1000)
      ),
      slaFirstResponseMinutes: firstTarget,
      slaResolutionMinutes: resTarget,
      slaBreached: breached
    } as any);
  } catch {
    /* non-blocking */
  }
}

const POSITIVE_WORDS = [
  "obrigado",
  "obrigada",
  "perfeito",
  "excelente",
  "otimo",
  "ótimo",
  "maravilhoso",
  "adorei",
  "top",
  "parabens",
  "parabéns",
  "resolveu",
  "resolvido",
  "rapido",
  "rápido",
  "show",
  "bom"
];

const NEGATIVE_WORDS = [
  "absurdo",
  "pessimo",
  "péssimo",
  "horrivel",
  "horrível",
  "demora",
  "demorando",
  "reclamar",
  "reclamacao",
  "reclamação",
  "procon",
  "processar",
  "cancelar",
  "raiva",
  "lixo",
  "ruim",
  "nao funciona",
  "não funciona",
  "sem resposta",
  "engana"
];

export function analyzeTextSentimentHeuristic(text: string): {
  sentiment: "positive" | "neutral" | "negative";
  score: number;
} {
  const norm = String(text || "")
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "");
  if (!norm.trim()) return { sentiment: "neutral", score: 0.5 };

  let pos = 0;
  let neg = 0;
  for (const w of POSITIVE_WORDS) {
    const clean = w.normalize("NFD").replace(/[\u0300-\u036f]/g, "");
    if (norm.includes(clean)) pos++;
  }
  for (const w of NEGATIVE_WORDS) {
    const clean = w.normalize("NFD").replace(/[\u0300-\u036f]/g, "");
    if (norm.includes(clean)) neg++;
  }

  if (pos > neg) {
    return { sentiment: "positive", score: Math.min(1, 0.65 + (pos - neg) * 0.1) };
  }
  if (neg > pos) {
    return { sentiment: "negative", score: Math.max(0, 0.35 - (neg - pos) * 0.1) };
  }
  return { sentiment: "neutral", score: 0.5 };
}

export async function analyzeTicketSentimentAndMemory(
  ticketId: number,
  companyId: number
): Promise<{ sentiment: string; score: number; summary: string }> {
  const messages = await Message.findAll({
    where: { ticketId, companyId },
    order: [["createdAt", "ASC"]],
    limit: 60
  });

  const inboundTexts = messages.filter((m) => !m.fromMe).map((m) => String(m.body || ""));
  const combined = inboundTexts.join(" ");
  const { sentiment, score } = analyzeTextSentimentHeuristic(combined);

  const lastInbound = inboundTexts[inboundTexts.length - 1] || "";
  const summary =
    inboundTexts.length > 0
      ? `Cliente enviou ${inboundTexts.length} mensagem(ns). Último tópico: "${lastInbound.slice(0, 140)}"`
      : "Conversa sem mensagens recebidas do cliente.";

  const ticket = await Ticket.findOne({ where: { id: ticketId, companyId } });
  if (ticket) {
    await ticket.update({
      sentiment,
      sentimentScore: score,
      aiSummary: summary
    } as any);

    if (ticket.contactId) {
      const contact = await Contact.findByPk(ticket.contactId);
      if (contact) {
        const existingMem = Array.isArray((contact as any).aiMemory)
          ? [...((contact as any).aiMemory as any[])]
          : [];
        if (lastInbound && !existingMem.some((x) => x.fact === summary)) {
          existingMem.unshift({
            id: `mem_${ticket.id}_${Date.now()}`,
            fact: `[${(ticket as any).protocol || `#${ticket.id}`}] ${summary}`,
            updatedAt: new Date().toISOString()
          });
        }
        await contact.update({
          sentiment,
          aiMemory: existingMem.slice(0, 20)
        } as any);
      }
    }
  }

  return { sentiment, score, summary };
}

export async function finalizeTicketSlaAndMetrics(
  ticket: Ticket,
  ticketTraking?: TicketTraking | null
): Promise<void> {
  try {
    const now = new Date();
    const policy = await resolveSlaPolicyForTicket(
      ticket.companyId,
      ticket.queueId,
      (ticket as any).priority
    );

    const startAnchor = (ticket as any).aiHandoffAt || ticketTraking?.queuedAt || ticket.createdAt;
    const elapsedResMinutes = policy?.businessHoursOnly
      ? computeBusinessMinutesBetween(startAnchor, now, policy.businessHours)
      : Math.max(0, (now.getTime() - new Date(startAnchor).getTime()) / 60000);

    const resTarget = policy?.resolutionMinutes ?? (ticket as any).slaResolutionMinutes ?? 240;
    const firstTarget = policy?.firstResponseMinutes ?? (ticket as any).slaFirstResponseMinutes ?? 15;
    const breached = Boolean((ticket as any).slaBreached) || elapsedResMinutes > resTarget;

    const protocol =
      (ticket as any).protocol ||
      `VRT-${now.toISOString().slice(0, 10).replace(/-/g, "")}-${String(ticket.id).padStart(6, "0")}`;

    await ticket.update({
      protocol,
      resolutionSeconds: Math.max(
        0,
        Math.round((now.getTime() - new Date(startAnchor).getTime()) / 1000)
      ),
      slaFirstResponseMinutes: firstTarget,
      slaResolutionMinutes: resTarget,
      slaBreached: breached
    } as any);

    await analyzeTicketSentimentAndMemory(ticket.id, ticket.companyId).catch(() => {});
  } catch {
    /* non-blocking */
  }
}
