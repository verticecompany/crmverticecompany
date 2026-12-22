import CompaniesSettings from "../../models/CompaniesSettings";
import Contact from "../../models/Contact";
import Message from "../../models/Message";
import Whatsapp from "../../models/Whatsapp";
import CreateMessageService from "../MessageServices/CreateMessageService";
import FindOrCreateTicketService from "../TicketServices/FindOrCreateTicketService";
import { findContactForOficialNumber } from "./syncOficialContactProfilePic";
import { getIO } from "../../libs/socket";
import logger from "../../utils/logger";

const normalizeDigits = (raw: string): string =>
  String(raw || "").replace(/\D/g, "");

const extractEchoText = (message: any): string => {
  const type = String(message?.type || "text");
  if (type === "text") return String(message?.text?.body || "").trim();
  if (type === "image") return String(message?.image?.caption || "📷 Imagem enviada pelo celular").trim();
  if (type === "video") return String(message?.video?.caption || "🎥 Vídeo enviado pelo celular").trim();
  if (type === "audio") return "🎵 Áudio enviado pelo celular";
  if (type === "document") return String(message?.document?.caption || message?.document?.filename || "📂 Documento enviado pelo celular").trim();
  if (type === "sticker") return "🏷️ Figurinha enviada pelo celular";
  return `[${type}]`;
};

/**
 * Processa ecos de mensagens enviadas diretamente pelo WhatsApp Business App
 * no modo Coexistência (`smb_message_echoes`), sincronizando no histórico do ticket
 * e pausando automações/bot para evitar respostas simultâneas ao atendimento humano pelo celular.
 */
export const handleCoexistenceEcho = async (params: {
  whatsapp: Whatsapp;
  companyId: number;
  message: any;
}): Promise<void> => {
  const { whatsapp, companyId, message } = params;
  const wid = String(message?.id || "").trim();
  const recipientDigits = normalizeDigits(message?.to || message?.from || "");
  if (!recipientDigits) return;

  if (wid) {
    const existing = await Message.findOne({ where: { wid, companyId } });
    if (existing) return;
  }

  let contact = await findContactForOficialNumber(companyId, recipientDigits, true);
  if (!contact) {
    contact = await Contact.create({
      name: recipientDigits,
      number: recipientDigits,
      email: "",
      isGroup: false,
      companyId,
      whatsappId: whatsapp.id,
      channel: "whatsapp_oficial"
    } as any);
  }

  const settings =
    (await CompaniesSettings.findOne({ where: { companyId } })) ||
    ({} as CompaniesSettings);

  const ticket = await FindOrCreateTicketService(
    contact,
    whatsapp,
    0,
    companyId,
    null,
    null,
    null,
    "whatsapp_oficial",
    false,
    false,
    settings
  );

  const body = extractEchoText(message) || "Mensagem enviada pelo celular";
  const ts = Number(message?.timestamp);
  const createdAt =
    Number.isFinite(ts) && ts > 0
      ? new Date(ts * 1000).toISOString()
      : new Date().toISOString();

  await CreateMessageService({
    messageData: {
      wid: wid || `echo-${Date.now()}`,
      ticketId: ticket.id,
      contactId: contact.id,
      body,
      fromMe: true,
      read: true,
      ack: 2,
      mediaType: message?.type === "text" ? "conversation" : String(message?.type || "conversation"),
      channel: "whatsapp_oficial",
      remoteJid: `${recipientDigits}@s.whatsapp.net`,
      dataJson: JSON.stringify({
        coexistenceEcho: true,
        source: "whatsapp_business_app",
        raw: message
      }),
      createdAt
    } as any,
    companyId
  });

  const currentWebhook =
    ticket.dataWebhook && typeof ticket.dataWebhook === "object"
      ? ticket.dataWebhook
      : {};

  await ticket.update({
    lastMessage: body,
    fromMe: true,
    unreadMessages: 0,
    flowWebhook: false,
    isBot: false,
    useIntegration: false,
    dataWebhook: {
      ...currentWebhook,
      coexistencePhoneReplied: true,
      lastPhoneEchoAt: new Date().toISOString()
    }
  });

  try {
    const io = getIO();
    io.of(String(companyId)).emit(`company-${companyId}-ticket`, {
      action: "update",
      ticket
    });
  } catch {
    // socket opcional
  }

  logger.info(
    `[WABA Coexistence] Eco sincronizado ticket=${ticket.id} contact=${contact.id} wid=${wid || "-"}`
  );
};
