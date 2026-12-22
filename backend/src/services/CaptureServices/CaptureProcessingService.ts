import axios from "axios";
import { Op } from "sequelize";
import { getIO } from "../../libs/socket";
import logger from "../../utils/logger";
import Contact from "../../models/Contact";
import ContactCustomField from "../../models/ContactCustomField";
import ContactTag from "../../models/ContactTag";
import ContactWallet from "../../models/ContactWallet";
import Tag from "../../models/Tag";
import User from "../../models/User";
import UserQueue from "../../models/UserQueue";
import Whatsapp from "../../models/Whatsapp";
import Chat from "../../models/Chat";
import ChatUser from "../../models/ChatUser";
import ChatMessage from "../../models/ChatMessage";
import { FlowBuilderModel } from "../../models/FlowBuilder";
import CaptureForm from "../../models/CaptureForm";
import CaptureFormField from "../../models/CaptureFormField";
import CaptureSubmission from "../../models/CaptureSubmission";
import CreateLeadSaleService from "../LeadSalesServices/CreateService";
import FindOrCreateTicketService from "../TicketServices/FindOrCreateTicketService";
import GetDefaultWhatsApp from "../../helpers/GetDefaultWhatsApp";
import SendWhatsAppMessage from "../WbotServices/SendWhatsAppMessage";
import SendWhatsAppOficialMessage from "../WhatsAppOficial/SendWhatsAppOficialMessage";
import { ActionsWebhookService } from "../WebhookService/ActionsWebhookService";
import { SendMail } from "../../helpers/SendMail";
import { sendCapiEvent } from "./CapiService";
import {
  isLikelyGroupOrInvalidContact,
  normalizePhoneDigits
} from "../ContactServices/ContactDeduplicationService";

export interface CaptureLeadInput {
  companyId: number;
  sourceType: "form" | "lead_ads" | "utm" | "manual";
  formId?: number | null;
  metaLeadFormId?: number | null;
  metaLeadgenId?: string | null;
  name?: string | null;
  email?: string | null;
  phone?: string | null;
  companyName?: string | null;
  value?: number | null;
  rawPayload?: Record<string, any>;
  customFields?: Array<{ name: string; value: string }>;
  origin?: string | null;
  pipelineId?: number | null;
  stageKey?: string | null;
  tagNames?: string[] | null;
  distributionMode?: string | null;
  responsibleUserId?: number | null;
  queueId?: number | null;
  roundRobinUserIds?: number[] | null;
  roundRobinCursor?: number | null;
  advanceRoundRobinCursor?: (nextCursor: number) => Promise<void>;
  computedScore?: number;
  qualified?: boolean;
  disqualifyAction?: string | null;
  whatsappId?: number | null;
  flowId?: number | null;
  promptId?: number | null;
  welcomeMessage?: string | null;
  welcomeTemplateName?: string | null;
  notifyUserIds?: number[] | null;
  notifyChannels?: string[] | null;
  webhookUrl?: string | null;
  webhookMethod?: string | null;
  webhookHeaders?: Record<string, string> | null;
  fireCapiLead?: boolean;
  capiPixelId?: string | null;
  utmSource?: string | null;
  utmMedium?: string | null;
  utmCampaign?: string | null;
  utmContent?: string | null;
  utmTerm?: string | null;
  ipAddress?: string | null;
  userAgent?: string | null;
  eventSourceUrl?: string | null;
}

function interpolateText(tpl: string, vars: Record<string, any>): string {
  return String(tpl || "").replace(/\{\{\s*([a-zA-Z0-9_.]+)\s*\}\}|\{([a-zA-Z0-9_.]+)\}/g, (_m, a, b) => {
    const key = a || b;
    const val = vars[key];
    return val != null ? String(val) : "";
  });
}

async function resolveAssignedUser(input: CaptureLeadInput): Promise<number | null> {
  const mode = String(input.distributionMode || "fixed").toLowerCase();

  if (mode === "round_robin") {
    let pool = Array.isArray(input.roundRobinUserIds)
      ? input.roundRobinUserIds.map(Number).filter((n) => n > 0)
      : [];

    if (pool.length === 0 && input.queueId) {
      const uq = await UserQueue.findAll({
        where: { queueId: input.queueId },
        order: [["userId", "ASC"]]
      });
      pool = uq.map((r) => Number(r.userId)).filter((n) => n > 0);
    }

    if (pool.length > 0) {
      const cursor = Math.max(0, Number(input.roundRobinCursor || 0));
      const picked = pool[cursor % pool.length];
      if (input.advanceRoundRobinCursor) {
        await input.advanceRoundRobinCursor((cursor + 1) % pool.length);
      }
      return picked;
    }
  }

  if (mode === "queue" && input.queueId && !input.responsibleUserId) {
    const uq = await UserQueue.findOne({
      where: { queueId: input.queueId },
      order: [["userId", "ASC"]]
    });
    if (uq) return Number(uq.userId);
  }

  return input.responsibleUserId ? Number(input.responsibleUserId) : null;
}

async function findOrCreateDeduplicatedContact(params: {
  companyId: number;
  name: string;
  email: string;
  phone: string;
  customFields: Array<{ name: string; value: string }>;
  tagNames: string[];
  responsibleUserId: number | null;
  queueId: number | null;
  attribution: Record<string, any>;
}): Promise<{ contact: Contact; deduplicated: boolean }> {
  const normalizedDigits = normalizePhoneDigits(params.phone);
  const fullDigits = String(params.phone || "").replace(/\D/g, "");
  const cleanEmail = String(params.email || "").trim().toLowerCase();
  const cleanName = String(params.name || "").trim() || cleanEmail || fullDigits || "Lead Capturado";

  if (fullDigits && isLikelyGroupOrInvalidContact({ number: fullDigits, isGroup: false, email: cleanEmail })) {
    throw new Error("Número inválido para cadastro de contato individual.");
  }

  let existing: Contact | null = null;
  if (cleanEmail && cleanEmail.includes("@")) {
    existing = await Contact.findOne({
      where: {
        companyId: params.companyId,
        email: { [Op.iLike]: cleanEmail }
      }
    });
  }

  if (!existing && normalizedDigits.length >= 8) {
    existing = await Contact.findOne({
      where: {
        companyId: params.companyId,
        number: { [Op.like]: `%${normalizedDigits}` }
      }
    });
  }

  let deduplicated = false;
  let contact: Contact;

  if (existing) {
    deduplicated = true;
    const updates: Record<string, any> = {};
    if (!existing.name && cleanName) updates.name = cleanName;
    if (!existing.email && cleanEmail) updates.email = cleanEmail;
    if (!existing.number && fullDigits) updates.number = fullDigits;
    if (Object.keys(updates).length > 0) {
      await existing.update(updates);
    }
    contact = existing;
  } else {
    const numberToSave =
      fullDigits || `web_${Date.now()}_${Math.floor(Math.random() * 1000)}`;
    contact = await Contact.create({
      companyId: params.companyId,
      name: cleanName,
      number: numberToSave,
      email: cleanEmail,
      active: true,
      isGroup: false,
      channel: "whatsapp",
      ...(params.attribution ? { attribution: params.attribution } : {})
    } as any);
  }

  for (const cf of params.customFields) {
    if (!cf?.name) continue;
    const foundCf = await ContactCustomField.findOne({
      where: { contactId: contact.id, name: cf.name }
    });
    if (foundCf) {
      await foundCf.update({ value: String(cf.value ?? "") });
    } else {
      await ContactCustomField.create({
        contactId: contact.id,
        name: cf.name,
        value: String(cf.value ?? "")
      } as any);
    }
  }

  for (const tagName of params.tagNames) {
    const cleanTag = String(tagName || "").trim();
    if (!cleanTag) continue;
    const [tag] = await Tag.findOrCreate({
      where: { companyId: params.companyId, name: cleanTag },
      defaults: { companyId: params.companyId, name: cleanTag, color: "#6366F1", kanban: 0 } as any
    });
    await ContactTag.findOrCreate({
      where: { contactId: contact.id, tagId: tag.id },
      defaults: { contactId: contact.id, tagId: tag.id } as any
    });
  }

  if (params.responsibleUserId) {
    const existingWallet = await ContactWallet.findOne({
      where: { companyId: params.companyId, contactId: contact.id }
    });
    if (!existingWallet) {
      await ContactWallet.create({
        companyId: params.companyId,
        contactId: contact.id,
        walletId: params.responsibleUserId,
        ...(params.queueId ? { queueId: params.queueId } : {})
      } as any);
    }
  }

  return { contact, deduplicated };
}

async function dispatchWelcomeAndFlow(params: {
  companyId: number;
  contact: Contact;
  leadSaleId: number | null;
  whatsappId?: number | null;
  queueId?: number | null;
  userId?: number | null;
  flowId?: number | null;
  promptId?: number | null;
  welcomeMessage?: string | null;
  welcomeTemplateName?: string | null;
  vars: Record<string, any>;
}) {
  const digits = String(params.contact.number || "").replace(/\D/g, "");
  if (digits.length < 8) return;
  if (!params.welcomeMessage && !params.welcomeTemplateName && !params.flowId && !params.promptId) {
    return;
  }

  let whatsapp: Whatsapp | null = null;
  if (params.whatsappId) {
    whatsapp = await Whatsapp.findOne({
      where: { id: params.whatsappId, companyId: params.companyId }
    });
  }
  if (!whatsapp) {
    try {
      whatsapp = await GetDefaultWhatsApp(params.companyId);
    } catch {
      whatsapp = await Whatsapp.findOne({
        where: { companyId: params.companyId, status: "CONNECTED" }
      });
    }
  }
  if (!whatsapp) return;

  const ticket = await FindOrCreateTicketService(
    params.contact,
    whatsapp,
    0,
    params.companyId,
    params.queueId ?? null,
    params.userId ?? null
  );

  if (params.promptId) {
    await ticket.update({
      promptId: params.promptId,
      useIntegration: true
    } as any);
  }

  const renderedMsg = params.welcomeMessage
    ? interpolateText(params.welcomeMessage, params.vars)
    : "";

  const isOficial =
    whatsapp.channel === "whatsapp_oficial" || whatsapp.provider === "oficial";

  if (renderedMsg || (isOficial && params.welcomeTemplateName)) {
    try {
      if (isOficial) {
        if (params.welcomeTemplateName) {
          await SendWhatsAppOficialMessage({
            body: renderedMsg || params.welcomeTemplateName,
            ticket,
            type: "template",
            template: {
              name: params.welcomeTemplateName,
              language: { code: "pt_BR" }
            } as any
          });
        } else {
          await SendWhatsAppOficialMessage({
            body: renderedMsg,
            ticket,
            type: "text"
          });
        }
      } else {
        await SendWhatsAppMessage({
          body: renderedMsg,
          ticket
        });
      }
    } catch (err: any) {
      logger.warn("[Capture] Falha ao enviar boas-vindas WhatsApp", {
        companyId: params.companyId,
        contactId: params.contact.id,
        error: err?.message || String(err)
      });
    }
  }

  if (params.flowId) {
    try {
      const flow = await FlowBuilderModel.findOne({
        where: { id: params.flowId, company_id: params.companyId }
      });
      const flowContent: any =
        typeof flow?.flow === "string" ? JSON.parse(flow.flow) : flow?.flow;
      if (flowContent?.nodes?.length) {
        await ActionsWebhookService(
          whatsapp.id,
          flow!.id,
          params.companyId,
          flowContent.nodes,
          flowContent.connections || [],
          flowContent.nodes[0].id,
          { ...params.vars, leadSaleId: params.leadSaleId, contactId: params.contact.id },
          { inputs: [], keys: [] },
          `capture-${params.companyId}-${Date.now()}`,
          undefined,
          ticket.id,
          {
            number: params.contact.number,
            name: params.contact.name,
            email: params.contact.email || ""
          }
        );
      }
    } catch (err: any) {
      logger.warn("[Capture] Falha ao disparar FlowBuilder", {
        flowId: params.flowId,
        error: err?.message || String(err)
      });
    }
  }
}

async function dispatchInternalNotifications(params: {
  companyId: number;
  notifyUserIds: number[];
  notifyChannels: string[];
  summaryText: string;
  subject: string;
}) {
  const userIds = Array.isArray(params.notifyUserIds)
    ? params.notifyUserIds.map(Number).filter((n) => n > 0)
    : [];
  const channels = Array.isArray(params.notifyChannels) ? params.notifyChannels : [];
  if (userIds.length === 0 || channels.length === 0) return;

  const users = await User.findAll({
    where: { companyId: params.companyId, id: { [Op.in]: userIds } },
    attributes: ["id", "name", "email"]
  });

  if (channels.includes("email")) {
    for (const u of users) {
      if (!u.email) continue;
      try {
        await SendMail({
          to: u.email,
          subject: params.subject,
          text: params.summaryText
        });
      } catch (err: any) {
        logger.warn("[Capture] Erro ao notificar por e-mail", { email: u.email, error: err?.message });
      }
    }
  }

  if (channels.includes("internal_chat") && users.length > 0) {
    try {
      const ownerId = users[0].id;
      const chat = await Chat.create({
        ownerId,
        companyId: params.companyId,
        title: params.subject,
        isGroup: true
      } as any);
      for (const u of users) {
        await ChatUser.create({
          chatId: chat.id,
          userId: u.id,
          unreads: 1
        } as any);
      }
      await ChatMessage.create({
        chatId: chat.id,
        senderId: ownerId,
        message: params.summaryText
      } as any);
      try {
        getIO().of(String(params.companyId)).emit(`company-${params.companyId}-chat`, {
          action: "create",
          record: chat
        });
      } catch {
        /* socket optional in tests */
      }
    } catch (err: any) {
      logger.warn("[Capture] Erro ao notificar no chat interno", { error: err?.message });
    }
  }
}

async function dispatchOutboundWebhook(params: {
  url?: string | null;
  method?: string | null;
  headers?: Record<string, string> | null;
  payload: Record<string, any>;
}): Promise<{ status: string; response: Record<string, any> | null }> {
  const url = String(params.url || "").trim();
  if (!url) return { status: "none", response: null };

  try {
    const method = String(params.method || "POST").toUpperCase();
    const resp = await axios.request({
      url,
      method,
      headers: {
        "Content-Type": "application/json",
        ...(params.headers || {})
      },
      ...(method === "GET" ? { params: params.payload } : { data: params.payload }),
      timeout: 10000
    });
    return {
      status: String(resp.status),
      response: typeof resp.data === "object" ? resp.data : { body: String(resp.data || "") }
    };
  } catch (err: any) {
    return {
      status: String(err?.response?.status || "error"),
      response: { error: err?.message || "Webhook failure" }
    };
  }
}

export async function processCapturedLead(input: CaptureLeadInput): Promise<CaptureSubmission> {
  if (input.metaLeadgenId) {
    const alreadyImported = await CaptureSubmission.findOne({
      where: {
        companyId: input.companyId,
        metaLeadgenId: input.metaLeadgenId,
        status: { [Op.in]: ["created", "duplicate", "disqualified"] }
      }
    });
    if (alreadyImported) {
      return alreadyImported;
    }
  }

  const assignedUserId = await resolveAssignedUser(input);
  const tagNames = Array.isArray(input.tagNames) ? input.tagNames : [];
  const customFields = Array.isArray(input.customFields) ? input.customFields : [];
  const qualified = input.qualified !== false;
  const computedScore = Number(input.computedScore || 0);

  const attribution = {
    sourceType: input.sourceType,
    formId: input.formId ?? null,
    metaLeadFormId: input.metaLeadFormId ?? null,
    metaLeadgenId: input.metaLeadgenId ?? null,
    utm_source: input.utmSource || null,
    utm_medium: input.utmMedium || null,
    utm_campaign: input.utmCampaign || null,
    utm_content: input.utmContent || null,
    utm_term: input.utmTerm || null,
    score: computedScore,
    qualified
  };

  try {
    const { contact, deduplicated } = await findOrCreateDeduplicatedContact({
      companyId: input.companyId,
      name: String(input.name || "").trim(),
      email: String(input.email || "").trim(),
      phone: String(input.phone || "").trim(),
      customFields,
      tagNames,
      responsibleUserId: assignedUserId,
      queueId: input.queueId ?? null,
      attribution
    });

    let leadSale: any = null;
    let status = deduplicated ? "duplicate" : "created";

    if (!qualified && input.disqualifyAction === "contact_only") {
      status = "disqualified";
    } else if (qualified || input.disqualifyAction !== "reject") {
      leadSale = await CreateLeadSaleService({
        name: contact.name || "Novo Lead",
        phone: contact.number,
        email: contact.email,
        companyName: input.companyName || undefined,
        value: input.value != null ? Number(input.value) : 0,
        origin: input.origin || (input.sourceType === "lead_ads" ? "Meta Lead Ads" : "Formulário"),
        pipelineId: input.pipelineId ?? undefined,
        status: input.stageKey || "novo",
        tags: tagNames,
        contactId: contact.id,
        responsibleId: assignedUserId ?? undefined,
        attribution,
        companyId: input.companyId
      });
    }

    const vars = {
      nome: contact.name,
      name: contact.name,
      email: contact.email || "",
      telefone: contact.number || "",
      phone: contact.number || "",
      score: computedScore,
      origem: input.origin || ""
    };

    await dispatchWelcomeAndFlow({
      companyId: input.companyId,
      contact,
      leadSaleId: leadSale?.id ?? null,
      whatsappId: input.whatsappId,
      queueId: input.queueId,
      userId: assignedUserId,
      flowId: input.flowId,
      promptId: input.promptId,
      welcomeMessage: input.welcomeMessage,
      welcomeTemplateName: input.welcomeTemplateName,
      vars
    });

    if (input.notifyUserIds?.length && input.notifyChannels?.length) {
      await dispatchInternalNotifications({
        companyId: input.companyId,
        notifyUserIds: input.notifyUserIds,
        notifyChannels: input.notifyChannels,
        subject: `Novo lead captado: ${contact.name}`,
        summaryText: `Lead: ${contact.name}\nTelefone: ${contact.number}\nE-mail: ${contact.email || "—"}\nOrigem: ${input.origin || input.sourceType}\nPontuação: ${computedScore}`
      });
    }

    const whResult = await dispatchOutboundWebhook({
      url: input.webhookUrl,
      method: input.webhookMethod,
      headers: input.webhookHeaders,
      payload: {
        sourceType: input.sourceType,
        contactId: contact.id,
        leadSaleId: leadSale?.id ?? null,
        name: contact.name,
        email: contact.email,
        phone: contact.number,
        score: computedScore,
        qualified,
        deduplicated,
        utm: {
          source: input.utmSource,
          medium: input.utmMedium,
          campaign: input.utmCampaign,
          content: input.utmContent,
          term: input.utmTerm
        },
        data: input.rawPayload || {}
      }
    });

    if (input.fireCapiLead !== false) {
      const baseEventId = input.metaLeadgenId
        ? `leadgen_${input.metaLeadgenId}`
        : `cap_${input.sourceType}_${contact.id}_${leadSale?.id || "c"}`;
      await sendCapiEvent({
        companyId: input.companyId,
        pixelId: input.capiPixelId || undefined,
        eventName: "Lead",
        eventId: baseEventId,
        sourceType: input.sourceType,
        sourceId: input.formId || input.metaLeadFormId || null,
        contactId: contact.id,
        leadSaleId: leadSale?.id ?? null,
        userData: {
          email: contact.email,
          phone: contact.number,
          name: contact.name,
          clientIpAddress: input.ipAddress,
          clientUserAgent: input.userAgent
        },
        customData: {
          content_name: input.origin || input.sourceType,
          value: input.value != null ? Number(input.value) : 0,
          currency: "BRL",
          lead_score: computedScore
        },
        eventSourceUrl: input.eventSourceUrl || undefined
      });

      if (qualified && computedScore > 0) {
        await sendCapiEvent({
          companyId: input.companyId,
          pixelId: input.capiPixelId || undefined,
          eventName: "QualifiedLead",
          eventId: `${baseEventId}_qual`,
          sourceType: input.sourceType,
          sourceId: input.formId || input.metaLeadFormId || null,
          contactId: contact.id,
          leadSaleId: leadSale?.id ?? null,
          userData: {
            email: contact.email,
            phone: contact.number,
            name: contact.name,
            clientIpAddress: input.ipAddress,
            clientUserAgent: input.userAgent
          },
          customData: {
            lead_score: computedScore,
            value: input.value != null ? Number(input.value) : 0,
            currency: "BRL"
          },
          eventSourceUrl: input.eventSourceUrl || undefined
        });
      }
    }

    return CaptureSubmission.create({
      companyId: input.companyId,
      sourceType: input.sourceType,
      formId: input.formId ?? null,
      metaLeadFormId: input.metaLeadFormId ?? null,
      metaLeadgenId: input.metaLeadgenId ?? null,
      contactId: contact.id,
      leadSaleId: leadSale?.id ?? null,
      payload: input.rawPayload || {},
      computedScore,
      qualified,
      deduplicated,
      status,
      errorMessage: null,
      webhookStatus: whResult.status === "none" ? null : whResult.status,
      webhookResponse: whResult.response,
      utmSource: input.utmSource || null,
      utmMedium: input.utmMedium || null,
      utmCampaign: input.utmCampaign || null,
      utmContent: input.utmContent || null,
      utmTerm: input.utmTerm || null,
      ipAddress: input.ipAddress || null,
      userAgent: input.userAgent || null
    } as any);
  } catch (err: any) {
    return CaptureSubmission.create({
      companyId: input.companyId,
      sourceType: input.sourceType,
      formId: input.formId ?? null,
      metaLeadFormId: input.metaLeadFormId ?? null,
      metaLeadgenId: input.metaLeadgenId ?? null,
      payload: input.rawPayload || {},
      computedScore,
      qualified,
      deduplicated: false,
      status: "error",
      errorMessage: err?.message || "Erro ao processar lead captado.",
      utmSource: input.utmSource || null,
      utmMedium: input.utmMedium || null,
      utmCampaign: input.utmCampaign || null,
      utmContent: input.utmContent || null,
      utmTerm: input.utmTerm || null,
      ipAddress: input.ipAddress || null,
      userAgent: input.userAgent || null
    } as any);
  }
}

export async function processFormSubmission(params: {
  form: CaptureForm;
  fields: CaptureFormField[];
  body: Record<string, any>;
  ipAddress?: string | null;
  userAgent?: string | null;
  eventSourceUrl?: string | null;
}): Promise<CaptureSubmission> {
  const { form, fields, body } = params;
  let name = "";
  let email = "";
  let phone = "";
  let companyName = "";
  let value: number | null = null;
  let computedScore = 0;
  const customFields: Array<{ name: string; value: string }> = [];

  for (const field of fields) {
    const rawVal = body[field.fieldKey];
    const strVal = Array.isArray(rawVal) ? rawVal.join(", ") : String(rawVal ?? "").trim();

    if (field.required && !strVal) {
      throw new Error(`Campo obrigatório não preenchido: ${field.label}`);
    }
    if (field.validationRegex && strVal) {
      try {
        const re = new RegExp(field.validationRegex);
        if (!re.test(strVal)) {
          throw new Error(`Formato inválido para o campo: ${field.label}`);
        }
      } catch (e: any) {
        if (e?.message?.startsWith("Formato inválido")) throw e;
      }
    }

    if (Array.isArray(field.options) && rawVal != null) {
      const selectedValues = Array.isArray(rawVal) ? rawVal.map(String) : [String(rawVal)];
      for (const opt of field.options) {
        if (selectedValues.includes(String(opt.value)) || selectedValues.includes(String(opt.label))) {
          computedScore += Number(opt.score || 0);
        }
      }
    }

    switch (field.mapTarget) {
      case "contact.name":
        name = strVal;
        break;
      case "contact.email":
        email = strVal;
        break;
      case "contact.number":
        phone = strVal;
        break;
      case "lead.companyName":
        companyName = strVal;
        break;
      case "lead.value":
        value = Number(String(strVal).replace(/[^\d.,-]/g, "").replace(",", ".")) || 0;
        break;
      default:
        if (strVal) {
          customFields.push({ name: field.label || field.fieldKey, value: strVal });
        }
        break;
    }
  }

  const minScore = Number(form.minQualifyScore || 0);
  const qualified = minScore <= 0 || computedScore >= minScore;

  const submission = await processCapturedLead({
    companyId: form.companyId,
    sourceType: "form",
    formId: form.id,
    name: name || body.name || body.nome,
    email: email || body.email,
    phone: phone || body.phone || body.telefone || body.whatsapp,
    companyName,
    value,
    rawPayload: body,
    customFields,
    origin: form.origin || `Formulário: ${form.name}`,
    pipelineId: form.pipelineId,
    stageKey: form.stageKey || "novo",
    tagNames: form.tagNames || [],
    distributionMode: form.distributionMode,
    responsibleUserId: form.responsibleUserId,
    queueId: form.queueId,
    roundRobinUserIds: form.roundRobinUserIds,
    roundRobinCursor: form.roundRobinCursor,
    advanceRoundRobinCursor: async (nextCursor) => {
      await form.update({ roundRobinCursor: nextCursor });
    },
    computedScore,
    qualified,
    disqualifyAction: form.disqualifyAction,
    whatsappId: form.whatsappId,
    flowId: form.flowId,
    promptId: form.promptId,
    welcomeMessage: form.welcomeMessage,
    welcomeTemplateName: form.welcomeTemplateName,
    notifyUserIds: form.notifyUserIds,
    notifyChannels: form.notifyChannels,
    webhookUrl: form.webhookUrl,
    webhookMethod: form.webhookMethod,
    webhookHeaders: form.webhookHeaders,
    fireCapiLead: form.fireCapiLead,
    capiPixelId: form.capiPixelId,
    utmSource: body.utm_source || body.utmSource || null,
    utmMedium: body.utm_medium || body.utmMedium || null,
    utmCampaign: body.utm_campaign || body.utmCampaign || null,
    utmContent: body.utm_content || body.utmContent || null,
    utmTerm: body.utm_term || body.utmTerm || null,
    ipAddress: params.ipAddress || null,
    userAgent: params.userAgent || null,
    eventSourceUrl: params.eventSourceUrl || null
  });

  if (submission.status !== "error") {
    await form.increment("submissionsCount", { by: 1 });
  }

  return submission;
}
