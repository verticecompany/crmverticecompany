/**
 * Um único aviso por travada (ticket 122, 22/12/2026: 6 alertas no grupo para o mesmo
 * cliente; de novo em 31/12/2026 com um número que acabou sendo outro bot — "não envia
 * mais de um aviso que a pessoa está esperando a resposta"). Antes liberava de novo
 * sozinho a cada 30 minutos, o que virava vários avisos ao longo do dia numa travada que
 * nunca se resolve (ex: conversa com outro bot em loop). Agora só libera de novo quando o
 * agente realmente volta a responder (clearStallNotice) — nunca por tempo.
 * Memória do processo decide na hora (sem corrida entre mensagens simultâneas); uma cópia em
 * dataWebhook.agentStall sobrevive a um deploy.
 */
import Ticket from "../../models/Ticket";
import logger from "../../utils/logger";
import { normalizeTicketDataWebhook } from "../AgentProactiveServices/agentProactiveTicketState";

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
  if (last) return false;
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
