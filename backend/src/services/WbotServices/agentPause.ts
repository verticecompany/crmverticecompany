/**
 * A loja respondeu pelo celular: o agente fica calado nessa conversa (pedido de 23/12/2026).
 * A pausa dura 24h a partir da última resposta da loja e vale para o contato inteiro.
 */
import cacheLayer from "../../libs/cache";
import logger from "../../utils/logger";

export const AGENT_PAUSE_SECONDS = 24 * 60 * 60;
const MAX_REMEMBERED = 5000;

/** IDs do que o próprio CRM enviou por esta sessão, para não confundir o eco com o celular. */
const sentByCrm = new Set<string>();

export function rememberSentByCrm(id?: string | null): void {
  if (!id) return;
  sentByCrm.add(id);
  if (sentByCrm.size > MAX_REMEMBERED) sentByCrm.delete(sentByCrm.values().next().value);
}

const key = (companyId: number, contactId: number): string =>
  `agent:paused:${companyId}:${contactId}`;

export async function noteShopPhoneReply(params: {
  companyId: number;
  contactId: number;
  wid?: string | null;
  body?: string;
  msgType?: string;
  /** Segundos, como vem do WhatsApp. */
  timestamp: number;
}): Promise<boolean> {
  const { companyId, contactId, wid, body, msgType, timestamp } = params;
  if (wid && sentByCrm.has(wid)) return false;
  // \u200e = agente/CRM; \u200c = campanha.
  if (/[\u200e\u200c]/.test(body || "")) return false;
  if (msgType === "protocolMessage" || msgType === "editedMessage") return false;

  const age = Math.max(0, Math.floor(Date.now() / 1000 - (timestamp || Date.now() / 1000)));
  const ttl = AGENT_PAUSE_SECONDS - age;
  if (ttl <= 0) return false;

  try {
    await cacheLayer.set(key(companyId, contactId), new Date().toISOString(), "EX", ttl);
    logger.info(`[AGENT-PAUSE] loja respondeu pelo celular, contato=${contactId} agente pausado`);
    return true;
  } catch (e) {
    logger.warn(`[AGENT-PAUSE] falha ao pausar contato=${contactId}: ${e}`);
    return false;
  }
}

export async function isAgentPaused(companyId: number, contactId: number): Promise<boolean> {
  try {
    return Boolean(await cacheLayer.get(key(companyId, contactId)));
  } catch (e) {
    logger.warn(`[AGENT-PAUSE] falha ao ler pausa contato=${contactId}: ${e}`);
    return false;
  }
}
