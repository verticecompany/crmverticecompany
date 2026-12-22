import removeAccents from "remove-accents";
import axios from "axios";
import { Op } from "sequelize";
import OpenAI from "openai";
import { GoogleGenerativeAI } from "@google/generative-ai";
import Anthropic from "@anthropic-ai/sdk";

import Ticket from "../../models/Ticket";
import Contact from "../../models/Contact";
import ContactCustomField from "../../models/ContactCustomField";
import ContactTag from "../../models/ContactTag";
import Tag from "../../models/Tag";
import TicketTag from "../../models/TicketTag";
import Queue from "../../models/Queue";
import Prompt from "../../models/Prompt";
import LeadSale from "../../models/LeadSale";
import LeadPipeline from "../../models/LeadPipeline";
import LeadPipelineStage from "../../models/LeadPipelineStage";
import Whatsapp from "../../models/Whatsapp";
import Setting from "../../models/Setting";
import GeminiIntegration from "../../models/GeminiIntegration";
import GroqIntegration from "../../models/GroqIntegration";
import AnthropicIntegration from "../../models/AnthropicIntegration";

import CreateLeadSaleService from "../LeadSalesServices/CreateService";
import ShowTicketService from "../TicketServices/ShowTicketService";
import UpdateTicketService from "../TicketServices/UpdateTicketService";
import CreateLogTicketService from "../TicketServices/CreateLogTicketService";
import CreateMessageService, { MessageData } from "../MessageServices/CreateMessageService";
import SendWhatsAppMessage from "../WbotServices/SendWhatsAppMessage";
import SendWhatsAppOficialMessage from "../WhatsAppOficial/SendWhatsAppOficialMessage";
import { SendMessage } from "../../helpers/SendMessage";
import SetTicketMessagesAsRead from "../../helpers/SetTicketMessagesAsRead";
import formatBody from "../../helpers/Mustache";
import { randomString } from "../../utils/randomCode";
import logger from "../../utils/logger";
import { getIO } from "../../libs/socket";
import { IMetaMessageinteractive } from "../../libs/whatsAppOficial/IWhatsAppOficial.interfaces";

import {
  FlowVariableContext,
  getTicketFlowVariable,
  resolveFlowTemplate,
  setTicketFlowVariable,
  setTicketFlowVariablesBulk
} from "./flowVariableResolver";

export interface FlowHandlerResult {
  handled: boolean;
  stopFlow?: boolean;
  nextNodeId?: string;
  returnValue?: string;
}

const normalizeMatchText = (val: any): string =>
  removeAccents(String(val || "").trim().toLowerCase());

const resolvePipelineAndStage = async (
  companyId: number,
  data: any,
  varCtx: FlowVariableContext
): Promise<{ pipelineId: number | null; stageKey: string }> => {
  let pipelineId: number | null = null;
  let stageKey = "novo";

  const rawPipelineId = data?.pipeline_id ?? data?.pipelineId;
  const rawPipelineName = resolveFlowTemplate(
    String(data?.pipeline_name || data?.pipelineName || ""),
    varCtx,
    { emptyMissingMustache: true }
  ).trim();

  if (rawPipelineId && !Number.isNaN(Number(rawPipelineId))) {
    const p = await LeadPipeline.findOne({
      where: { id: Number(rawPipelineId), companyId }
    });
    if (p) pipelineId = p.id;
  } else if (rawPipelineName) {
    const pipelines = await LeadPipeline.findAll({ where: { companyId } });
    const match = pipelines.find(
      (p) => normalizeMatchText(p.name) === normalizeMatchText(rawPipelineName)
    );
    if (match) pipelineId = match.id;
  }

  if (!pipelineId) {
    const firstPipeline = await LeadPipeline.findOne({
      where: { companyId },
      order: [["id", "ASC"]]
    });
    if (firstPipeline) pipelineId = firstPipeline.id;
  }

  const rawStageId = data?.stage_id ?? data?.stageId;
  const rawStageName = resolveFlowTemplate(
    String(data?.stage_name || data?.stageName || data?.status || ""),
    varCtx,
    { emptyMissingMustache: true }
  ).trim();

  if (pipelineId) {
    const stages = await LeadPipelineStage.findAll({
      where: { companyId, pipelineId },
      order: [["order", "ASC"]]
    });
    if (rawStageId && !Number.isNaN(Number(rawStageId))) {
      const byId = stages.find((s) => s.id === Number(rawStageId));
      if (byId) stageKey = byId.key;
    } else if (rawStageName) {
      const norm = normalizeMatchText(rawStageName);
      const byKeyOrLabel = stages.find(
        (s) =>
          normalizeMatchText(s.key) === norm ||
          normalizeMatchText(s.label) === norm
      );
      if (byKeyOrLabel) stageKey = byKeyOrLabel.key;
      else stageKey = rawStageName;
    } else if (stages.length > 0) {
      stageKey = stages[0].key;
    }
  } else if (rawStageName) {
    stageKey = rawStageName;
  }

  return { pipelineId, stageKey };
};

export const handleCrmFlowNode = async ({
  nodeSelected,
  ticket,
  companyId,
  varCtx
}: {
  nodeSelected: any;
  ticket: Ticket;
  companyId: number;
  varCtx: FlowVariableContext;
}): Promise<FlowHandlerResult> => {
  const data = nodeSelected?.data || {};
  const action = String(data.crm_action || data.crmAction || "create_opportunity");
  const contact =
    ticket.contact ||
    (ticket.contactId
      ? await Contact.findOne({ where: { id: ticket.contactId, companyId } })
      : null);

  const { pipelineId, stageKey } = await resolvePipelineAndStage(
    companyId,
    data,
    varCtx
  );

  const resolvedTitle = resolveFlowTemplate(
    String(data.title || ""),
    varCtx,
    { emptyMissingMustache: true }
  ).trim();
  const resolvedDescription = resolveFlowTemplate(
    String(data.description || ""),
    varCtx,
    { emptyMissingMustache: true }
  ).trim();

  if (action === "create_opportunity") {
    let existing: LeadSale | null = null;
    if (data.skip_if_exists && contact?.id) {
      const where: any = { companyId, contactId: contact.id };
      if (pipelineId) where.pipelineId = pipelineId;
      existing = await LeadSale.findOne({
        where,
        order: [["id", "DESC"]]
      });
    }

    const lead =
      existing ||
      (await CreateLeadSaleService({
        name:
          resolvedTitle ||
          contact?.name ||
          `Lead — ${contact?.number || ticket.id}`,
        description: resolvedDescription || undefined,
        status: stageKey,
        origin: String(data.source || "chatbot"),
        phone: contact?.number,
        email: contact?.email || undefined,
        contactId: contact?.id,
        responsibleId:
          data.responsible_id || data.responsibleId || ticket.userId || undefined,
        pipelineId: pipelineId || undefined,
        companyId
      }));

    const saveVar = String(data.save_to_variable || "opp_id").trim();
    if (saveVar) {
      await setTicketFlowVariable(ticket, saveVar, String(lead.id), true);
    }

    logger.info(`[FLOW CRM] Oportunidade #${lead.id} (${existing ? "reutilizada" : "criada"}) para ticket ${ticket.id}`);
    return { handled: true };
  }

  const oppIdExpr = String(data.opportunity_id || data.opportunityId || "{{opp_id}}");
  const resolvedOppId = Number(
    resolveFlowTemplate(oppIdExpr, varCtx, { emptyMissingMustache: true }).trim()
  );

  let targetLead: LeadSale | null = null;
  if (!Number.isNaN(resolvedOppId) && resolvedOppId > 0) {
    targetLead = await LeadSale.findOne({
      where: { id: resolvedOppId, companyId }
    });
  }
  if (!targetLead && contact?.id) {
    targetLead = await LeadSale.findOne({
      where: { companyId, contactId: contact.id },
      order: [["id", "DESC"]]
    });
  }

  if (!targetLead) {
    logger.warn(`[FLOW CRM] Nenhuma oportunidade encontrada para ação ${action} no ticket ${ticket.id}`);
    return { handled: true };
  }

  const updates: Record<string, any> = {};
  if (action === "move_stage") {
    if (stageKey) updates.status = stageKey;
    if (pipelineId && (data.pipeline_id || data.pipelineId || data.pipeline_name)) {
      updates.pipelineId = pipelineId;
    }
  } else if (action === "update_opportunity") {
    if (resolvedTitle) updates.name = resolvedTitle;
    if (resolvedDescription) updates.description = resolvedDescription;
    if (data.stage_id || data.stageId || data.stage_name || data.stageName) {
      updates.status = stageKey;
    }
    if (pipelineId && (data.pipeline_id || data.pipelineId || data.pipeline_name)) {
      updates.pipelineId = pipelineId;
    }
    if (data.value !== undefined && data.value !== "" && !Number.isNaN(Number(data.value))) {
      updates.value = Number(data.value);
    }
    if (data.responsible_id || data.responsibleId) {
      updates.responsibleId = Number(data.responsible_id || data.responsibleId);
    }
  }

  if (Object.keys(updates).length > 0) {
    await targetLead.update(updates);
    try {
      const io = getIO();
      io.of(String(companyId)).emit(`company-${companyId}-leads-sales`, {
        action: "update",
        leadSale: targetLead
      });
    } catch {
      // socket opcional em testes
    }
  }

  return { handled: true };
};

export const handleUpdateContactFlowNode = async ({
  nodeSelected,
  ticket,
  companyId,
  varCtx
}: {
  nodeSelected: any;
  ticket: Ticket;
  companyId: number;
  varCtx: FlowVariableContext;
}): Promise<FlowHandlerResult> => {
  const data = nodeSelected?.data || {};
  if (!ticket.contactId) return { handled: true };

  const contact = await Contact.findOne({
    where: { id: ticket.contactId, companyId },
    include: [{ model: ContactCustomField, as: "extraInfo" }]
  });
  if (!contact) return { handled: true };

  const overwrite = data.overwrite !== false;
  const notesMode = String(data.notes_mode || "append");
  const mappingsRaw = data.mappings;

  const pairs: Array<{ field: string; value: string }> = [];
  if (Array.isArray(mappingsRaw)) {
    for (const m of mappingsRaw) {
      if (m?.field) {
        pairs.push({
          field: String(m.field),
          value: resolveFlowTemplate(String(m.value ?? ""), varCtx, {
            emptyMissingMustache: true
          }).trim()
        });
      }
    }
  } else if (mappingsRaw && typeof mappingsRaw === "object") {
    for (const [k, v] of Object.entries(mappingsRaw)) {
      pairs.push({
        field: String(k),
        value: resolveFlowTemplate(String(v ?? ""), varCtx, {
          emptyMissingMustache: true
        }).trim()
      });
    }
  }

  const contactUpdates: Record<string, any> = {};
  for (const { field, value } of pairs) {
    if (!value) continue;
    const key = field.trim();
    const lower = key.toLowerCase();

    if (lower === "name" || lower === "nome") {
      if (overwrite || !contact.name || contact.name === contact.number) {
        contactUpdates.name = value;
      }
      continue;
    }
    if (lower === "email" || lower === "e-mail") {
      if (overwrite || !contact.email) {
        contactUpdates.email = value;
      }
      continue;
    }

    const existingField = (contact.extraInfo || []).find(
      (f) => normalizeMatchText(f.name) === normalizeMatchText(key)
    );
    if (existingField) {
      if (
        (lower === "notes" || lower === "observacoes" || lower === "observações") &&
        notesMode === "append" &&
        existingField.value
      ) {
        await existingField.update({ value: `${existingField.value}\n${value}` });
      } else if (overwrite || !existingField.value) {
        await existingField.update({ value });
      }
    } else {
      await ContactCustomField.create({
        contactId: contact.id,
        name: key,
        value
      });
    }
  }

  if (Object.keys(contactUpdates).length > 0) {
    await contact.update(contactUpdates);
  }

  return { handled: true };
};

export const handleTagActionFlowNode = async ({
  nodeSelected,
  ticket,
  companyId
}: {
  nodeSelected: any;
  ticket: Ticket;
  companyId: number;
}): Promise<FlowHandlerResult> => {
  const data = nodeSelected?.data || {};
  const actionType = String(data.action_type || "add_tag");
  const tagName = String(data.tagName || data.tag?.name || "").trim();
  const rawTagId = data.tagId ?? data.tag?.id;

  let tag: Tag | null = null;
  if (rawTagId && !Number.isNaN(Number(rawTagId))) {
    tag = await Tag.findOne({ where: { id: Number(rawTagId), companyId } });
  }
  if (!tag && tagName) {
    const tags = await Tag.findAll({ where: { companyId } });
    tag =
      tags.find((t) => normalizeMatchText(t.name) === normalizeMatchText(tagName)) ||
      null;
    if (!tag && actionType === "add_tag") {
      tag = await Tag.create({
        name: tagName,
        color: "#3B82F6",
        kanban: 0,
        companyId
      } as any);
    }
  }

  if (!tag) return { handled: true };

  if (actionType === "remove_tag") {
    if (ticket.contactId) {
      await ContactTag.destroy({ where: { contactId: ticket.contactId, tagId: tag.id } });
    }
    await TicketTag.destroy({ where: { ticketId: ticket.id, tagId: tag.id } });
    return { handled: true };
  }

  if (ticket.contactId) {
    const existingContactTag = await ContactTag.findOne({
      where: { contactId: ticket.contactId, tagId: tag.id }
    });
    if (!existingContactTag) {
      await ContactTag.create({ contactId: ticket.contactId, tagId: tag.id });
    }
  }
  const existingTicketTag = await TicketTag.findOne({
    where: { ticketId: ticket.id, tagId: tag.id }
  });
  if (!existingTicketTag) {
    await TicketTag.create({ ticketId: ticket.id, tagId: tag.id });
  }

  return { handled: true };
};

export const handleTransferDepartmentFlowNode = async ({
  nodeSelected,
  ticket,
  whatsapp,
  companyId,
  varCtx
}: {
  nodeSelected: any;
  ticket: Ticket;
  whatsapp: Whatsapp;
  companyId: number;
  varCtx: FlowVariableContext;
}): Promise<FlowHandlerResult> => {
  const data = nodeSelected?.data || {};
  const rawQueueId = data.queue?.id ?? data.queueId ?? data.department_id;
  const rawName = resolveFlowTemplate(
    String(
      data.department_variable
        ? `{{${data.department_variable}}}`
        : data.departmentName || data.queue?.name || ""
    ),
    varCtx,
    { emptyMissingMustache: true }
  ).trim();

  let queue: Queue | null = null;
  if (rawQueueId && !Number.isNaN(Number(rawQueueId))) {
    queue = await Queue.findOne({ where: { id: Number(rawQueueId), companyId } });
  }
  if (!queue && rawName) {
    const queues = await Queue.findAll({ where: { companyId } });
    queue =
      queues.find((q) => normalizeMatchText(q.name) === normalizeMatchText(rawName)) ||
      null;
  }

  const addToQueue = data.add_to_queue !== false;
  const transferMessage = resolveFlowTemplate(
    String(data.transfer_message || ""),
    varCtx,
    { emptyMissingMustache: true }
  ).trim();

  if (transferMessage) {
    const ticketDetails = await ShowTicketService(ticket.id, companyId);
    if (whatsapp?.channel === "whatsapp") {
      await SendWhatsAppMessage({ body: transferMessage, ticket: ticketDetails, quotedMsg: null });
    } else if (whatsapp?.channel === "whatsapp_oficial") {
      await SendWhatsAppOficialMessage({
        body: transferMessage,
        ticket: ticketDetails,
        quotedMsg: null,
        type: "text",
        media: null,
        vCard: null
      });
    }
    await CreateMessageService({
      messageData: {
        wid: randomString(50),
        ticketId: ticket.id,
        body: transferMessage,
        fromMe: true,
        read: true
      } as MessageData,
      companyId
    });
  }

  if (queue) {
    await UpdateTicketService({
      ticketData: {
        status: "pending",
        queueId: queue.id,
        userId: addToQueue ? null : ticket.userId,
        flowWebhook: false,
        lastFlowId: null,
        hashFlowId: null,
        flowStopped: null
      } as any,
      ticketId: ticket.id,
      companyId
    });
    await CreateLogTicketService({
      ticketId: ticket.id,
      type: "queue",
      queueId: queue.id
    });
  } else {
    await ticket.update({
      status: "pending",
      userId: addToQueue ? null : ticket.userId,
      flowWebhook: false,
      lastFlowId: null
    });
  }

  return { handled: true };
};

export const handleAiAgentHandoffFlowNode = async ({
  nodeSelected,
  ticket,
  companyId,
  varCtx
}: {
  nodeSelected: any;
  ticket: Ticket;
  companyId: number;
  varCtx: FlowVariableContext;
}): Promise<FlowHandlerResult> => {
  const data = nodeSelected?.data || {};
  const rawPromptId = data.promptId ?? data.ai_agent_id;
  const rawAgentName = String(data.agent_name || data.agentName || "").trim();

  let prompt: Prompt | null = null;
  if (rawPromptId && !Number.isNaN(Number(rawPromptId))) {
    prompt = await Prompt.findOne({ where: { id: Number(rawPromptId), companyId } });
  }
  if (!prompt && rawAgentName) {
    const prompts = await Prompt.findAll({ where: { companyId } });
    prompt =
      prompts.find((p) => normalizeMatchText(p.name) === normalizeMatchText(rawAgentName)) ||
      null;
  }
  if (!prompt) {
    prompt = await Prompt.findOne({ where: { companyId }, order: [["id", "ASC"]] });
  }

  if (!prompt) {
    logger.warn(`[FLOW AI HANDOFF] Nenhum Agente IA (Prompt) encontrado para empresa ${companyId}`);
    return { handled: true };
  }

  if (data.ensureOpportunityOnHandoff && ticket.contactId) {
    const existingLead = await LeadSale.findOne({
      where: { companyId, contactId: ticket.contactId }
    });
    if (!existingLead) {
      const contact = await Contact.findByPk(ticket.contactId);
      await CreateLeadSaleService({
        name: contact?.name || `Lead — ${contact?.number || ticket.id}`,
        phone: contact?.number,
        email: contact?.email || undefined,
        contactId: ticket.contactId,
        origin: "ai_handoff",
        companyId
      });
    }
  }

  const currentWebhook =
    ticket.dataWebhook && typeof ticket.dataWebhook === "object"
      ? ticket.dataWebhook
      : {};

  await UpdateTicketService({
    ticketData: {
      promptId: prompt.id,
      queueId: prompt.queueId || ticket.queueId,
      useIntegration: true,
      isBot: true,
      status: "pending",
      flowWebhook: false,
      lastFlowId: null,
      hashFlowId: null,
      flowStopped: null,
      dataWebhook: {
        ...currentWebhook,
        type: "prompt_handoff",
        handoffPromptId: prompt.id,
        includeConversationHistory: data.include_conversation_history !== false,
        outputVariable: data.output_variable || "ai_response"
      }
    } as any,
    ticketId: ticket.id,
    companyId
  });

  logger.info(`[FLOW AI HANDOFF] Ticket ${ticket.id} transferido para Agente IA #${prompt.id} (${prompt.name})`);
  return { handled: true, stopFlow: true, returnValue: "ai_handoff" };
};

const runLightAiClassify = async (
  companyId: number,
  input: string,
  intents: Array<{ id?: string; label?: string; name?: string; description?: string }>
): Promise<string | null> => {
  const optionsText = intents
    .map(
      (i, idx) =>
        `${idx + 1}. id="${i.id || i.label || idx}" | label="${i.label || i.name || i.id}"${
          i.description ? ` — ${i.description}` : ""
        }`
    )
    .join("\n");

  const systemPrompt =
    "Você é um classificador de intenções. Analise a mensagem do usuário e responda APENAS com o `id` exato de uma das intenções listadas, ou `fallback` se nenhuma se aplicar.";
  const userPrompt = `Mensagem:\n"${input}"\n\nIntenções:\n${optionsText}\n\nResponda apenas o id exato:`;

  // 1) Groq / Gemini / OpenAI / Anthropic configurados na empresa
  const groq = await GroqIntegration.findOne({ where: { companyId } }).catch(() => null);
  if (groq && (groq as any).apiKey && (groq as any).enabled !== false) {
    const client = new OpenAI({
      apiKey: (groq as any).apiKey,
      baseURL: "https://api.groq.com/openai/v1"
    });
    const res = await client.chat.completions.create({
      model: (groq as any).model || "llama-3.1-8b-instant",
      temperature: 0,
      max_tokens: 40,
      messages: [
        { role: "system", content: systemPrompt },
        { role: "user", content: userPrompt }
      ]
    });
    return res.choices?.[0]?.message?.content?.trim() || null;
  }

  const gemini = await GeminiIntegration.findOne({ where: { companyId } }).catch(() => null);
  if (gemini && (gemini as any).apiKey) {
    const genAI = new GoogleGenerativeAI((gemini as any).apiKey);
    const model = genAI.getGenerativeModel({
      model: (gemini as any).model || "gemini-2.0-flash"
    });
    const res = await model.generateContent(`${systemPrompt}\n\n${userPrompt}`);
    return res.response.text().trim() || null;
  }

  const promptWithKey = await Prompt.findOne({
    where: { companyId, apiKey: { [Op.ne]: "" } } as any,
    order: [["id", "ASC"]]
  }).catch(() => null);

  const openAiSetting = !promptWithKey
    ? await Setting.findOne({ where: { companyId, key: "openAiKey" } }).catch(() => null)
    : null;

  const openAiKey = promptWithKey?.apiKey || openAiSetting?.value;
  if (openAiKey && openAiKey.startsWith("sk-")) {
    const client = new OpenAI({ apiKey: openAiKey });
    const res = await client.chat.completions.create({
      model: "gpt-4o-mini",
      temperature: 0,
      max_tokens: 40,
      messages: [
        { role: "system", content: systemPrompt },
        { role: "user", content: userPrompt }
      ]
    });
    return res.choices?.[0]?.message?.content?.trim() || null;
  }

  const anthropic = await AnthropicIntegration.findOne({ where: { companyId } }).catch(
    () => null
  );
  if (anthropic && (anthropic as any).apiKey) {
    const client = new Anthropic({ apiKey: (anthropic as any).apiKey });
    const res = await client.messages.create({
      model: (anthropic as any).model || "claude-3-5-haiku-latest",
      max_tokens: 40,
      system: systemPrompt,
      messages: [{ role: "user", content: userPrompt }]
    });
    const block: any = res.content?.[0];
    return block?.text?.trim() || null;
  }

  return null;
};

export const handleAiClassifyFlowNode = async ({
  nodeSelected,
  ticket,
  companyId,
  pressKey,
  varCtx,
  connects
}: {
  nodeSelected: any;
  ticket: Ticket;
  companyId: number;
  pressKey?: string;
  varCtx: FlowVariableContext;
  connects: any[];
}): Promise<FlowHandlerResult> => {
  const data = nodeSelected?.data || {};
  const intents: any[] = Array.isArray(data.intents) ? data.intents : [];
  const rawInput = data.input
    ? resolveFlowTemplate(String(data.input), varCtx, { emptyMissingMustache: true })
    : pressKey || String(getTicketFlowVariable("lastUserMessage", varCtx) || ticket.lastMessage || "");

  let matchedIntent: any = null;

  if (intents.length > 0 && rawInput.trim()) {
    try {
      const aiAnswer = await runLightAiClassify(companyId, rawInput, intents);
      if (aiAnswer) {
        const clean = aiAnswer.replace(/["'`]/g, "").trim().toLowerCase();
        matchedIntent = intents.find(
          (i) =>
            String(i.id || "").toLowerCase() === clean ||
            String(i.label || i.name || "").toLowerCase() === clean
        );
      }
    } catch (err: any) {
      logger.warn(`[FLOW AI CLASSIFY] Fallback por palavra-chave (${err?.message})`);
    }

    if (!matchedIntent) {
      const normInput = normalizeMatchText(rawInput);
      matchedIntent = intents.find((i) => {
        const label = normalizeMatchText(i.label || i.name || i.id);
        return label && (normInput.includes(label) || label.includes(normInput));
      });
    }
  }

  const saveVar = String(data.save_to_variable || "").trim();
  if (saveVar) {
    await setTicketFlowVariable(
      ticket,
      saveVar,
      matchedIntent ? String(matchedIntent.label || matchedIntent.name || matchedIntent.id) : "fallback",
      true
    );
  }

  const outgoing = connects.filter((c) => c.source === nodeSelected.id);
  let targetConn = null;
  if (matchedIntent) {
    const idStr = String(matchedIntent.id || "");
    const labelStr = String(matchedIntent.label || matchedIntent.name || "");
    targetConn = outgoing.find(
      (c) =>
        c.sourceHandle === `intent-${idStr}` ||
        c.sourceHandle === idStr ||
        c.sourceHandle === labelStr
    );
  }
  if (!targetConn) {
    targetConn =
      outgoing.find(
        (c) => c.sourceHandle === "fallback" || c.sourceHandle === "default"
      ) || outgoing[0];
  }

  return {
    handled: true,
    nextNodeId: targetConn?.target
  };
};

export const handleInteractiveChoiceFlowNode = async ({
  nodeSelected,
  ticket,
  whatsapp,
  companyId,
  idFlowDb,
  hashWebhookId,
  pressKey,
  varCtx,
  connects,
  numberClient
}: {
  nodeSelected: any;
  ticket: Ticket;
  whatsapp: Whatsapp;
  companyId: number;
  idFlowDb: number;
  hashWebhookId: string;
  pressKey?: string;
  varCtx: FlowVariableContext;
  connects: any[];
  numberClient: string;
}): Promise<FlowHandlerResult> => {
  const data = nodeSelected?.data || {};
  const isButtons = nodeSelected.type === "button_message";
  const items: Array<{ id: string; title: string; description?: string }> = isButtons
    ? (Array.isArray(data.buttons) ? data.buttons : []).map((b: any, idx: number) => ({
        id: String(b.id ?? `btn-${idx}`),
        title: String(b.label || b.title || `Opção ${idx + 1}`)
      }))
    : (Array.isArray(data.options) ? data.options : []).map((o: any, idx: number) => ({
        id: String(o.id ?? `item-${idx}`),
        title: String(o.title || o.label || `Opção ${idx + 1}`),
        description: o.description ? String(o.description) : undefined
      }));

  const outgoing = connects.filter((c) => c.source === nodeSelected.id);

  // Tratando resposta recebida
  if (pressKey && String(pressKey).trim()) {
    const cleanKey = String(pressKey)
      .replace(/^\*[^*]+\*:\s*/, "")
      .trim();
    const normKey = normalizeMatchText(cleanKey);

    let matchedIdx = items.findIndex(
      (item, idx) =>
        normalizeMatchText(item.id) === normKey ||
        normalizeMatchText(item.title) === normKey ||
        String(idx + 1) === cleanKey
    );

    if (matchedIdx === -1 && /^\d+$/.test(cleanKey)) {
      const idx = Number(cleanKey) - 1;
      if (idx >= 0 && idx < items.length) matchedIdx = idx;
    }

    if (matchedIdx >= 0) {
      const chosen = items[matchedIdx];
      await setTicketFlowVariablesBulk(ticket, {
        selectedItemTitle: chosen.title,
        selectedItemId: chosen.id,
        lastUserMessage: cleanKey
      });

      const handlePrefix = isButtons ? "btn-" : "item-";
      const conn =
        outgoing.find(
          (c) =>
            c.sourceHandle === `${handlePrefix}${matchedIdx}` ||
            c.sourceHandle === chosen.id ||
            c.sourceHandle === `a${matchedIdx + 1}`
        ) ||
        outgoing.find((c) => !c.sourceHandle || c.sourceHandle === "source-bottom");

      if (conn?.target) {
        return { handled: true, nextNodeId: conn.target };
      }
      return { handled: true, stopFlow: true, returnValue: "end_of_branch" };
    }

    // Opção não reconhecida: enviar fallback e continuar aguardando
    const fallbackText =
      "Por favor, escolha uma das opções abaixo respondendo com o número ou tocando no botão:\n\n" +
      items.map((it, idx) => `*${idx + 1}.* ${it.title}`).join("\n");
    const ticketDetails = await ShowTicketService(ticket.id, companyId);
    if (whatsapp?.channel === "whatsapp_oficial") {
      await SendWhatsAppOficialMessage({
        body: fallbackText,
        ticket: ticketDetails,
        quotedMsg: null,
        type: "text",
        media: null,
        vCard: null
      });
    } else if (whatsapp?.channel === "whatsapp") {
      await SendWhatsAppMessage({ body: fallbackText, ticket: ticketDetails, quotedMsg: null });
    } else {
      await SendMessage(whatsapp, { number: numberClient, body: fallbackText });
    }
    return { handled: true, stopFlow: true, returnValue: "fallback_sent" };
  }

  // Enviando mensagem pela primeira vez
  const header = resolveFlowTemplate(String(data.header || ""), varCtx, {
    emptyMissingMustache: true
  }).trim();
  const content = resolveFlowTemplate(String(data.content || ""), varCtx, {
    emptyMissingMustache: true
  }).trim();
  const buttonText = String(data.button_text || "Escolher").trim() || "Escolher";

  const bodyText = [header, content].filter(Boolean).join("\n\n") || "Escolha uma opção:";
  const ticketDetails = await ShowTicketService(ticket.id, companyId);

  if (whatsapp?.channel === "whatsapp_oficial" && items.length > 0) {
    if (isButtons && items.length <= 3) {
      const interactive: IMetaMessageinteractive = {
        type: "button",
        body: { text: bodyText.slice(0, 1024) },
        action: {
          buttons: items.map((it, idx) => ({
            type: "reply",
            reply: {
              id: `btn-${idx}`,
              title: it.title.slice(0, 20)
            }
          }))
        }
      };
      await SendWhatsAppOficialMessage({
        body: bodyText,
        bodyToSave: bodyText,
        ticket: ticketDetails,
        quotedMsg: null,
        type: "interactive",
        interative: interactive,
        media: null,
        vCard: null
      });
    } else {
      const interactive: IMetaMessageinteractive = {
        type: "list",
        header: header ? { type: "text", text: header.slice(0, 60) } : undefined,
        body: { text: (content || header || "Selecione uma opção").slice(0, 1024) },
        action: {
          button: buttonText.slice(0, 20),
          sections: [
            {
              title: "Opções",
              rows: items.slice(0, 10).map((it, idx) => ({
                id: `item-${idx}`,
                title: it.title.slice(0, 24),
                description: it.description ? it.description.slice(0, 72) : undefined
              }))
            }
          ]
        }
      };
      await SendWhatsAppOficialMessage({
        body: bodyText,
        bodyToSave: bodyText,
        ticket: ticketDetails,
        quotedMsg: null,
        type: "interactive",
        interative: interactive,
        media: null,
        vCard: null
      });
    }
  } else {
    const formatted =
      `${bodyText}\n\n` +
      items
        .map(
          (it, idx) =>
            `*${idx + 1}.* ${it.title}${it.description ? ` — _${it.description}_` : ""}`
        )
        .join("\n");

    if (whatsapp?.channel === "whatsapp") {
      await SendWhatsAppMessage({ body: formatted, ticket: ticketDetails, quotedMsg: null });
    } else if (whatsapp?.channel === "whatsapp_oficial") {
      await SendWhatsAppOficialMessage({
        body: formatted,
        ticket: ticketDetails,
        quotedMsg: null,
        type: "text",
        media: null,
        vCard: null
      });
    } else {
      await SendMessage(whatsapp, { number: numberClient, body: formatted });
    }
  }

  SetTicketMessagesAsRead(ticketDetails);
  await ticketDetails.update({ lastMessage: formatBody(bodyText, ticketDetails) });

  const currentWebhook =
    ticket.dataWebhook && typeof ticket.dataWebhook === "object"
      ? ticket.dataWebhook
      : {};
  await ticket.update({
    status: "pending",
    queueId: ticket.queueId || null,
    userId: null,
    flowWebhook: true,
    lastFlowId: nodeSelected.id,
    hashFlowId: hashWebhookId,
    flowStopped: String(idFlowDb),
    dataWebhook: {
      ...currentWebhook,
      flowId: idFlowDb
    }
  });

  return { handled: true, stopFlow: true, returnValue: "awaiting_interactive" };
};

export const handleQuestionFlowNode = async ({
  nodeSelected,
  ticket,
  whatsapp,
  companyId,
  idFlowDb,
  hashWebhookId,
  pressKey,
  varCtx,
  connects,
  numberClient
}: {
  nodeSelected: any;
  ticket: Ticket;
  whatsapp: Whatsapp;
  companyId: number;
  idFlowDb: number;
  hashWebhookId: string;
  pressKey?: string;
  varCtx: FlowVariableContext;
  connects: any[];
  numberClient: string;
}): Promise<FlowHandlerResult> => {
  const data = nodeSelected?.data || {};
  const varName = String(data.variable || data.variableName || "").trim();
  const questionText = resolveFlowTemplate(
    String(data.question || ""),
    varCtx,
    { emptyMissingMustache: true }
  ).trim();

  if (ticket?.dataWebhook?.waitingInput && pressKey !== undefined && String(pressKey).trim() !== "") {
    if (varName) {
      await setTicketFlowVariable(ticket, varName, String(pressKey).trim(), true);
    }
    const nextConn = connects.find((c) => c.source === nodeSelected.id);
    const currentWebhook =
      ticket.dataWebhook && typeof ticket.dataWebhook === "object"
        ? ticket.dataWebhook
        : {};
    await ticket.update({
      dataWebhook: {
        ...currentWebhook,
        waitingInput: false
      }
    });
    return {
      handled: true,
      nextNodeId: nextConn?.target || ticket.dataWebhook?.nextNodeId
    };
  }

  const ticketDetails = await ShowTicketService(ticket.id, companyId);
  if (questionText) {
    if (whatsapp?.channel === "whatsapp_oficial") {
      await SendWhatsAppOficialMessage({
        body: questionText,
        ticket: ticketDetails,
        quotedMsg: null,
        type: "text",
        media: null,
        vCard: null
      });
    } else if (whatsapp?.channel === "whatsapp") {
      await SendWhatsAppMessage({ body: questionText, ticket: ticketDetails, quotedMsg: null });
    } else {
      await SendMessage(whatsapp, { number: numberClient, body: questionText });
    }
    await ticketDetails.update({ lastMessage: formatBody(questionText, ticketDetails) });
  }

  const nextConn = connects.find((c) => c.source === nodeSelected.id);
  const currentWebhook =
    ticket.dataWebhook && typeof ticket.dataWebhook === "object"
      ? ticket.dataWebhook
      : {};

  await ticket.update({
    status: "pending",
    lastFlowId: nodeSelected.id,
    flowWebhook: true,
    hashFlowId: hashWebhookId,
    flowStopped: String(idFlowDb),
    dataWebhook: {
      ...currentWebhook,
      flowId: idFlowDb,
      waitingInput: true,
      inputVariableName: varName,
      nextNodeId: nextConn?.target
    }
  });

  return { handled: true, stopFlow: true, returnValue: "awaiting_question" };
};

export const handleSimpleConditionFlowNode = async ({
  nodeSelected,
  varCtx,
  connects,
  compareValuesFn
}: {
  nodeSelected: any;
  varCtx: FlowVariableContext;
  connects: any[];
  compareValuesFn: (v1: string, v2: string, op: string) => boolean;
}): Promise<FlowHandlerResult> => {
  const data = nodeSelected?.data || {};
  const rawVar = String(data.variable || "").trim();
  const actualVal = rawVar
    ? getTicketFlowVariable(rawVar, varCtx) ??
      resolveFlowTemplate(rawVar, varCtx, { emptyMissingMustache: true })
    : "";
  const expectedVal = resolveFlowTemplate(
    String(data.value ?? ""),
    varCtx,
    { emptyMissingMustache: true }
  );
  const operator = String(data.operator || "equals");

  const matched = compareValuesFn(String(actualVal ?? ""), expectedVal, operator);
  const handleName = matched ? "true" : "false";
  const outgoing = connects.filter((c) => c.source === nodeSelected.id);
  const conn = outgoing.find((c) => c.sourceHandle === handleName) || outgoing[0];

  return {
    handled: true,
    nextNodeId: conn?.target
  };
};

export const handleEndFlowNode = async ({
  ticket
}: {
  ticket: Ticket;
}): Promise<FlowHandlerResult> => {
  await ticket.update({
    flowWebhook: false,
    lastFlowId: null,
    hashFlowId: null,
    flowStopped: null
  });
  return { handled: true, stopFlow: true, returnValue: "flow_ended" };
};

export const handleSetVariableFlowNode = async ({
  nodeSelected,
  ticket,
  varCtx
}: {
  nodeSelected: any;
  ticket: Ticket;
  varCtx: FlowVariableContext;
}): Promise<FlowHandlerResult> => {
  const data = nodeSelected?.data || {};
  const varName = String(data.variableName || data.variable || data.key || "").trim();
  const rawValue = data.value ?? data.expression ?? "";
  const resolvedValue = resolveFlowTemplate(String(rawValue), varCtx);
  if (varName) {
    await setTicketFlowVariable(ticket, varName, resolvedValue, true);
  }
  return { handled: true };
};

export const handleVariableConditionFlowNode = async ({
  nodeSelected,
  varCtx,
  connects,
  compareValuesFn
}: {
  nodeSelected: any;
  varCtx: FlowVariableContext;
  connects: any[];
  compareValuesFn: (v1: string, v2: string, op: string) => boolean;
}): Promise<FlowHandlerResult> => {
  const data = nodeSelected?.data || {};
  const rawVar = String(data.variableName || data.variable || data.key || "").trim();
  const actualVal = rawVar
    ? getTicketFlowVariable(rawVar, varCtx) ??
      resolveFlowTemplate(rawVar, varCtx, { emptyMissingMustache: true })
    : "";
  const expectedVal = resolveFlowTemplate(
    String(data.value ?? data.expectedValue ?? ""),
    varCtx,
    { emptyMissingMustache: true }
  );
  const operator = String(data.operator || data.condition || "equals");
  const matched = compareValuesFn(String(actualVal ?? ""), expectedVal, operator);
  const handleWanted = matched ? "true" : "false";
  const outgoing = connects.filter((c) => c.source === nodeSelected.id);
  const conn =
    outgoing.find((c) => String(c.sourceHandle || "").toLowerCase() === handleWanted) ||
    outgoing[0];
  return {
    handled: true,
    nextNodeId: conn?.target
  };
};

export const handleWaitFlowNode = async ({
  nodeSelected
}: {
  nodeSelected: any;
}): Promise<FlowHandlerResult> => {
  const data = nodeSelected?.data || {};
  const seconds = Math.min(Math.max(Number(data.seconds || data.delay || 1), 0), 30);
  if (seconds > 0) {
    await new Promise((resolve) => setTimeout(resolve, seconds * 1000));
  }
  return { handled: true };
};

export const handleSwitchCaseFlowNode = async ({
  nodeSelected,
  varCtx,
  connects
}: {
  nodeSelected: any;
  varCtx: FlowVariableContext;
  connects: any[];
}): Promise<FlowHandlerResult> => {
  const data = nodeSelected?.data || {};
  const rawVar = String(data.variableName || data.variable || "last_input").trim();
  const actualVal = String(
    getTicketFlowVariable(rawVar, varCtx) ??
      resolveFlowTemplate(rawVar, varCtx, { emptyMissingMustache: true }) ??
      ""
  )
    .trim()
    .toLowerCase();
  const cases: any[] = Array.isArray(data.cases) ? data.cases : [];
  const outgoing = connects.filter((c) => c.source === nodeSelected.id);

  let matchedConn: any = null;
  for (const c of cases) {
    const val = String(c?.value ?? c?.label ?? "").trim().toLowerCase();
    if (val && actualVal === val) {
      matchedConn = outgoing.find(
        (e) =>
          String(e.sourceHandle || "") === String(c.id || c.handle || val) ||
          String(e.label || "").toLowerCase() === val
      );
      if (matchedConn) break;
    }
  }
  if (!matchedConn) {
    matchedConn =
      outgoing.find((e) => String(e.sourceHandle || "").toLowerCase() === "default") ||
      outgoing[0];
  }
  return { handled: true, nextNodeId: matchedConn?.target };
};

export const handleTransferHumanFlowNode = async ({
  nodeSelected,
  ticket,
  whatsapp,
  companyId,
  varCtx,
  numberClient
}: {
  nodeSelected: any;
  ticket: Ticket;
  whatsapp: Whatsapp;
  companyId: number;
  varCtx: FlowVariableContext;
  numberClient: string;
}): Promise<FlowHandlerResult> => {
  const data = nodeSelected?.data || {};
  const queueId = data.queueId || data.departmentId ? Number(data.queueId || data.departmentId) : ticket.queueId;
  const userId = data.userId ? Number(data.userId) : null;
  const messageText = data.message
    ? resolveFlowTemplate(String(data.message), varCtx)
    : "";

  if (messageText) {
    const ticketDetails = await ShowTicketService(ticket.id, companyId);
    if (whatsapp?.channel === "whatsapp_oficial") {
      await SendWhatsAppOficialMessage({
        body: messageText,
        ticket: ticketDetails,
        quotedMsg: null,
        type: "text",
        media: null,
        vCard: null
      });
    } else if (whatsapp?.channel === "whatsapp") {
      await SendWhatsAppMessage({ body: messageText, ticket: ticketDetails, quotedMsg: null });
    } else {
      await SendMessage(whatsapp, { number: numberClient, body: messageText });
    }
  }

  await UpdateTicketService({
    ticketData: {
      status: userId ? "open" : "pending",
      userId,
      queueId: queueId || null,
      isBot: false,
      useIntegration: false,
      flowWebhook: false,
      isTransfered: true
    } as any,
    ticketId: ticket.id,
    companyId
  });

  await CreateLogTicketService({
    ticketId: ticket.id,
    type: "transfered",
    queueId: queueId || undefined
  });

  return { handled: true, stopFlow: true, returnValue: "transferred_human" };
};

export const handleHttpRequestFlowNode = async ({
  nodeSelected,
  ticket,
  varCtx
}: {
  nodeSelected: any;
  ticket: Ticket;
  varCtx: FlowVariableContext;
}): Promise<FlowHandlerResult> => {
  const data = nodeSelected?.data || {};
  const rawUrl = resolveFlowTemplate(String(data.url || ""), varCtx);
  const method = String(data.method || "GET").toUpperCase();
  const responseVar = String(data.responseVariable || data.variableName || "http_response").trim();

  if (!rawUrl || !/^https?:\/\//i.test(rawUrl)) {
    return { handled: true };
  }

  let headers: Record<string, string> = {};
  try {
    if (typeof data.headers === "string" && data.headers.trim()) {
      headers = JSON.parse(resolveFlowTemplate(data.headers, varCtx));
    } else if (data.headers && typeof data.headers === "object") {
      headers = data.headers;
    }
  } catch {
    headers = {};
  }

  let bodyPayload: any = undefined;
  if (method !== "GET" && method !== "HEAD" && data.body) {
    const resolvedBody = resolveFlowTemplate(
      typeof data.body === "string" ? data.body : JSON.stringify(data.body),
      varCtx
    );
    try {
      bodyPayload = JSON.parse(resolvedBody);
    } catch {
      bodyPayload = resolvedBody;
    }
  }

  try {
    const resp = await axios({
      url: rawUrl,
      method: method as any,
      headers,
      data: bodyPayload,
      timeout: 10000
    });
    await setTicketFlowVariable(ticket, responseVar, resp.data, true);
    await setTicketFlowVariable(ticket, `${responseVar}_status`, resp.status, true);
  } catch (err: any) {
    logger.warn(`[FlowHttpRequest] Falha em ${rawUrl}: ${err?.message || err}`);
    await setTicketFlowVariable(ticket, `${responseVar}_error`, err?.message || "request_failed", true);
  }

  return { handled: true };
};

export const handleAiFlowNode = async ({
  nodeSelected,
  ticket,
  whatsapp,
  companyId,
  varCtx,
  pressKey,
  numberClient
}: {
  nodeSelected: any;
  ticket: Ticket;
  whatsapp: Whatsapp;
  companyId: number;
  varCtx: FlowVariableContext;
  pressKey?: string;
  numberClient: string;
}): Promise<FlowHandlerResult> => {
  const data = nodeSelected?.data || {};
  const promptText = resolveFlowTemplate(
    String(
      data.prompt ||
        data.systemPrompt ||
        "Responda ao cliente de forma clara e objetiva em português."
    ),
    varCtx
  );
  const inputText =
    resolveFlowTemplate(String(data.input || "{{last_input}}"), varCtx, {
      emptyMissingMustache: true
    }) || String(pressKey || ticket.lastMessage || "Olá");

  const outputVar = String(data.variableName || data.outputVariable || "").trim();
  const sendReply = data.sendMessage !== false && nodeSelected.type !== "ai_summarize";

  const { testPromptSandboxChat } = await import(
    "../PromptServices/PromptCapacityAndKeyService"
  );
  const aiRes: any = await testPromptSandboxChat({
    companyId,
    provider: data.provider ? String(data.provider) : undefined,
    model: data.model ? String(data.model) : undefined,
    systemPrompt: promptText,
    messages: [{ role: "user", content: inputText }]
  });

  const replyText = String(aiRes?.reply || aiRes?.text || "").trim();
  if (replyText && outputVar) {
    await setTicketFlowVariable(ticket, outputVar, replyText, true);
  }

  if (replyText && sendReply) {
    const ticketDetails = await ShowTicketService(ticket.id, companyId);
    if (whatsapp?.channel === "whatsapp_oficial") {
      await SendWhatsAppOficialMessage({
        body: replyText,
        ticket: ticketDetails,
        quotedMsg: null,
        type: "text",
        media: null,
        vCard: null
      });
    } else if (whatsapp?.channel === "whatsapp") {
      await SendWhatsAppMessage({ body: replyText, ticket: ticketDetails, quotedMsg: null });
    } else {
      await SendMessage(whatsapp, { number: numberClient, body: replyText });
    }
  }

  return { handled: true };
};

export const handleScheduleProFlowNode = async ({
  nodeSelected,
  ticket,
  whatsapp,
  companyId,
  varCtx,
  connects,
  numberClient
}: {
  nodeSelected: any;
  ticket: Ticket;
  whatsapp: Whatsapp;
  companyId: number;
  varCtx: FlowVariableContext;
  connects: any[];
  numberClient: string;
}): Promise<FlowHandlerResult> => {
  const data = nodeSelected?.data || {};
  const mode = String(data.mode || "create_appointment");
  const {
    getAvailableSlots,
    createAppointment
  } = await import("../Phase4Services/SchedulingProService");
  const { default: SchedulingCalendar } = await import("../../models/SchedulingCalendar");
  const { parseDateTimeFromText } = await import("../../helpers/parseDateTimeFromText");

  let calendarId = Number(data.calendarId || 0);
  if (!calendarId) {
    const firstCal = await SchedulingCalendar.findOne({
      where: { companyId, isActive: true },
      order: [["id", "ASC"]]
    });
    if (firstCal) calendarId = firstCal.id;
  }

  const outgoing = connects.filter((c) => c.source === nodeSelected.id);
  const pickNext = (handleId: string) =>
    (outgoing.find((c) => c.sourceHandle === handleId) || outgoing[0])?.target;

  if (!calendarId) {
    await setTicketFlowVariable(ticket, "agendamento_erro", "Nenhuma agenda ativa configurada.", true);
    return { handled: true, nextNodeId: pickNext("unavailable") };
  }

  const rawDateText = resolveFlowTemplate(
    String(data.dateExpr || data.dateVar || "{{data_agendamento}}"),
    varCtx,
    { emptyMissingMustache: true }
  ).trim();
  const textParsed = rawDateText ? parseDateTimeFromText(rawDateText) : null;
  const textParsedDate =
    textParsed && typeof textParsed === "object" && "date" in textParsed
      ? (textParsed as any).date
      : textParsed instanceof Date
        ? textParsed
        : null;
  const parsedDate: Date =
    (rawDateText && !Number.isNaN(new Date(rawDateText).getTime()) ? new Date(rawDateText) : null) ||
    textParsedDate ||
    new Date(Date.now() + 24 * 60 * 60 * 1000);
  const dateYmd = parsedDate.toISOString().slice(0, 10);

  if (mode === "check_availability") {
    const avail = await getAvailableSlots({
      companyId,
      calendarId,
      date: dateYmd,
      serviceId: data.serviceId ? Number(data.serviceId) : null,
      professionalId: data.professionalId ? Number(data.professionalId) : null
    });
    const labels = avail.slots.slice(0, 6).map((s) => s.label).join(", ");
    await setTicketFlowVariablesBulk(ticket, {
      agendamento_slots: labels || "Sem horários livres",
      agendamento_total_slots: avail.slots.length
    });
    return {
      handled: true,
      nextNodeId: pickNext(avail.slots.length > 0 ? "ok" : "unavailable")
    };
  }

  try {
    const ticketDetails = await ShowTicketService(ticket.id, companyId);
    const contact = ticketDetails.contact;
    const booked = await createAppointment({
      companyId,
      userId: ticket.userId || null,
      calendarId,
      professionalId: data.professionalId ? Number(data.professionalId) : null,
      serviceId: data.serviceId ? Number(data.serviceId) : null,
      contactId: contact?.id || ticket.contactId || null,
      ticketId: ticket.id,
      customerName: contact?.name || "Cliente",
      customerPhone: contact?.number || numberClient,
      customerEmail: contact?.email || null,
      startAt: parsedDate,
      source: "flow"
    });

    await setTicketFlowVariablesBulk(ticket, {
      agendamento_id: booked.primary.id,
      agendamento_link: booked.publicManageUrl,
      agendamento_data: parsedDate.toLocaleString("pt-BR")
    });

    if (data.sendConfirmation !== false) {
      const msg = resolveFlowTemplate(
        String(
          data.confirmationMessage ||
            "Agendamento confirmado para {{agendamento_data}}. Gerencie ou remarque pelo link: {{agendamento_link}}"
        ),
        { ...varCtx, ticket }
      );
      if (whatsapp?.channel === "whatsapp_oficial") {
        await SendWhatsAppOficialMessage({
          body: msg,
          ticket: ticketDetails,
          quotedMsg: null,
          type: "text",
          media: null,
          vCard: null
        });
      } else if (whatsapp?.channel === "whatsapp") {
        await SendWhatsAppMessage({ body: msg, ticket: ticketDetails, quotedMsg: null });
      } else {
        await SendMessage(whatsapp, { number: numberClient, body: msg });
      }
    }

    return { handled: true, nextNodeId: pickNext("ok") };
  } catch (err: any) {
    await setTicketFlowVariable(ticket, "agendamento_erro", err?.message || "Horário indisponível", true);
    return { handled: true, nextNodeId: pickNext("unavailable") };
  }
};
