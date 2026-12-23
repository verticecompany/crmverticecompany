import Contact from "../models/Contact";
import Message from "../models/Message";
import logger from "../utils/logger";

/**
 * Telefone que abre num link wa.me, com DDI. Devolve "" para texto, id de grupo ou "LID"
 * (código interno do WhatsApp, 14 dígitos ou mais, que às vezes fica salvo como número).
 */
export function toWaPhone(value: unknown): string {
  const raw = String(value ?? "");
  if (/@(lid|g\.us)/i.test(raw)) return "";
  const digits = raw.split("@")[0].split(":")[0].replace(/\D/g, "");
  if (digits.length === 10 || digits.length === 11) return `55${digits}`;
  return digits.length === 12 || digits.length === 13 ? digits : "";
}

/**
 * Ordem: cadastro do contato, o número que veio junto das mensagens dele e, por último,
 * o que o modelo ou o cliente informaram.
 */
export async function resolveWaPhone(
  ticket: { id: number; contactId?: number },
  contact?: Partial<Contact> | null,
  ...informed: unknown[]
): Promise<string> {
  try {
    let phone = toWaPhone(contact?.number) || toWaPhone(contact?.remoteJid);
    if (phone) return phone;

    const stored = ticket.contactId ? await Contact.findByPk(ticket.contactId) : null;
    phone = toWaPhone(stored?.number) || toWaPhone(stored?.remoteJid);
    if (phone) return phone;

    const inbound = await Message.findAll({
      where: { ticketId: ticket.id, fromMe: false },
      order: [["createdAt", "DESC"]],
      limit: 10
    });
    for (const message of inbound) {
      try {
        const key = JSON.parse(message.dataJson || "{}").key || {};
        for (const candidate of [key.senderPn, key.sender_pn, key.remoteJidAlt, key.remoteJid]) {
          if (String(candidate || "").includes("@s.whatsapp.net") && toWaPhone(candidate)) {
            return toWaPhone(candidate);
          }
        }
      } catch {
        /* dataJson ilegível: tenta a próxima */
      }
    }
  } catch (e) {
    logger.warn(`[WA-PHONE] falha ao buscar telefone ticket=${ticket.id}: ${e}`);
  }
  for (const value of informed) {
    if (toWaPhone(value)) return toWaPhone(value);
  }
  return "";
}
