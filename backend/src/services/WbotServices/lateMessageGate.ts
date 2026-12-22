/**
 * Depois de uma reconexão o WhatsApp entrega de uma vez as mensagens acumuladas.
 * Elas são salvas normalmente, mas o agente responde no máximo uma vez por conversa,
 * e não responde se a última delas já for da própria loja.
 */

export const LATE_AFTER_MS = 2 * 60 * 1000;
export const LATE_QUIET_MS = 10 * 1000;

interface Latest {
  id: string;
  fromMe: boolean;
  timestampMs: number;
  seenAt: number;
}

const latestLate = new Map<string, Latest>();

const timestampMs = (msg: any): number => {
  const raw = msg?.messageTimestamp;
  const seconds = Number(typeof raw === "object" && raw ? raw.low ?? raw.toNumber?.() : raw);
  return Number.isFinite(seconds) ? seconds * 1000 : 0;
};

const isLate = (ts: number): boolean => ts > 0 && Date.now() - ts > LATE_AFTER_MS;

const chatKey = (wbotId: number, msg: any): string => `${wbotId}:${msg?.key?.remoteJid || ""}`;

/** Chamar para cada mensagem recebida do Baileys, antes de processá-la. */
export const noteLateMessage = (wbotId: number, msg: any): void => {
  const ts = timestampMs(msg);
  if (!isLate(ts)) return;
  /** Reação e mensagem de sistema não podem tomar o lugar da pergunta do cliente. */
  if (!msg.message || msg.message.reactionMessage || msg.message.protocolMessage) return;
  const key = chatKey(wbotId, msg);
  const current = latestLate.get(key);
  const newer = !current || ts >= current.timestampMs;
  latestLate.set(key, {
    id: newer ? String(msg.key?.id) : current!.id,
    fromMe: newer ? !!msg.key?.fromMe : current!.fromMe,
    timestampMs: newer ? ts : current!.timestampMs,
    seenAt: Date.now()
  });
};

/** true = o agente não deve responder esta mensagem. Espera a rajada terminar. */
export const shouldSkipLateAgentReply = async (wbotId: number, msg: any): Promise<boolean> => {
  if (!isLate(timestampMs(msg))) return false;
  const key = chatKey(wbotId, msg);
  let latest = latestLate.get(key);
  while (latest && Date.now() - latest.seenAt < LATE_QUIET_MS) {
    await new Promise(resolve => setTimeout(resolve, latest!.seenAt + LATE_QUIET_MS - Date.now()));
    latest = latestLate.get(key);
  }
  /** Registro mais antigo que esta mensagem é de uma rajada anterior: não vale para ela. */
  if (!latest || latest.timestampMs < timestampMs(msg)) return false;
  return latest.fromMe || latest.id !== String(msg?.key?.id);
};
