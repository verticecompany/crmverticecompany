/**
 * Um aviso por travada (ticket 122, 22/12/2026: 6 alertas no grupo para o mesmo cliente).
 * Libera de novo só quando o agente volta a responder ou após 30 minutos.
 * Memória do processo decide na hora (sem corrida entre mensagens simultâneas); uma cópia em
 * dataWebhook.agentStall sobrevive a um deploy.
 */
import Ticket from "../../models/Ticket";
import logger from "../../utils/logger";
import { normalizeTicketDataWebhook } from "../AgentProactiveServices/agentProactiveTicketState";

export const STALL_RENOTIFY_AFTER_MS = 30 * 60 * 1000;
const state = new Map<number, number | null>(); // null = já liberado

async function persist(ticketId: number, notifiedAt: number | null): Promise<void> {
  try {
    const fresh = await Ticket.findByPk(ticketId);
    if (!fresh) return;
    const dw = normalizeTicketDataWebhook(fresh.dataWebhook) as Record<string, unknown>;
    if (notifiedAt === null && !dw.agentStall) return;
    if (notifiedAt === null) delete dw.agentStall;
    else dw.agentStall = { notifiedAt };
    await fresh.update({ dataWebhook: dw as any });
  } catch (e) {
    logger.warn(`[AGENT-STALL] falha ao persistir estado ticket=${ticketId}`, e as any);
  }
}

/** true = pode mandar a espera e o alerta agora (e já fica marcado). */
export function claimStallNotice(ticket: Ticket, now = Date.now()): boolean {
  const saved = (normalizeTicketDataWebhook(ticket.dataWebhook) as any)?.agentStall?.notifiedAt;
  const last = state.has(ticket.id) ? state.get(ticket.id) : Number(saved) || null;
  if (last && now - last < STALL_RENOTIFY_AFTER_MS) return false;
  state.set(ticket.id, now);
  void persist(ticket.id, now);
  return true;
}

/** Chamar quando o agente entregou uma resposta de verdade ao cliente. */
export async function clearStallNotice(ticket: Ticket): Promise<void> {
  const saved = (normalizeTicketDataWebhook(ticket.dataWebhook) as any)?.agentStall;
  if (!state.get(ticket.id) && !saved) return;
  state.set(ticket.id, null);
  await persist(ticket.id, null);
}
