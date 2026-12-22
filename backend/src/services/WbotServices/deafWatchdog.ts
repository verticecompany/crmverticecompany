import Whatsapp from "../../models/Whatsapp";
import logger from "../../utils/logger";
import { refreshWbotSession } from "../../libs/wbot";
import { notifyBaileysConnectionDown } from "./notifyBaileysConnectionDown";

/**
 * A conexão QR pode ficar "CONNECTED" e mesmo assim não receber nada.
 * A conexão oficial do mesmo número (coexistência) recebe as mesmas mensagens na hora:
 * se a oficial recebeu e a QR não viu nada em 90s, a QR é reconectada.
 */

export const DEAF_AFTER_MS = 90 * 1000;
export const DEAF_COOLDOWN_MS = 5 * 60 * 1000;
export const DEAF_MAX_PER_HOUR = 3;
const SEEN_TTL_MS = 30 * 60 * 1000;

interface Seen {
  sender: string;
  timestampMs: number;
  at: number;
}

const seen = new Map<number, Seen[]>();
const pending = new Set<string>();
const reconnects = new Map<number, number[]>();
const alerted = new Set<number>();

/** DDD + 8 últimos dígitos: ignora o 55 e o nono dígito. */
export const phoneKey = (value: unknown): string => {
  const digits = String(value || "").split("@")[0].split(":")[0].replace(/\D/g, "");
  if (!digits) return "";
  const local = digits.startsWith("55") && digits.length >= 12 ? digits.slice(2) : digits;
  return local.length >= 10 ? local.slice(0, 2) + local.slice(-8) : local;
};

/** Toda mensagem de cliente que chega pela QR, ao vivo ou atrasada. */
export const noteBaileysInbound = (whatsappId: number, msg: any): void => {
  const key = msg?.key;
  if (!key || key.fromMe || /@(g\.us|broadcast|newsletter)$/.test(String(key.remoteJid))) return;
  const jid = String(key.remoteJid || "");
  const pn = key.senderPn || key.sender_pn || (jid.endsWith("@lid") ? "" : jid);
  const raw = msg.messageTimestamp;
  const seconds = Number(typeof raw === "object" && raw ? raw.low ?? raw.toNumber?.() : raw);
  const now = Date.now();
  const list = (seen.get(whatsappId) || []).filter(s => now - s.at < SEEN_TTL_MS);
  list.push({ sender: phoneKey(pn), timestampMs: seconds * 1000 || now, at: now });
  seen.set(whatsappId, list);
};

const wasSeen = (whatsappId: number, sender: string, timestampMs: number): boolean =>
  (seen.get(whatsappId) || []).some(
    s =>
      (s.sender === sender && s.timestampMs >= timestampMs - 30 * 1000) ||
      Math.abs(s.timestampMs - timestampMs) <= 5 * 1000
  );

const reconnect = async (whatsapp: Whatsapp): Promise<void> => {
  const now = Date.now();
  const recent = (reconnects.get(whatsapp.id) || []).filter(t => now - t < 60 * 60 * 1000);
  if (recent.length && now - recent[recent.length - 1] < DEAF_COOLDOWN_MS) return;
  if (recent.length >= DEAF_MAX_PER_HOUR) {
    if (alerted.has(whatsapp.id)) return;
    alerted.add(whatsapp.id);
    await notifyBaileysConnectionDown(
      whatsapp,
      "conectada, mas sem receber mensagens",
      "Reconectar sozinho não resolveu. Desconecte e conecte novamente no CRM."
    );
    return;
  }
  alerted.delete(whatsapp.id);
  reconnects.set(whatsapp.id, [...recent, now]);
  logger.warn(`[WBOT-DEAF] conexão ${whatsapp.id} não recebeu o que a oficial recebeu, reconectando`);
  await refreshWbotSession(whatsapp.id);
};

/** Chamar quando a oficial recebe uma mensagem de cliente. */
export const noteOfficialInbound = async (params: {
  companyId: number;
  businessNumber: unknown;
  senderNumber: unknown;
  timestampMs: number;
}): Promise<void> => {
  const { companyId, timestampMs } = params;
  const business = phoneKey(params.businessNumber);
  const sender = phoneKey(params.senderNumber);
  /** Reenvios antigos do webhook não dizem nada sobre o estado atual. */
  if (!business || !sender || !(Date.now() - timestampMs < 2 * 60 * 1000)) return;

  const connections = await Whatsapp.findAll({
    where: { companyId, channel: "whatsapp", status: "CONNECTED" }
  });
  const qr = connections.find(c => phoneKey(c.number) === business);
  if (!qr || pending.has(`${qr.id}:${sender}`)) return;

  const id = `${qr.id}:${sender}`;
  pending.add(id);
  setTimeout(() => {
    pending.delete(id);
    if (wasSeen(qr.id, sender, timestampMs)) return;
    reconnect(qr).catch(e => logger.error(`[WBOT-DEAF] falha ao reconectar ${qr.id}: ${e}`));
  }, DEAF_AFTER_MS);
};
