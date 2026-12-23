/**
 * Follow-up único de 4 horas (Auto Capas, pedido de 23/12/2026).
 *
 * Só funciona se a empresa tiver a configuração `followup_sem_resposta` ligada
 * (`{"enabled":true}`). Na primeira execução grava `activatedAt`, e conversas cuja última
 * mensagem do cliente é anterior a isso nunca recebem nada.
 */
import { Op } from "sequelize";
import Contact from "../../models/Contact";
import Message from "../../models/Message";
import Setting from "../../models/Setting";
import Ticket from "../../models/Ticket";
import Whatsapp from "../../models/Whatsapp";
import cacheLayer from "../../libs/cache";
import logger from "../../utils/logger";
import { isAgentPaused } from "../WbotServices/agentPause";
import { readAiHandoff, readOrderClosedAt } from "../WbotServices/aiHandoffState";
import { sendProactiveWhatsAppText } from "./proactiveSendWhatsApp";

export const FOLLOW_UP_SETTING_KEY = "followup_sem_resposta";
export const FOLLOW_UP_TEXT =
  "Oi! Vi que a gente não terminou de conversar 😊 Estamos à disposição, pode vir até a loja que a gente faz a instalação para você. 📍 Av. Dr. Luiz Teixeira Mendes, 7008, Umuarama";

const HOUR = 60 * 60 * 1000;
const WAIT_MS = 4 * HOUR;
/** Depois de uma parada longa do servidor, não desengaveta conversa de dias atrás. */
const MAX_AGE_MS = 48 * HOUR;
const MAX_PER_RUN = 5;

const DECLINED =
  /(?<![A-Za-zÀ-ÿ])(n[aã]o (quero|vou querer|tenho interesse|preciso|precisa|me (mand|cham)\w*)|sem interesse|desisti|deixa (pra|para) l[aá]|para de (me )?mandar|n[aã]o,? obrigad[oa])(?![A-Za-zÀ-ÿ])/i;

export const clientDeclined = (text: string): boolean => DECLINED.test(text || "");

/** 8h às 17h59 em São Paulo, menos domingo. O que vence fora disso sai na manhã seguinte útil. */
export function isFollowUpHour(now: Date): boolean {
  const parts = new Intl.DateTimeFormat("en-GB", {
    timeZone: "America/Sao_Paulo",
    weekday: "short",
    hour: "2-digit",
    hourCycle: "h23"
  }).formatToParts(now);
  const part = (type: string) => parts.find(p => p.type === type)?.value;
  const hour = Number(part("hour"));
  return part("weekday") !== "Sun" && hour >= 8 && hour < 18;
}

const claimKey = (companyId: number, contactId: number): string =>
  `followup:noreply:${companyId}:${contactId}`;

async function shouldSend(ticket: Ticket, activatedAt: Date, now: Date): Promise<boolean> {
  const { companyId, contactId } = ticket;
  const tickets = await Ticket.findAll({ where: { companyId, contactId }, attributes: ["id"] });
  const ticketId = { [Op.in]: tickets.map(t => t.id) };

  const last = await Message.findOne({
    where: { ticketId, isPrivate: false },
    order: [["createdAt", "DESC"]]
  });
  // \u200e marca o que saiu pelo CRM/agente. Resposta digitada no celular da loja não tem,
  // e aí a conversa está com uma pessoa.
  if (await isAgentPaused(companyId, contactId)) return false;
  if (!last || !last.fromMe || !String(last.body).startsWith("\u200e")) return false;
  const silence = now.getTime() - new Date(last.createdAt).getTime();
  if (silence < WAIT_MS || silence > MAX_AGE_MS) return false;

  const fromClient = await Message.findAll({
    where: { ticketId, fromMe: false, createdAt: { [Op.gte]: activatedAt } },
    order: [["createdAt", "DESC"]],
    limit: 30
  });
  if (!fromClient.length || fromClient.some(m => clientDeclined(m.body))) return false;

  for (const t of tickets) {
    if ((await readOrderClosedAt(t.id)) || (await readAiHandoff(t.id))) return false;
  }

  if (await cacheLayer.get(claimKey(companyId, contactId))) return false;
  const already = await Message.findOne({
    where: { ticketId, fromMe: true, body: { [Op.like]: `%${FOLLOW_UP_TEXT}%` } }
  });
  return !already;
}

async function activation(setting: Setting, now: Date): Promise<Date | null> {
  let value: { enabled?: boolean; activatedAt?: string };
  try {
    value = JSON.parse(setting.value);
  } catch {
    return null;
  }
  if (!value?.enabled) return null;
  if (!value.activatedAt) {
    value.activatedAt = now.toISOString();
    await setting.update({ value: JSON.stringify(value) });
  }
  return new Date(value.activatedAt);
}

export async function runNoReplyFollowUpJob(now = new Date()): Promise<number> {
  if (!isFollowUpHour(now)) return 0;
  let sent = 0;
  const settings = await Setting.findAll({ where: { key: FOLLOW_UP_SETTING_KEY } });

  for (const setting of settings) {
    const activatedAt = await activation(setting, now);
    if (!activatedAt) continue;

    const tickets = await Ticket.findAll({
      where: {
        companyId: setting.companyId,
        status: { [Op.in]: ["pending", "open"] },
        userId: { [Op.is]: null },
        isBot: true,
        isGroup: false,
        channel: "whatsapp",
        updatedAt: { [Op.gte]: activatedAt }
      },
      include: [
        { model: Contact, as: "contact", required: true },
        // Só conexões com agente (a do aviso/oficial não manda follow-up).
        { model: Whatsapp, as: "whatsapp", required: true, where: { promptId: { [Op.ne]: null } } }
      ],
      order: [["updatedAt", "ASC"]]
    });

    for (const ticket of tickets) {
      if (sent >= MAX_PER_RUN) return sent;
      try {
        if (ticket.contact.disableBot) continue;
        if (!(await shouldSend(ticket, activatedAt, now))) continue;

        const key = claimKey(ticket.companyId, ticket.contactId);
        await cacheLayer.set(key, now.toISOString());
        const ok = await sendProactiveWhatsAppText(
          ticket,
          ticket.contact,
          FOLLOW_UP_TEXT,
          "FOLLOW-UP-4H"
        );
        if (!ok) {
          await cacheLayer.del(key);
          continue;
        }
        sent++;
        // Espaça os envios para o número não parecer disparo em massa.
        await new Promise(r => setTimeout(r, Number(process.env.FOLLOW_UP_GAP_MS ?? 15000)));
      } catch (e) {
        logger.error(`[FOLLOW-UP-4H] erro ticket=${ticket.id}: ${e}`);
      }
    }
  }
  return sent;
}
