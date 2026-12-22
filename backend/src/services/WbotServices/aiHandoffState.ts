import cacheLayer from "../../libs/cache";
import logger from "../../utils/logger";

/**
 * "A IA passou este ticket para um humano". Fica no Redis porque o ticket.dataWebhook é
 * regravado pelo agente depois da transferência e apagava o marcador (ticket 122, 22/12).
 */
export interface AiHandoff {
  at: string;
  sent?: "wait" | "price";
}

const key = (ticketId: number): string => `ai:handoff:${ticketId}`;

const write = async (ticketId: number, state: AiHandoff): Promise<void> => {
  try {
    await cacheLayer.set(key(ticketId), JSON.stringify(state), "EX", 24 * 60 * 60);
  } catch (e) {
    logger.warn(`[HANDOFF] falha ao gravar marcador ticket=${ticketId}: ${e}`);
  }
};

export const markAiHandoff = (ticketId: number): Promise<void> =>
  write(ticketId, { at: new Date().toISOString() });

export const setAiHandoffSent = (ticketId: number, state: AiHandoff, sent: "wait" | "price") =>
  write(ticketId, { ...state, sent });

export const readAiHandoff = async (ticketId: number): Promise<AiHandoff | null> => {
  try {
    const raw = await cacheLayer.get(key(ticketId));
    return raw ? (JSON.parse(raw) as AiHandoff) : null;
  } catch (e) {
    logger.warn(`[HANDOFF] falha ao ler marcador ticket=${ticketId}: ${e}`);
    return null;
  }
};
