/**
 * maybeSendHandoffAutoReply — item 2 do pedido de 21/12/2026 (ticket 122).
 *
 * Depois que handleTransferirChamado (PromptSmartActionExecutorService.ts) passa o
 * ticket para um humano (isBot:false, useIntegration:false, dataWebhook com o marcador
 * aiHandoffPending), o bot some de propósito — quem responde agora é o humano. Mas se o
 * cliente escrever de novo antes do humano aparecer, o ticket ficava completamente mudo,
 * sem nenhum aviso. Esta função manda UM aviso só ("O Marionildo já vai te chamar aqui,
 * {nome} 😊"), nunca repete e nunca reabre IA/fluxo: ela só marca o ticket como avisado
 * e retorna, sem tocar em isBot/useIntegration/queueId/userId.
 */

import { Session } from "../../libs/wbot";
import { Op } from "sequelize";
import Contact from "../../models/Contact";
import Message from "../../models/Message";
import Ticket from "../../models/Ticket";
import logger from "../../utils/logger";
import { readAiHandoff, setAiHandoffSent } from "./aiHandoffState";
import { substituteTransferCustomerName } from "../../helpers/assistantTransferIntent";
import { getJidOf } from "./getJidOf";
// eslint-disable-next-line import/no-cycle -- mesmo padrão já usado por verifyContact.ts, UpdateTicketService.ts etc.
import { verifyMessage } from "./wbotMessageListener";

const HANDOFF_WAIT_MESSAGE_TEMPLATE = "O Marionildo já vai te chamar aqui, {nome} 😊";
const HANDOFF_PRICE_MESSAGE_TEMPLATE = "O Marionildo já vai te passar o valor aqui, {nome} 😊";
const PRICE_QUESTION =
  /\b(valor|pre[cç]o|or[cç]amento)\b|quanto\s+(fica|custa|sai|[eé]\b|vai\s+(ficar|ser|custar|sair))/i;

/**
 * true quando mandou (ou já tinha mandado antes) o aviso único; false quando a mensagem
 * atual deve seguir o fluxo normal (nada a ver com um handoff pendente).
 */
export async function maybeSendHandoffAutoReply(params: {
  ticket: Ticket;
  contact: Contact;
  /** Conexão QR (Baileys). Na API Oficial passe `send`. */
  wbot?: Session;
  send?: (text: string) => Promise<void>;
  isGroup: boolean;
  fromMe: boolean;
  isImported: boolean;
  body?: string;
}): Promise<boolean> {
  const { ticket, contact, wbot, send, isGroup, fromMe, isImported } = params;
  if (fromMe || isGroup || isImported) return false;
  if (ticket.status === "closed") return false;
  if (ticket.isBot !== false) return false;
  if (ticket.useIntegration) return false;
  if (!ticket.userId) return false;

  const handoff = await readAiHandoff(ticket.id);
  if (!handoff) return false;
  const asksPrice = PRICE_QUESTION.test(params.body || "");
  /** Um aviso só; a pergunta de valor ainda ganha a dela se antes saiu só o "já vai te chamar". */
  if (handoff.sent === "price" || (handoff.sent === "wait" && !asksPrice)) return true;

  // Se o humano já respondeu depois da transferência, o aviso não faz sentido. O primeiro
  // minuto é ignorado porque a mensagem de fechamento do próprio bot sai nele.
  const handoffAt = Date.parse(handoff.at) || 0;
  const humanReply = await Message.findOne({
    where: {
      ticketId: ticket.id,
      fromMe: true,
      isPrivate: false,
      createdAt: { [Op.gt]: new Date(handoffAt + 60_000) }
    }
  });
  if (humanReply) return false;

  try {
    const text = substituteTransferCustomerName(
      asksPrice ? HANDOFF_PRICE_MESSAGE_TEMPLATE : HANDOFF_WAIT_MESSAGE_TEMPLATE,
      // Só o primeiro nome que tenha letra ("Luiz Fiaux" vira "Luiz").
      String(contact?.name || "").split(/\s+/).find(part => /[A-Za-zÀ-ÿ]/.test(part))
    );
    if (send) {
      await send(text);
    } else {
      const sentMessage = await wbot!.sendMessage(getJidOf(contact), { text, linkPreview: null });
      // Persiste no histórico para o Marionildo ver o aviso na timeline.
      wbot!.store(sentMessage!);
      await verifyMessage(sentMessage!, ticket, contact, undefined, false, false, true);
    }
    logger.info(
      `[HANDOFF-AUTO-REPLY] aviso único enviado ticket=${ticket.id} userId=${ticket.userId}`
    );
  } catch (e) {
    logger.warn(`[HANDOFF-AUTO-REPLY] falha ao enviar aviso único ticket=${ticket.id}`, e as any);
    // Falhou o envio: não marca como enviado, para poder tentar de novo na próxima mensagem.
    return true;
  }

  await setAiHandoffSent(ticket.id, handoff, asksPrice ? "price" : "wait");

  return true;
}
