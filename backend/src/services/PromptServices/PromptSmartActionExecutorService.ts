import { markAiHandoff, markOrderClosed } from "../WbotServices/aiHandoffState";
import { resolveWaPhone } from "../../helpers/resolveWaPhone";
import { isInventoryActionTool } from "./isInventoryActionTool";
import Ticket from "../../models/Ticket";
import Contact from "../../models/Contact";
import Prompt from "../../models/Prompt";
import PromptSmartAction from "../../models/PromptSmartAction";
import { smartActionWhereForRuntime } from "../../providers/anthropic/utils/smartActionScope";
import ConvertedLead from "../../models/ConvertedLead";
import Activity from "../../models/Activity";
import LeadSale from "../../models/LeadSale";
import CreateLeadSaleService from "../LeadSalesServices/CreateService";
import User from "../../models/User";
import Queue from "../../models/Queue";
import Whatsapp from "../../models/Whatsapp";
import Message from "../../models/Message";
import CreateConvertedLeadService from "../ConvertedLeadServices/CreateService";
import UpdateTicketService from "../TicketServices/UpdateTicketService";
import CreateLogTicketService from "../TicketServices/CreateLogTicketService";
import logger from "../../utils/logger";
import CreateScheduleService from "../ScheduleServices/CreateService";
import { getIO } from "../../libs/socket";
import { format } from "date-fns";
import {
  findInventoryProductsForAgent,
  findOneInventoryProductForAgent,
  formatProductCatalogMessage,
  formatProductCustomerLine,
  getAgentInventoryConfig,
  toInventoryPublicView
} from "../InventoryServices/inventoryAgentHelpers";
import {
  formatInventoryCatalogReply,
  formatInventoryProductReply,
  resolveEffectiveInventoryReplyConfig
} from "../../helpers/formatInventoryAgentReply";
import { normalizeTicketDataWebhook } from "../AgentProactiveServices/agentProactiveTicketState";
import { parseDateTimeFromText } from "../../helpers/parseDateTimeFromText";
import { findConflictingScheduleSlot } from "../../helpers/scheduleSlotConflict";
import {
  resolveTransferCustomerMessage,
  transferExecutionAuthorized
} from "../../helpers/assistantTransferIntent";
import { scheduleExecutionAuthorized } from "../../helpers/assistantScheduleIntent";
import {
  appendScheduleSlotMinutesMarker,
  resolveMeetingSlotMinutes
} from "../../helpers/meetingSlotDuration";
import {
  activityExecutionAuthorized,
  isSilentCustomerSmartActionSlug,
  leadExecutionAuthorized
} from "../../helpers/assistantCrmActionIntent";

export { isSilentCustomerSmartActionSlug };
import CreateOrUpdateContactService from "../ContactServices/CreateOrUpdateContactService";
import { normalizeAgentConversationalMemory } from "../../helpers/agentConversationalMemory";
import LeadPipeline from "../../models/LeadPipeline";
import LeadPipelineStage from "../../models/LeadPipelineStage";
import { getWbot } from "../../libs/wbot";
import SendWhatsAppOficialMessage from "../WhatsAppOficial/SendWhatsAppOficialMessage";
import {
  resolveGroupNoticeSummaryFields,
  SummaryFieldKey
} from "./resolveGroupNoticeFields";

interface ActionExecutionResult {
  success: boolean;
  message: string;
  data?: any;
}

export type PromptSmartActionToolMetadata = {
  id: number;
  slug: string;
  type: string;
  name: string;
  description: string;
  requiredFields: string[];
  variables: Record<string, unknown>;
  triggerHints: {
    agent: string[];
    user: string[];
  };
};

const TRANSFER_SLUG_ALIASES = [
  "transferirchamado",
  "transferirChamado",
  "transferiratendimento",
  "transferirAtendimento"
];

function isTransferAlias(slug: string): boolean {
  const s = String(slug || "").toLowerCase();
  return TRANSFER_SLUG_ALIASES.includes(s) || s.includes("transferir");
}

function sanitizeActionString(value: unknown, max = 180): string {
  return String(value || "")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, max);
}

function looksLikePhoneOnly(value: unknown): boolean {
  const s = sanitizeActionString(value, 80);
  if (!s) return false;
  const digits = s.replace(/\D/g, "");
  return digits.length >= 8 && digits.length >= s.replace(/\s+/g, "").length - 3;
}

function memoryActionVariables(ticket: Ticket, contact: Contact, promptId?: number | null): Record<string, unknown> {
  const dw = normalizeTicketDataWebhook((ticket as any).dataWebhook) as Record<string, any>;
  const agentState = (dw.agentState && typeof dw.agentState === "object" ? dw.agentState : {}) as Record<string, any>;
  const memory = normalizeAgentConversationalMemory(agentState.conversationalMemory, Number(promptId || 0));
  const facts = memory.knownFacts || {};
  return {
    ...(contact?.name ? { contactName: contact.name } : {}),
    ...(contact?.number ? { contactPhone: contact.number, phone: facts.phone || contact.number } : {}),
    ...(contact?.email ? { contactEmail: contact.email, email: facts.email || contact.email } : {}),
    ...(facts.name ? { name: facts.name } : {}),
    ...(facts.email ? { email: facts.email } : {}),
    ...(facts.phone ? { phone: facts.phone } : {}),
    ...(facts.city ? { city: facts.city, address: facts.city } : {}),
    ...(facts.company ? { company: facts.company } : {}),
    ...(facts.interest ? { interest: facts.interest, description: facts.interest } : {}),
    ...(facts.objective ? { objective: facts.objective } : {}),
    ...(facts.preferredTime ? { preferredTime: facts.preferredTime } : {}),
    ...(memory.lastAssistantQuestion ? { lastAssistantQuestion: memory.lastAssistantQuestion } : {}),
    ...(memory.lastUserAnswer ? { lastUserAnswer: memory.lastUserAnswer } : {})
  };
}

function configuredRequiredFields(action: PromptSmartAction): string[] {
  const vars = action.variables && typeof action.variables === "object" ? (action.variables as Record<string, any>) : {};
  const fromVars = Array.isArray(vars.requiredFields) ? vars.requiredFields : [];
  const fromSchema = Array.isArray((action as any).intentSlotSchema)
    ? ((action as any).intentSlotSchema as any[])
        .filter((slot) => slot && slot.required === true && slot.name)
        .map((slot) => String(slot.name))
    : [];
  return [...new Set([...fromVars, ...fromSchema].map((field) => sanitizeActionString(field, 60)).filter(Boolean))];
}

function hasActionValue(field: string, variables: Record<string, unknown>, contact: Contact): boolean {
  const aliases: Record<string, string[]> = {
    name: ["name", "contactName"],
    phone: ["phone", "contactPhone", "number", "whatsapp"],
    email: ["email", "contactEmail"],
    date: ["date", "preferredTime"],
    title: ["title", "activityTitle"],
    description: ["description", "note", "notes", "lastUserAnswer"],
    responsibleId: ["responsibleId", "userId"]
  };
  const keys = aliases[field] || [field];
  for (const key of keys) {
    const value = variables[key];
    if (value !== undefined && value !== null && sanitizeActionString(value).length > 0) {
      if (field === "name" && looksLikePhoneOnly(value)) continue;
      return true;
    }
  }
  if (field === "name" && sanitizeActionString(contact?.name).length > 0 && !looksLikePhoneOnly(contact?.name)) return true;
  if (field === "phone" && sanitizeActionString(contact?.number).length > 0) return true;
  if (field === "email" && sanitizeActionString(contact?.email).length > 0) return true;
  return false;
}

function missingRequiredFields(
  action: PromptSmartAction,
  variables: Record<string, unknown>,
  contact: Contact
): string[] {
  return configuredRequiredFields(action).filter((field) => !hasActionValue(field, variables, contact));
}

function normalizePatternList(value: unknown): string[] {
  if (!Array.isArray(value)) return [];
  return value
    .map((item) => sanitizeActionString(item, 160))
    .filter(Boolean)
    .slice(0, 40);
}

export async function listPromptSmartActionTools(
  prompt: Prompt,
  companyId: number
): Promise<PromptSmartActionToolMetadata[]> {
  const actions = await PromptSmartAction.findAll({
    where: smartActionWhereForRuntime(prompt, companyId) as any,
    order: [["id", "ASC"]]
  });

  /** Inventário desligado: o modelo nem fica sabendo que essas ferramentas existem. */
  const inventoryOff = getAgentInventoryConfig(prompt).enabled === false;
  return actions
    .filter((action) => action.enabled !== false)
    .filter((action) => !(inventoryOff && isInventoryActionTool(action)))
    .map((action) => {
      const variables =
        action.variables && typeof action.variables === "object"
          ? (action.variables as Record<string, unknown>)
          : {};
      return {
        id: action.id,
        slug: sanitizeActionString(action.slug || action.type || `action_${action.id}`, 120),
        type: sanitizeActionString(action.type, 80),
        name: sanitizeActionString(action.name, 160),
        description: sanitizeActionString(action.description || action.name || action.type, 500),
        requiredFields: configuredRequiredFields(action),
        variables,
        triggerHints: {
          agent: normalizePatternList((action as any).agentTriggerPatterns),
          user: normalizePatternList((action as any).userTriggerPatterns)
        }
      };
    });
}

export async function validatePromptSmartActionToolCall(params: {
  prompt: Prompt;
  ticket: Ticket;
  contact: Contact;
  actionSlug: string;
  variables?: Record<string, unknown>;
}): Promise<{ ok: true; action: PromptSmartAction; missingFields: string[] } | { ok: false; reason: string; missingFields?: string[] }> {
  const action = await resolveSmartActionRow(
    params.prompt,
    params.ticket.companyId,
    params.actionSlug
  );
  if (!action) {
    return { ok: false, reason: `Ação "${params.actionSlug}" não encontrada.` };
  }
  if (action.enabled === false) {
    return { ok: false, reason: `Ação "${params.actionSlug}" está desabilitada.` };
  }
  const baseVars = action.variables && typeof action.variables === "object" ? (action.variables as Record<string, any>) : {};
  const mergedVars: Record<string, unknown> = {
    ...memoryActionVariables(params.ticket, params.contact, params.prompt.id),
    ...baseVars,
    ...(params.variables && typeof params.variables === "object" ? params.variables : {})
  };
  const missing = missingRequiredFields(action, mergedVars, params.contact);
  if (missing.length) {
    return { ok: false, reason: `Campos obrigatórios ausentes: ${missing.join(", ")}.`, missingFields: missing };
  }
  return { ok: true, action, missingFields: [] };
}

async function buildConversationSummary(ticket: Ticket, maxTurns = 10): Promise<string> {
  try {
    const rows = await Message.findAll({
      where: { ticketId: ticket.id },
      order: [["createdAt", "DESC"]],
      limit: maxTurns
    });
    return rows
      .reverse()
      .map((m: any) => {
        const who = m.fromMe ? "Agente" : "Cliente";
        const body = sanitizeActionString(m.body || "", 240);
        return body ? `${who}: ${body}` : "";
      })
      .filter(Boolean)
      .join("\n");
  } catch (e) {
    logger.warn(`[SMART ACTION] não foi possível resumir conversa ticket=${ticket.id}`, e as any);
    return "";
  }
}

function firstNonEmpty(...values: unknown[]): string {
  for (const value of values) {
    const s = sanitizeActionString(value, 240);
    if (s) return s;
  }
  return "";
}

/** knownFacts (memória conversacional) já computado pelo orquestrador para este ticket. */
function extractKnownFactsFromTicket(ticket: Ticket): Record<string, unknown> | null {
  try {
    const dw = normalizeTicketDataWebhook((ticket as any).dataWebhook) as Record<string, any>;
    const agentState = dw?.agentState && typeof dw.agentState === "object" ? dw.agentState : null;
    const knownFacts = agentState?.conversationalMemory?.knownFacts;
    return knownFacts && typeof knownFacts === "object" ? (knownFacts as Record<string, unknown>) : null;
  } catch {
    return null;
  }
}

async function resolveSmartActionRow(
  prompt: Prompt,
  companyId: number,
  logicalSlug: string,
  opts?: { smartActionId?: number; scriptSlug?: string }
): Promise<PromptSmartAction | null> {
  const scopeWhere = smartActionWhereForRuntime(prompt, companyId) as any;
  if (opts?.smartActionId != null && Number.isFinite(Number(opts.smartActionId))) {
    const byId = await PromptSmartAction.findOne({
      where: { id: Number(opts.smartActionId), ...scopeWhere }
    });
    if (byId) return byId;
  }
  const trySlug = String(logicalSlug || "").trim();
  if (trySlug) {
    const direct = await PromptSmartAction.findOne({
      where: { ...scopeWhere, slug: trySlug }
    });
    if (direct) return direct;
    const tsl = trySlug.toLowerCase();
    if (tsl === "agendar" || tsl === "marcarhorario" || tsl === "marcar_horario") {
      const byCanonical = await PromptSmartAction.findOne({
        where: { ...scopeWhere, slug: "agendamento" }
      });
      if (byCanonical) return byCanonical;
      const allAg = await PromptSmartAction.findAll({ where: scopeWhere });
      const byTypeAg = allAg.find((a) => String(a.type || "").toLowerCase() === "agendamento");
      if (byTypeAg) return byTypeAg;
    }
  }
  const script = String(opts?.scriptSlug || "").trim();
  if (script && script !== trySlug) {
    const byScript = await PromptSmartAction.findOne({
      where: { ...scopeWhere, slug: script }
    });
    if (byScript) return byScript;
  }
  if (isTransferAlias(trySlug) || isTransferAlias(script)) {
    const all = await PromptSmartAction.findAll({ where: scopeWhere });
    if (script) {
      const exact = all.find((a) => String(a.slug || "").toLowerCase() === script.toLowerCase());
      if (exact) return exact;
    }
    const byT = all.find((a) => String(a.type || "").toLowerCase() === "transferir");
    if (byT) return byT;
    const bySlug = all.find((a) => isTransferAlias(String(a.slug || "")));
    if (bySlug) return bySlug;
  }
  return null;
}

function inferHandlerBranch(action: PromptSmartAction, logicalSlug: string): string {
  const t = String(action.type || "").toLowerCase();
  const s = String(action.slug || "").toLowerCase().replace(/[_-]/g, "");
  const log = String(logicalSlug || "").toLowerCase().replace(/[_-]/g, "");
  if (log === "agendar" || log === "marcarhorario" || log === "marcar_horario") {
    return "agendamento";
  }
  const byType: Record<string, string> = {
    transferir: "transferirChamado",
    criar_lead: "criarLead",
    criar_contato: "criarContato",
    preco: "passarPreco",
    inventario: "passarPreco",
    consultar_produtos: "consultarProdutos",
    consultar_estoque: "consultarEstoque",
    enviar_link_produto: "enviarLinkProduto",
    registrar_intencao_compra: "registrarIntencaoCompra",
    enviar_link: "enviarLink",
    consultar_agenda: "consultarAgenda",
    ticket: "criarAtividade",
    criar_atividade: "criarAtividade",
    agendamento: "agendamento",
    avisar_grupo_whatsapp: "avisarGrupoWhatsapp",
    avisar_grupo: "avisarGrupoWhatsapp",
    notificar_grupo_whatsapp: "avisarGrupoWhatsapp"
  };
  if (byType[t]) return byType[t];
  if (/transfer/.test(s) || isTransferAlias(s)) return "transferirChamado";
  if (/avisargrupo|avisogrupo|notificargrupo|grupowhatsapp|grupodewhatsapp/.test(s) || /avisargrupo|notificargrupo/.test(log)) {
    return "avisarGrupoWhatsapp";
  }
  if (
    log === "consultarprodutos" ||
    s === "consultarprodutos" ||
    log === "consultarproduto"
  ) {
    return "consultarProdutos";
  }
  if (
    log === "passarpreco" ||
    s === "passarpreco" ||
    log === "preco" ||
    s === "preco"
  ) {
    return "passarPreco";
  }
  if (log === "consultarestoque" || s === "consultarestoque") {
    return "consultarEstoque";
  }
  if (log === "enviarlinkproduto" || s === "enviarlinkproduto") {
    return "enviarLinkProduto";
  }
  if (
    log === "registrarintencaocompra" ||
    s === "registrarintencaocompra" ||
    log === "intencaocompra"
  ) {
    return "registrarIntencaoCompra";
  }
  return String(logicalSlug || "").trim() || String(action.slug || "");
}

export async function executeSmartAction(
  actionSlug: string,
  prompt: Prompt,
  ticket: Ticket,
  contact: Contact,
  variables?: Record<string, unknown>,
  opts?: { smartActionId?: number; scriptSlug?: string; attendanceFlowStep?: number }
): Promise<ActionExecutionResult> {
  try {
    const action = await resolveSmartActionRow(prompt, ticket.companyId, actionSlug, opts);

    if (!action) {
      return {
        success: false,
        message: `Ação "${actionSlug}" não encontrada para este agente`
      };
    }

    const baseVars = (action.variables && typeof action.variables === "object" ? action.variables : {}) as Record<
      string,
      unknown
    >;
    const colResponse =
      action.responseMessage != null ? String(action.responseMessage).trim() : "";
    const mergedVars: Record<string, unknown> = {
      ...memoryActionVariables(ticket, contact, prompt.id),
      ...baseVars,
      ...(variables && typeof variables === "object" ? variables : {})
    };
    if (
      colResponse &&
      !String((mergedVars.responseMessage ?? mergedVars.msgTransfer ?? "") as string).trim()
    ) {
      mergedVars.responseMessage = colResponse;
    }

    const branch = inferHandlerBranch(action, actionSlug);
    const isScheduleBranch = branch === "agendamento";
    if (isScheduleBranch && !scheduleExecutionAuthorized(mergedVars)) {
      logger.info(
        `[SMART ACTION] agendamento bloqueado — ticket ${ticket.id} (sem data/horário na mensagem ou variáveis)`
      );
      return {
        success: false,
        message:
          "Informe dia e horário para o agendamento (ex.: 12/05 às 15h ou amanhã às 10h)."
      };
    }
    const fromScriptFlow =
      opts?.attendanceFlowStep != null || Boolean(String(opts?.scriptSlug || "").trim());
    const userPatterns = Array.isArray((action as any).userTriggerPatterns)
      ? ((action as any).userTriggerPatterns as unknown[]).map((p) => String(p || ""))
      : [];
    const agentPatterns = Array.isArray((action as any).agentTriggerPatterns)
      ? ((action as any).agentTriggerPatterns as unknown[]).map((p) => String(p || ""))
      : [];
    const inboundText = String(
      mergedVars.lastUserMessage || mergedVars.customerReply || mergedVars.lastUserAnswer || ""
    );
    const lastAssistantText = String(mergedVars.lastAssistantQuestion || "");

    if (branch === "criarLead" && !mergedVars.leadAuthorized && !fromScriptFlow) {
      if (
        !leadExecutionAuthorized({
          userText: inboundText,
          lastAssistantText,
          userTriggerPatterns: userPatterns,
          agentTriggerPatterns: agentPatterns
        })
      ) {
        logger.info(
          `[SMART ACTION] criar lead bloqueado — ticket ${ticket.id} (sem gatilho configurado na conversa)`
        );
        return { success: false, message: "" };
      }
    }
    if (branch === "criarAtividade" && !mergedVars.activityAuthorized && !fromScriptFlow) {
      if (
        !activityExecutionAuthorized({
          userText: inboundText,
          lastAssistantText,
          userTriggerPatterns: userPatterns,
          agentTriggerPatterns: agentPatterns
        })
      ) {
        logger.info(
          `[SMART ACTION] criar atividade bloqueado — ticket ${ticket.id} (sem gatilho configurado na conversa)`
        );
        return { success: false, message: "" };
      }
    }

    const isTransferBranch =
      branch === "transferirChamado" || branch === "transferirAtendimento";
    if (
      isTransferBranch &&
      !transferExecutionAuthorized({
        transferAuthorized: mergedVars.transferAuthorized,
        userRequestedTransfer: mergedVars.userRequestedTransfer,
        assistantDeclaredTransfer: mergedVars.assistantDeclaredTransfer,
        scriptTransferWithDeclaration: mergedVars.scriptTransferWithDeclaration
      })
    ) {
      logger.info(
        `[SMART ACTION] transferência bloqueada — ticket ${ticket.id} (sem declaração do agente nem pedido explícito do cliente)`
      );
      return {
        success: false,
        message:
          "Transferência só é feita quando o agente avisa que vai transferir ou quando o cliente pede atendimento humano."
      };
    }
    const missing = missingRequiredFields(action, mergedVars, contact);
    if (missing.length) {
      logger.info(
        `[SMART ACTION] campos obrigatórios ausentes action=${action.id} slug=${action.slug} ticket=${ticket.id}: ${missing.join(",")}`
      );
      return {
        success: false,
        message: `Antes de executar essa ação, preciso de: ${missing.join(", ")}.`,
        data: { missingFields: missing }
      };
    }
    const stepPart =
      opts?.attendanceFlowStep != null && Number.isFinite(Number(opts.attendanceFlowStep))
        ? `:s${Number(opts.attendanceFlowStep)}`
        : "";
    const slugPart = opts?.scriptSlug ? `:${String(opts.scriptSlug)}` : "";
    const dedupKey = `${action.id}:${branch}${stepPart}${slugPart}`;

    const dw = normalizeTicketDataWebhook(ticket.dataWebhook) as Record<string, any>;
    const agentState = (dw.agentState || {}) as {
      lastHandledAction?: string;
      lastHandledAt?: string;
      lastHandledOutcome?: "success" | "failure";
    };

    /**
     * Dedup: só pula se a execução anterior FOI um sucesso. Se falhou, deixa tentar de novo
     * — caso contrário um erro transitório (DB, parse) trava a ação para sempre nesse turno.
     */
    if (
      agentState.lastHandledAction === dedupKey &&
      agentState.lastHandledAt &&
      agentState.lastHandledOutcome === "success"
    ) {
      const lastAt = new Date(agentState.lastHandledAt);
      const now = new Date();
      const diffMinutes = (now.getTime() - lastAt.getTime()) / (1000 * 60);
      if (diffMinutes < 5) {
        logger.info(`[SMART ACTION] Ação ${dedupKey} já executada com sucesso recente, pulando`);
        logger.info(
          JSON.stringify({
            evt: "smart_action_dedup_skip",
            ticketId: ticket.id,
            promptId: prompt.id,
            companyId: ticket.companyId,
            smartActionId: action.id,
            slug: action.slug,
            branch,
            reason: "recent_success"
          })
        );
        return { success: true, message: "", data: null };
      }
    }

    logger.info(
      JSON.stringify({
        evt: "smart_action_execute",
        ticketId: ticket.id,
        promptId: prompt.id,
        companyId: ticket.companyId,
        smartActionId: action.id,
        slug: action.slug,
        branch,
        source: opts?.attendanceFlowStep != null ? "roteiro" : opts?.scriptSlug ? "intent_or_script" : "direct"
      })
    );

    let result: ActionExecutionResult;

    switch (branch) {
      case "consultarProdutos":
        result = await handleConsultarProdutos(ticket.companyId, mergedVars, ticket, prompt);
        break;
      case "passarPreco":
        result = await handlePassarPreco(ticket.companyId, mergedVars, ticket, prompt);
        break;
      case "consultarEstoque":
        result = await handleConsultarEstoque(ticket.companyId, mergedVars, ticket, prompt);
        break;
      case "enviarLinkProduto":
        result = await handleEnviarLinkProduto(ticket.companyId, mergedVars, ticket, prompt);
        break;
      case "registrarIntencaoCompra":
        result = await handleRegistrarIntencaoCompra(ticket, contact, mergedVars, prompt);
        break;
      case "criarLead":
        result = await handleCriarLead(ticket, contact, mergedVars);
        break;
      case "criarContato":
        result = await handleCriarContato(ticket, contact, mergedVars);
        break;
      case "consultarAgenda":
      case "verificarAgenda":
        result = await handleConsultarAgenda(ticket, contact, mergedVars);
        break;
      case "criarAtividade":
        result = await handleCriarAtividade(ticket, contact, mergedVars);
        break;
      case "transferirChamado":
      case "transferirAtendimento":
        result = await handleTransferirChamado(ticket, contact, mergedVars, prompt);
        break;
      case "agendamento":
        result = await handleAgendamento(ticket, contact, mergedVars);
        break;
      case "atenderChamado":
        result = await handleAtenderChamado(ticket, contact, mergedVars);
        break;
      case "enviarLink":
      case "enviar_link":
        result = await handleEnviarLink(ticket, contact, mergedVars);
        break;
      case "avisarGrupoWhatsapp":
        result = await handleAvisarGrupoWhatsapp(ticket, contact, mergedVars, prompt);
        break;
      default:
        result = {
          success: false,
          message: `Ação "${branch}" não implementada`
        };
    }

    try {
      const nextDw = {
        ...dw,
        agentState: {
          ...agentState,
          lastHandledAction: dedupKey,
          lastHandledAt: new Date().toISOString(),
          lastHandledOutcome: (result.success ? "success" : "failure") as "success" | "failure"
        }
      };
      await (ticket as any).update({ dataWebhook: nextDw } as any);
      (ticket as any).setDataValue("dataWebhook", nextDw);
    } catch (e) {
      logger.warn("[SMART ACTION] falha ao persistir agentState", e);
    }

    if (!result.success) {
      logger.warn(
        `[SMART ACTION] ${dedupKey} falhou: ${result.message || "(sem mensagem)"}`
      );
    }
    logger.info(
      JSON.stringify({
        evt: result.success ? "smart_action_success" : "smart_action_failure",
        ticketId: ticket.id,
        promptId: prompt.id,
        companyId: ticket.companyId,
        smartActionId: action.id,
        slug: action.slug,
        branch,
        outcome: result.success ? "success" : "failure"
      })
    );

    return result;
  } catch (error) {
    logger.error(`[SMART ACTION] Erro ao executar ação ${actionSlug}:`, error);
    return {
      success: false,
      message: "Não foi possível concluir essa ação agora."
    };
  }
}

async function handleConsultarProdutos(
  companyId: number,
  variables?: Record<string, unknown>,
  ticket?: Ticket,
  prompt?: Prompt
): Promise<ActionExecutionResult> {
  const cfg = getAgentInventoryConfig(prompt);
  if (cfg.enabled === false) {
    return {
      success: false,
      message: "O inventário deste agente está desativado."
    };
  }

  const products = await findInventoryProductsForAgent({
    companyId,
    prompt,
    variables,
    limit: 20
  });
  const views = products.map(toInventoryPublicView);
  const replyCfg = resolveEffectiveInventoryReplyConfig({
    prompt,
    product: views[0] || null
  });
  const message = formatInventoryCatalogReply(views, replyCfg);

  if (ticket) {
    await CreateLogTicketService({
      userId: null,
      ticketId: ticket.id,
      type: "consultar_produtos"
    });
  }

  return {
    success: true,
    message,
    data: { products: views, grounded: true }
  };
}

async function handlePassarPreco(
  companyId: number,
  variables?: Record<string, unknown>,
  ticket?: Ticket,
  prompt?: Prompt
): Promise<ActionExecutionResult> {
  const product = await findOneInventoryProductForAgent({ companyId, prompt, variables });

  if (!product) {
    return {
      success: false,
      message:
        "Não encontrei esse produto no inventário. Pode me confirmar o nome ou o código (SKU)?"
    };
  }

  const view = toInventoryPublicView(product);
  const replyCfg = resolveEffectiveInventoryReplyConfig({
    prompt,
    product: view
  });
  const message = formatInventoryProductReply(view, replyCfg);

  if (ticket) {
    await CreateLogTicketService({
      userId: null,
      ticketId: ticket.id,
      type: "passar_preco"
    });
  }

  return {
    success: true,
    message,
    data: { product: view, grounded: true }
  };
}

async function handleConsultarEstoque(
  companyId: number,
  variables?: Record<string, unknown>,
  ticket?: Ticket,
  prompt?: Prompt
): Promise<ActionExecutionResult> {
  const product = await findOneInventoryProductForAgent({ companyId, prompt, variables });
  if (!product) {
    return {
      success: false,
      message:
        "Não encontrei esse produto no inventário para consultar o estoque. Pode confirmar o nome?"
    };
  }
  const view = toInventoryPublicView(product);
  const replyCfg = resolveEffectiveInventoryReplyConfig({ prompt, product: view });
  const message = formatInventoryProductReply(view, replyCfg);

  if (ticket) {
    await CreateLogTicketService({
      userId: null,
      ticketId: ticket.id,
      type: "consultar_produtos"
    });
  }

  return {
    success: true,
    message,
    data: { product: view, grounded: true }
  };
}

async function handleEnviarLinkProduto(
  companyId: number,
  variables?: Record<string, unknown>,
  ticket?: Ticket,
  prompt?: Prompt
): Promise<ActionExecutionResult> {
  const product = await findOneInventoryProductForAgent({ companyId, prompt, variables });
  if (!product) {
    return {
      success: false,
      message: "Não encontrei o produto para enviar o link de compra."
    };
  }
  const view = toInventoryPublicView(product);
  if (!view.buyLink) {
    return {
      success: false,
      message: `Encontrei *${view.name}*, mas ainda não há link de compra cadastrado para esse produto.`
    };
  }
  const replyCfg = resolveEffectiveInventoryReplyConfig({ prompt, product: view });
  const message = formatInventoryProductReply(view, {
    ...replyCfg,
    includeLink: true,
    strategyPreset: replyCfg.strategyPreset === "catalog_brief" ? "link_cta" : replyCfg.strategyPreset
  });

  if (ticket) {
    await CreateLogTicketService({
      userId: null,
      ticketId: ticket.id,
      type: "passar_preco"
    });
  }

  return {
    success: true,
    message,
    data: { product: view, grounded: true }
  };
}

async function handleRegistrarIntencaoCompra(
  ticket: Ticket,
  contact: Contact,
  variables?: Record<string, unknown>,
  prompt?: Prompt
): Promise<ActionExecutionResult> {
  const product = await findOneInventoryProductForAgent({
    companyId: ticket.companyId,
    prompt,
    variables
  });
  const view = product ? toInventoryPublicView(product) : null;
  const qtyRaw = variables?.qty ?? variables?.quantity ?? 1;
  const qty = Math.max(1, Math.floor(Number(qtyRaw) || 1));

  const dw = normalizeTicketDataWebhook((ticket as any).dataWebhook);
  const agentState = (dw.agentState && typeof dw.agentState === "object" ? dw.agentState : {}) as Record<
    string,
    unknown
  >;
  const purchaseIntent = {
    at: new Date().toISOString(),
    contactId: contact.id,
    contactName: contact.name || null,
    productId: view?.id || null,
    productName: view?.name || String(variables?.productName || variables?.name || "").trim() || null,
    qty,
    price: view?.price ?? null,
    buyLink: view?.buyLink || null
  };
  const nextDw = {
    ...dw,
    agentState: {
      ...agentState,
      purchaseIntent,
      lastPurchaseIntentAt: purchaseIntent.at
    }
  };
  await (ticket as any).update({ dataWebhook: nextDw } as any);
  (ticket as any).setDataValue("dataWebhook", nextDw);

  const namePart = purchaseIntent.productName
    ? ` no *${purchaseIntent.productName}*`
    : "";
  const message = `Perfeito — registrei seu interesse${namePart}. Vamos seguir com a compra.`;

  return {
    success: true,
    message,
    data: { purchaseIntent, grounded: true }
  };
}

async function resolveLeadPipelineLabels(
  companyId: number,
  variables?: Record<string, unknown>
): Promise<{ pipeline?: string; stage?: string }> {
  const out: { pipeline?: string; stage?: string } = {};
  if (!variables) return out;
  const pid = variables.pipelineId != null ? Number(variables.pipelineId) : NaN;
  const sid = variables.stageId != null ? Number(variables.stageId) : NaN;
  try {
    if (Number.isFinite(pid) && pid > 0) {
      const p = await LeadPipeline.findOne({ where: { id: pid, companyId } });
      if (p?.name) out.pipeline = sanitizeActionString(p.name, 120);
    }
    if (Number.isFinite(sid) && sid > 0) {
      const s = await LeadPipelineStage.findOne({ where: { id: sid, companyId } });
      const label = s?.label || s?.key;
      if (label) out.stage = sanitizeActionString(label, 120);
    }
  } catch (e) {
    logger.warn("[SMART ACTION] resolveLeadPipelineLabels falhou", e as any);
  }
  return out;
}

async function handleCriarLead(
  ticket: Ticket,
  contact: Contact,
  variables?: Record<string, unknown>
): Promise<ActionExecutionResult> {
  const summary = await buildConversationSummary(ticket);
  const phone = firstNonEmpty(variables?.phone, variables?.contactPhone, contact.number);
  const name = firstNonEmpty(
    variables?.name,
    looksLikePhoneOnly(contact.name) ? "" : contact.name,
    "Lead WhatsApp"
  );
  const funnel = await resolveLeadPipelineLabels(ticket.companyId, variables);
  const leadContext = [
    "Origem: WhatsApp",
    funnel.pipeline ? `Pipeline: ${funnel.pipeline}` : "",
    funnel.stage ? `Etapa: ${funnel.stage}` : "",
    variables?.description ? String(variables.description) : "",
    summary ? `Resumo da conversa:\n${summary}` : "",
    variables?.company ? `Empresa: ${variables.company}` : "",
    variables?.city ? `Cidade: ${variables.city}` : "",
    variables?.interest ? `Interesse: ${variables.interest}` : "",
    phone ? `Telefone: ${phone}` : "",
    variables?.lastUserAnswer ? `Última resposta útil: ${variables.lastUserAnswer}` : ""
  ].filter(Boolean).join("\n");
  const lead = await CreateConvertedLeadService({
    name,
    description: leadContext || `Lead criado pelo agente IA via WhatsApp (ticket #${ticket.id})`,
    email: variables?.email as string || contact.email || null,
    address: variables?.address as string || variables?.city as string || null,
    sector: "WhatsApp",
    contactId: contact.id,
    responsibleId: variables?.responsibleId as number || null,
    companyId: ticket.companyId
  });

  await CreateLogTicketService({
    userId: null,
    ticketId: ticket.id,
    type: "lead_created"
  });

  return {
    success: true,
    message: "",
    data: lead
  };
}

async function handleCriarContato(
  ticket: Ticket,
  contact: Contact,
  variables?: Record<string, unknown>
): Promise<ActionExecutionResult> {
  const name = sanitizeActionString(variables?.name || variables?.contactName || contact.name || "Contato WhatsApp", 120);
  const number = sanitizeActionString(variables?.phone || variables?.number || variables?.contactPhone || contact.number, 40)
    .replace(/\D/g, "");
  const email = sanitizeActionString(variables?.email || variables?.contactEmail || contact.email || "", 120);

  if (!number) {
    return {
      success: false,
      message: "Telefone é obrigatório para criar ou atualizar o contato",
      data: { missingFields: ["phone"] }
    };
  }

  const updatedContact = await CreateOrUpdateContactService({
    name,
    number,
    email,
    profilePicUrl: contact.profilePicUrl || "",
    isGroup: false,
    companyId: ticket.companyId,
    channel: "whatsapp",
    remoteJid: contact.remoteJid || "",
    whatsappId:
      variables?.whatsappId != null && Number.isFinite(Number(variables.whatsappId))
        ? Number(variables.whatsappId)
        : ticket.whatsappId || undefined
  });

  await CreateLogTicketService({
    userId: null,
    ticketId: ticket.id,
    type: "contact_created"
  });

  return {
    success: true,
    message: `Contato criado/atualizado com sucesso (ID: ${updatedContact.id})`,
    data: updatedContact
  };
}

async function handleConsultarAgenda(
  ticket: Ticket,
  contact: Contact,
  variables?: Record<string, unknown>
): Promise<ActionExecutionResult> {
  const date = variables?.date as Date;
  
  await CreateLogTicketService({
    userId: null,
    ticketId: ticket.id,
    type: "consultar_agenda"
  });
  
  return {
    success: true,
    message: "Consulta de agenda implementada",
    data: { date }
  };
}

async function handleCriarAtividade(
  ticket: Ticket,
  contact: Contact,
  variables?: Record<string, unknown>
): Promise<ActionExecutionResult> {
  const summary = await buildConversationSummary(ticket, 8);
  const title = firstNonEmpty(
    variables?.title,
    variables?.activityTitle,
    variables?.interest ? `Acompanhar: ${variables.interest}` : "",
    variables?.objective,
    "Atividade criada pelo agente IA"
  ).slice(0, 180);
  const description = [
    firstNonEmpty(variables?.description, variables?.activityDescription),
    summary ? `Contexto da conversa:\n${summary}` : "",
    variables?.lastUserAnswer ? `Última resposta útil: ${variables.lastUserAnswer}` : "",
    `Origem: WhatsApp | ticket #${ticket.id} | contato: ${contact.name || contact.number || contact.id}`
  ].filter(Boolean).join("\n\n");
  const responsibleRaw =
    variables?.userId != null && Number.isFinite(Number(variables.userId)) && Number(variables.userId) > 0
      ? Number(variables.userId)
      : variables?.responsibleId != null &&
          Number.isFinite(Number(variables.responsibleId)) &&
          Number(variables.responsibleId) > 0
        ? Number(variables.responsibleId)
        : null;

  let activityDate: Date | null = resolveAgendamentoWhen(variables);
  if (!activityDate) {
    activityDate = new Date();
  }
  const slotMinutes = resolveMeetingSlotMinutes(variables);
  const dateEnd = new Date(activityDate.getTime() + slotMinutes * 60 * 1000);

  const activity = await Activity.create({
    title,
    description,
    type: (variables?.type as string) || (variables?.activityType as string) || "task",
    status: (variables?.status as string) || (variables?.activityStatus as string) || "pending",
    date: activityDate,
    dateEnd,
    userId: responsibleRaw,
    companyId: ticket.companyId
  });

  await CreateLogTicketService({
    userId: null,
    ticketId: ticket.id,
    type: "activity_created"
  });

  return {
    success: true,
    message: "",
    data: activity
  };
}

async function emitAgentTransferNotice(
  ticket: Ticket,
  companyId: number,
  queueId: number,
  userId?: number | null
): Promise<void> {
  /** Não enviar texto ao cliente: a transferência já gera registro no ticket (CreateLogTicketService no UpdateTicketService) e aparece como bolha no painel, sem interromper o fio da conversa no WhatsApp. */
  try {
    const queue = await Queue.findByPk(queueId);
    const qName = queue?.name || `Fila #${queueId}`;
    logger.info(
      `[SMART ACTION] transferência ticket=${ticket.id} company=${companyId} fila=${qName} userId=${userId ?? "—"}`
    );
  } catch {
    /* noop */
  }
}

async function handleTransferirChamado(
  ticket: Ticket,
  contact: Contact,
  variables?: Record<string, unknown>,
  prompt?: Prompt
): Promise<ActionExecutionResult> {
  let queueId =
    variables?.queueId != null && Number.isFinite(Number(variables.queueId))
      ? Number(variables.queueId)
      : NaN;
  let userId =
    variables?.userId != null && Number.isFinite(Number(variables.userId)) && Number(variables.userId) > 0
      ? Number(variables.userId)
      : null;

  const pq = prompt?.queueId != null ? Number(prompt.queueId) : NaN;
  if (!Number.isFinite(queueId) || queueId <= 0) {
    if (Number.isFinite(pq) && pq > 0) {
      queueId = pq;
    }
  }
  if (!Number.isFinite(queueId) || queueId <= 0) {
    const tq = ticket.queueId != null ? Number(ticket.queueId) : NaN;
    if (Number.isFinite(tq) && tq > 0) {
      queueId = tq;
    }
  }

  const whatsappRaw = variables?.whatsappId;
  const whatsappId =
    whatsappRaw != null && Number.isFinite(Number(whatsappRaw)) && Number(whatsappRaw) > 0
      ? Number(whatsappRaw)
      : null;

  if (!Number.isFinite(queueId) || queueId <= 0) {
    logger.warn(
      `[SMART ACTION] transferirChamado sem fila resolvível — ticket ${ticket.id}, vars=${JSON.stringify(variables)}`
    );
    return {
      success: false,
      message: "Configure a fila na ação inteligente ou na integração do agente."
    };
  }

  const queue = await Queue.findOne({
    where: { id: queueId, companyId: ticket.companyId }
  });
  if (!queue) {
    logger.warn(
      `[SMART ACTION] transferirChamado com fila inválida — ticket ${ticket.id}, queueId=${queueId}, company=${ticket.companyId}`
    );
    return {
      success: false,
      message: "Configure a fila na ação inteligente ou na integração do agente."
    };
  }

  if (userId != null && userId > 0) {
    const user = await User.findOne({
      where: { id: userId, companyId: ticket.companyId }
    });
    if (!user) {
      logger.warn(
        `[SMART ACTION] transferirChamado ignorando usuário inválido — ticket ${ticket.id}, userId=${userId}, company=${ticket.companyId}`
      );
      userId = null;
    }
  }

  logger.info(
    `[SMART ACTION] transferirChamado ticket=${ticket.id} queueId=${queueId} userId=${userId} whatsappId=${whatsappId}`
  );

  const customerMessage = resolveTransferCustomerMessage(variables, null, contact?.name);

  const isGroup = !!(ticket as any).isGroup;
  const status =
    !userId || userId <= 0 ? "pending" : isGroup ? "group" : "open";

  /**
   * Mesmo efeito central do nó "attendant" em Automações (ActionsWebhookService):
   * atribuir fila/usuário, encerrar modo bot/integração e limpar dataWebhook para o humano assumir.
   *
   * dataWebhook não fica mais null puro: carrega só o marcador aiHandoffPending (ticket
   * 122, 21/12/2026) para que, se o cliente escrever de novo antes do humano responder,
   * o listener mande UM aviso único de "já vai te chamar" em vez de ficar mudo — sem
   * reabrir fluxo nem IA (ver maybeSendHandoffAutoReply em wbotMessageListener.ts).
   */
  const ticketData: Record<string, unknown> = {
    queueId,
    userId: userId || null,
    status,
    isTransfered: true,
    useIntegration: false,
    isBot: false,
    integrationId: null,
    dataWebhook: { aiHandoffPending: true, aiHandoffAt: new Date().toISOString() }
  };
  if (whatsappId != null && whatsappId > 0) {
    const whatsapp = await Whatsapp.findOne({
      where: { id: whatsappId, companyId: ticket.companyId }
    });
    if (whatsapp) {
      ticketData.whatsappId = whatsappId;
    } else {
      logger.warn(
        `[SMART ACTION] transferirChamado ignorando conexão inválida — ticket ${ticket.id}, whatsappId=${whatsappId}, company=${ticket.companyId}`
      );
    }
  }

  try {
    const prodRaw = prompt?.getDataValue ? prompt.getDataValue("produtividade") : (prompt as any)?.produtividade;
    const prodObj =
      typeof prodRaw === "string"
        ? (() => {
            try {
              return JSON.parse(prodRaw);
            } catch {
              return {};
            }
          })()
        : prodRaw || {};
    const orch = prodObj?.orchestration || {};

    let lead: LeadSale | null = null;
    if (contact?.id) {
      lead = await LeadSale.findOne({
        where: { companyId: ticket.companyId, contactId: contact.id },
        order: [["id", "DESC"]]
      });
    }

    if (orch.ensureOpportunityOnHandoff && !lead && contact?.id) {
      lead = await CreateLeadSaleService({
        name: contact.name || `Lead — ${contact.number || ticket.id}`,
        phone: contact.number,
        email: contact.email || undefined,
        contactId: contact.id,
        responsibleId: userId || undefined,
        origin: "ai_handoff",
        companyId: ticket.companyId
      });
    }

    if (orch.crmAutoSummaryOnHandoff) {
      const flowVars =
        ticket.dataWebhook &&
        typeof ticket.dataWebhook === "object" &&
        (ticket.dataWebhook as any).flowVariables
          ? (ticket.dataWebhook as any).flowVariables
          : {};
      const recentMsgs = await Message.findAll({
        where: { ticketId: ticket.id, companyId: ticket.companyId },
        order: [["createdAt", "DESC"]],
        limit: 10
      });
      const varsLines = Object.entries(flowVars)
        .filter(([, v]) => v !== null && v !== undefined && String(v).trim() !== "")
        .map(([k, v]) => `- ${k}: ${typeof v === "object" ? JSON.stringify(v) : String(v)}`);
      const msgLines = [...recentMsgs]
        .reverse()
        .map((m) => `${m.fromMe ? "Bot/Equipe" : contact?.name || "Lead"}: ${String(m.body || "").slice(0, 220)}`);

      const summaryBody = [
        `Handoff IA → ${queue.name}`,
        varsLines.length ? `Variáveis coletadas:\n${varsLines.join("\n")}` : "",
        msgLines.length ? `Resumo recente:\n${msgLines.join("\n")}` : ""
      ]
        .filter(Boolean)
        .join("\n\n");

      await Activity.create({
        title: `Resumo do Atendimento IA — ${contact?.name || contact?.number || `#${ticket.id}`}`,
        description: summaryBody,
        type: "handoff_summary",
        status: "completed",
        date: new Date(),
        companyId: ticket.companyId,
        contactId: contact?.id || null,
        leadId: lead?.id || null,
        userId: userId || null
      } as any);

      if (lead && !String(lead.description || "").trim()) {
        await lead.update({ description: summaryBody });
      }
    }
  } catch (handoffErr) {
    logger.warn(`[SMART ACTION] Falha opcional em ensureOpportunity/autoSummary no ticket ${ticket.id}`, handoffErr);
  }

  await markAiHandoff(ticket.id);

  const { ticket: ticketAfterTransfer } = await UpdateTicketService({
    ticketData: ticketData as any,
    ticketId: ticket.id,
    companyId: ticket.companyId
  });
  // A resposta de fechamento ainda sai depois daqui e regrava dataWebhook a partir desta
  // instância em memória: sem sincronizar, o marcador aiHandoffPending era apagado.
  ticket.setDataValue?.("dataWebhook", (ticketAfterTransfer as any)?.dataWebhook);

  try {
    await emitAgentTransferNotice(
      ticketAfterTransfer,
      ticketAfterTransfer.companyId,
      queueId,
      userId
    );
  } catch (e) {
    logger.warn(`[SMART ACTION] falha ao registrar bolha de transferência ticket ${ticket.id}`, e);
  }

  return {
    success: true,
    message: customerMessage,
    data: { queueId, userId, whatsappId, msgTransfer: customerMessage }
  };
}

function resolveAgendamentoWhen(variables?: Record<string, unknown>): Date | null {
  if (!variables) return null;
  if (variables.useNow === true || variables.scheduleNow === true) {
    return new Date();
  }
  const v = variables.date;
  if (v instanceof Date && !isNaN(v.getTime())) return v;
  if (typeof v === "string" && v.trim()) {
    const d = new Date(v);
    if (!isNaN(d.getTime())) return d;
  }
  const reply = variables.customerReply ?? variables.lastUserMessage;
  if (typeof reply === "string" && reply.trim()) {
    const { date, matched } = parseDateTimeFromText(reply);
    if (matched && date) return date;
  }
  return null;
}

async function handleAgendamento(
  ticket: Ticket,
  contact: Contact,
  variables?: Record<string, unknown>
): Promise<ActionExecutionResult> {
  try {
    const date = resolveAgendamentoWhen(variables);
    if (!date) {
      return {
        success: false,
        message:
          "Informe dia e horário para o agendamento (ex.: 12/05 às 15h ou amanhã às 10h)."
      };
    }

    // Integração Fase 4: usa SchedulingCalendar ativo quando disponível
    try {
      const { default: SchedulingCalendar } = await import("../../models/SchedulingCalendar");
      const {
        createAppointment: createProAppointment,
        getAvailableSlots: getProAvailableSlots
      } = await import("../Phase4Services/SchedulingProService");

      const requestedCalId = variables?.calendarId ? Number(variables.calendarId) : 0;
      const proCalendar = requestedCalId
        ? await SchedulingCalendar.findOne({ where: { id: requestedCalId, companyId: ticket.companyId, isActive: true } })
        : await SchedulingCalendar.findOne({ where: { companyId: ticket.companyId, isActive: true }, order: [["id", "ASC"]] });

      if (proCalendar) {
        try {
          const booked = await createProAppointment({
            companyId: ticket.companyId,
            userId: ticket.userId || null,
            calendarId: proCalendar.id,
            professionalId: variables?.professionalId ? Number(variables.professionalId) : null,
            serviceId: variables?.serviceId ? Number(variables.serviceId) : null,
            contactId: contact.id,
            ticketId: ticket.id,
            customerName: contact.name || "Cliente",
            customerPhone: contact.number || null,
            customerEmail: contact.email || null,
            startAt: date,
            notes: variables?.notes ? String(variables.notes) : `Agendado por IA (ticket #${ticket.id})`,
            source: "ai_agent"
          });
          await CreateLogTicketService({
            userId: null,
            ticketId: ticket.id,
            type: "agendamento_criado"
          });
          const confirmMessage = variables?.confirmMessage as string;
          const message =
            confirmMessage ||
            `Agendamento realizado para ${format(date, "dd/MM/yyyy HH:mm")}. Link para confirmar/remarcar: ${booked.publicManageUrl}`;
          return {
            success: true,
            message,
            data: { appointment: booked.primary, publicManageUrl: booked.publicManageUrl }
          };
        } catch (proErr: any) {
          if (proErr?.statusCode === 409) {
            const avail = await getProAvailableSlots({
              companyId: ticket.companyId,
              calendarId: proCalendar.id,
              date: date.toISOString().slice(0, 10),
              serviceId: variables?.serviceId ? Number(variables.serviceId) : null,
              professionalId: variables?.professionalId ? Number(variables.professionalId) : null
            });
            const suggestions = avail.slots.slice(0, 4).map((s) => s.label).join(", ");
            return {
              success: false,
              message: suggestions
                ? `Esse horário está ocupado. Horários livres nesse dia: ${suggestions}. Qual prefere?`
                : "Esse horário já está ocupado no calendário. Envie outro dia ou horário disponível."
            };
          }
          throw proErr;
        }
      }
    } catch (proIntegrationErr) {
      logger.warn("[SMART ACTION] Fallback agendamento legado:", proIntegrationErr);
    }

    const slotMinutes = resolveMeetingSlotMinutes(variables);
    const conflict = await findConflictingScheduleSlot(
      ticket.companyId,
      date,
      slotMinutes
    );
    if (conflict) {
      return {
        success: false,
        message:
          "Esse horário já está ocupado no calendário. Envie outro dia ou horário disponível."
      };
    }
    const pastMessages = await Message.findAll({
      where: { ticketId: ticket.id },
      order: [["createdAt", "ASC"]],
      limit: 200
    });
    const body = appendScheduleSlotMinutesMarker(
      `Reserva — ${contact.name || "Contato"} (ticket #${ticket.id})\n\nResumo do histórico recente:\n${pastMessages.map(m => `${m.fromMe ? 'Atendente/IA' : 'Cliente'}: ${m.body}`).join('\n')}`,
      slotMinutes
    );
    
    const scheduleUserId =
      variables?.responsibleId != null && Number.isFinite(Number(variables.responsibleId))
        ? Number(variables.responsibleId)
        : variables?.userId != null && Number.isFinite(Number(variables.userId))
          ? Number(variables.userId)
          : ticket.userId || undefined;

    const schedule = await CreateScheduleService({
      body,
      sendAt: date.toISOString(),
      contactId: contact.id,
      companyId: ticket.companyId,
      userId: scheduleUserId,
      ticketUserId: ticket.userId || undefined,
      queueId: ticket.queueId || undefined,
      openTicket: "disabled",
      statusTicket: "closed",
      whatsappId: ticket.whatsappId || undefined,
      ticketId: ticket.id
    });
    
    const io = getIO();
    io.of(String(ticket.companyId)).emit(`company${ticket.companyId}-schedule`, {
      action: "create",
      schedule,
      fromAgent: true
    });
    
    await CreateLogTicketService({
      userId: null,
      ticketId: ticket.id,
      type: "agendamento_criado"
    });
    
    const confirmMessage = variables?.confirmMessage as string;
    const message = confirmMessage || `Agendamento realizado com sucesso para ${format(date, "dd/MM/yyyy HH:mm")}`;
    
    return {
      success: true,
      message,
      data: schedule
    };
  } catch (error) {
    logger.error("[SMART ACTION] Erro ao criar agendamento:", error);
    return {
      success: false,
      message: "Erro ao criar agendamento"
    };
  }
}

async function handleAtenderChamado(
  ticket: Ticket,
  contact: Contact,
  variables?: Record<string, unknown>
): Promise<ActionExecutionResult> {
  try {
    const userId = variables?.userId as number || null;
    
    await UpdateTicketService({
      ticketData: {
        userId: userId || null,
        status: "open"
      },
      ticketId: ticket.id,
      companyId: ticket.companyId
    });
    // Log de open/reopen vem do UpdateTicketService (evita bolha duplicada no ticket).

    return {
      success: true,
      message: "Chamado atendido com sucesso",
      data: { userId }
    };
  } catch (error) {
    logger.error("[SMART ACTION] Erro ao atender chamado:", error);
    return {
      success: false,
      message: "Erro ao atender chamado"
    };
  }
}

async function handleEnviarLink(
  ticket: Ticket,
  contact: Contact,
  variables?: Record<string, unknown>
): Promise<ActionExecutionResult> {
  const url = String((variables?.url as string) || "").trim();
  
  if (!url) {
    return {
      success: false,
      message: "URL é obrigatória para enviar link"
    };
  }

  const urlName = String(
    (variables?.urlName as string) ||
    (variables?.linkName as string) ||
    ""
  ).trim();
  const customText = String(
    (variables?.linkText as string) ||
    (variables?.responseMessage as string) ||
    ""
  ).trim();
  let message = customText
    ? customText
        .replace(/\{\{\s*url\s*\}\}|\{url\}/gi, url)
        .replace(/\{\{\s*(nome|name|titulo|title)\s*\}\}|\{(nome|name|titulo|title)\}/gi, urlName || "link")
    : "";
  if (message && !message.includes(url)) {
    message = `${message}\n${url}`;
  }
  if (!message) {
    message = urlName ? `${urlName}: ${url}` : url;
  }

  await CreateLogTicketService({
    userId: null,
    ticketId: ticket.id,
    type: "enviar_link"
  });

  return {
    success: true,
    message,
    data: { url, urlName }
  };
}

/**
 * Formato pedido pelo Luiz (item 4 do pedido de 21/12/2026): campos estruturados em
 * vez de um "resumo" solto, sem link/preview do CRM — o Marionildo só precisa olhar
 * e chamar o cliente. O agente preenche {carro}/{lugares_banco}/{material}/{tipo_capa}/
 * {dia_periodo} via actionVariables no momento do function call; quando algum não foi
 * coletado (ex.: cliente sumiu no meio da conversa), renderGroupNoticeTemplate deixa
 * em branco — por isso normalizeGroupNoticeFields troca o que faltar por "não informado".
 */
const DEFAULT_GROUP_NOTICE_TEMPLATE = [
  "🔔 NOVO PEDIDO",
  "Cliente: {nome}",
  "Chamar agora: https://wa.me/{telefone}",
  "Carro: {carro}",
  "Lugares e banco: {lugares_banco}",
  "Material: {material}",
  "Tipo de capa: {tipo_capa}",
  "Dia e período na loja: {dia_periodo}"
].join("\n");

/** Troca campos vazios/ausentes por "não informado" (item 4c: nunca deixa um campo em branco no grupo). */
function withNaoInformadoFallback(vars: Record<string, string>, keys: string[]): Record<string, string> {
  const out = { ...vars };
  for (const key of keys) {
    if (!String(out[key] || "").trim()) out[key] = "não informado";
  }
  return out;
}

function renderGroupNoticeTemplate(template: string, vars: Record<string, string>): string {
  return String(template || "").replace(/\{\{\s*([a-zA-Z_]+)\s*\}\}|\{\s*([a-zA-Z_]+)\s*\}/g, (_match, a, b) => {
    const key = String(a || b || "").trim().toLowerCase();
    return Object.prototype.hasOwnProperty.call(vars, key) ? vars[key] : "";
  });
}

/**
 * "Avisar grupo no WhatsApp": envia um aviso de pedido de atendimento para um grupo
 * de WhatsApp (conexão QR, JID terminado em @g.us) e, em seguida, transfere o ticket
 * para o usuário/fila configurados, encerrando a resposta automática do agente
 * (mesmo mecanismo de handleTransferirChamado — useIntegration:false, isBot:false,
 * dataWebhook:null).
 *
 * Variáveis esperadas (configuradas na ação e/ou enviadas pelo agente via
 * actionVariables no momento do function call):
 *   - whatsappId: id da conexão QR usada para enviar a mensagem ao grupo (NUNCA a
 *     conexão do próprio ticket — essa não é alterada por esta ação).
 *   - groupJid: JID do grupo de destino, terminado em "@g.us".
 *   - messageTemplate: texto com {nome}/{telefone}/{resumo}/{link} (opcional; usa
 *     DEFAULT_GROUP_NOTICE_TEMPLATE quando ausente). {telefone} já sai normalizado
 *     (só dígitos, com DDI 55) para abrir certo em links wa.me.
 *   - resumo / resumoPedido / orderSummary: resumo do pedido (normalmente enviado
 *     pelo agente no momento do function call; cai para um resumo automático da
 *     conversa quando ausente).
 *   - queueId / userId: para onde o ticket vai após o aviso (ex.: usuário "Auto
 *     Capas Avenidas"). Mesma semântica de handleTransferirChamado.
 *   - msgTransfer / responseMessage: mensagem opcional ao cliente após o aviso
 *     (default: mensagem genérica de transferência para humano).
 */
interface StoreLocationConfig {
  latitude: number;
  longitude: number;
  name?: string;
  address?: string;
}

/** Lê variables.storeLocation ({latitude, longitude, name?, address?}) de forma tolerante a string/number. */
function parseStoreLocation(value: unknown): StoreLocationConfig | null {
  if (!value || typeof value !== "object") return null;
  const raw = value as Record<string, unknown>;
  const latitude = Number(raw.latitude);
  const longitude = Number(raw.longitude);
  if (!Number.isFinite(latitude) || !Number.isFinite(longitude)) return null;
  return {
    latitude,
    longitude,
    name: raw.name != null ? sanitizeActionString(raw.name, 200) : undefined,
    address: raw.address != null ? sanitizeActionString(raw.address, 500) : undefined
  };
}

/**
 * Envia o pino de localização da loja (configurado em variables.storeLocation) para o
 * CLIENTE do ticket, pelo próprio canal do ticket (Meta Cloud API ou Baileys/QR).
 * Best-effort: uma falha aqui não derruba o restante da ação (grupo + transferência).
 */
async function sendStoreLocationToCustomer(
  ticket: Ticket,
  contact: Contact,
  variables: Record<string, unknown> | undefined
): Promise<void> {
  const loc = parseStoreLocation(variables?.storeLocation);
  if (!loc) return;
  try {
    if (ticket.channel === "whatsapp_oficial" || ticket.channel === "whatsapp_oficial_api") {
      await SendWhatsAppOficialMessage({
        ticket,
        body: "",
        type: "location",
        location: loc
      });
    } else if (ticket.channel === "whatsapp" && ticket.whatsappId) {
      const wbot = await getWbot(ticket.whatsappId);
      const jid =
        (contact as any)?.remoteJid ||
        (contact?.number ? `${contact.number}@s.whatsapp.net` : null);
      if (!jid) {
        logger.warn(
          `[SMART ACTION] avisarGrupoWhatsapp: sem JID do contato para enviar localização — ticket ${ticket.id}`
        );
        return;
      }
      await wbot.sendMessage(jid, {
        location: {
          degreesLatitude: loc.latitude,
          degreesLongitude: loc.longitude,
          name: loc.name,
          address: loc.address
        }
      });
    } else {
      logger.warn(
        `[SMART ACTION] avisarGrupoWhatsapp: canal "${ticket.channel}" sem suporte a localização — ticket ${ticket.id}`
      );
    }
  } catch (e) {
    logger.error(
      `[SMART ACTION] avisarGrupoWhatsapp: falha ao enviar localização da loja — ticket ${ticket.id}`,
      e as any
    );
  }
}

async function handleAvisarGrupoWhatsapp(
  ticket: Ticket,
  contact: Contact,
  variables: Record<string, unknown> | undefined,
  prompt?: Prompt
): Promise<ActionExecutionResult> {
  const whatsappRaw = variables?.whatsappId;
  const whatsappId =
    whatsappRaw != null && Number.isFinite(Number(whatsappRaw)) ? Number(whatsappRaw) : NaN;
  if (!Number.isFinite(whatsappId) || whatsappId <= 0) {
    logger.warn(
      `[SMART ACTION] avisarGrupoWhatsapp sem conexão configurada — ticket ${ticket.id}`
    );
    return {
      success: false,
      message: "Configure a conexão de WhatsApp (QR) usada para avisar o grupo."
    };
  }

  const groupJid = sanitizeActionString(variables?.groupJid, 100);
  if (!groupJid || !/@g\.us$/i.test(groupJid)) {
    logger.warn(
      `[SMART ACTION] avisarGrupoWhatsapp com groupJid inválido — ticket ${ticket.id}, groupJid=${groupJid}`
    );
    return {
      success: false,
      message: "Configure o grupo de destino (JID terminado em @g.us) na ação."
    };
  }

  const whatsapp = await Whatsapp.findOne({
    where: { id: whatsappId, companyId: ticket.companyId }
  });
  if (!whatsapp) {
    logger.warn(
      `[SMART ACTION] avisarGrupoWhatsapp com conexão inválida — ticket ${ticket.id}, whatsappId=${whatsappId}, company=${ticket.companyId}`
    );
    return {
      success: false,
      message: "Conexão de WhatsApp configurada para o aviso não foi encontrada."
    };
  }

  const nome = firstNonEmpty(variables?.nome, variables?.contactName, contact?.name) || "Cliente";
  let resumo = firstNonEmpty(
    variables?.resumo,
    variables?.resumoPedido,
    variables?.orderSummary,
    variables?.description,
    variables?.interest
  );
  // Campos estruturados do pedido (item 4 do pedido de 21/12/2026). Corrigido em
  // 21/12/2026 à noite (ticket 122): confiar só no que o modelo passou na function-call
  // deixava tudo "não informado" quando a ação era disparada por um caminho que não
  // preenchia esses argumentos (ex.: fallback/script automático durante instabilidade do
  // Gemini), mesmo com o dado já conhecido em knownFacts. Agora o CÓDIGO monta os campos
  // em camadas (function-call → knownFacts → extração por modelo → regras) via
  // resolveGroupNoticeSummaryFields; ver esse arquivo para o detalhe de cada camada.
  const toolCallFields: Partial<Record<SummaryFieldKey, string>> = {
    carro: firstNonEmpty(variables?.carro, variables?.car, variables?.veiculo),
    lugares_banco: firstNonEmpty(
      variables?.lugares_banco,
      variables?.lugaresBanco,
      variables?.seats,
      variables?.lugares
    ),
    material: firstNonEmpty(variables?.material),
    tipo_capa: firstNonEmpty(variables?.tipo_capa, variables?.tipoCapa, variables?.coverType),
    dia_periodo: firstNonEmpty(
      variables?.dia_periodo,
      variables?.diaPeriodo,
      variables?.scheduledDay,
      variables?.scheduledPeriod
    )
  };
  const knownFacts = extractKnownFactsFromTicket(ticket);
  const summaryFields = await resolveGroupNoticeSummaryFields({
    ticket,
    prompt,
    toolCallFields,
    knownFacts
  });
  const { carro, lugares_banco: lugaresBanco, material, tipo_capa: tipoCapa, dia_periodo: diaPeriodo } =
    summaryFields;
  if (!resumo && !carro && !lugaresBanco && !material && !tipoCapa && !diaPeriodo) {
    resumo = await buildConversationSummary(ticket, 12);
  }

  // Pedido de 29/12/2026 (Auto Capas Avenidas): "sempre feche o atendimento pegando
  // todos os dados necessários e encaminhando para o Marionildo" + "não quero cliente
  // esperando resposta, sempre tenha uma resposta, conduzindo para colher os dados".
  // Quando a ação é configurada com variables.exigirDadosAntesDeFechar === true, só
  // avisamos o grupo/fechamos o atendimento se todos os campos obrigatórios já foram
  // coletados. Faltando algum, NÃO enviamos nada ao grupo e devolvemos success:false —
  // isso faz o orquestrador continuar a conversa com o cliente (nunca fica mudo),
  // pedindo exatamente o dado que falta, em vez de transferir/fechar incompleto.
  // Default false preserva o comportamento atual para quem já usa esta ação.
  const exigirDadosAntesDeFechar = variables?.exigirDadosAntesDeFechar === true;
  if (exigirDadosAntesDeFechar) {
    const requiredFieldLabels: Record<string, string> = {
      carro: "o modelo do carro",
      lugares_banco: "a quantidade de lugares do banco",
      material: "o material escolhido",
      tipo_capa: "o tipo de capa",
      dia_periodo: "o dia/período combinado"
    };
    const requiredValues: Record<string, string | undefined> = {
      carro,
      lugares_banco: lugaresBanco,
      material,
      tipo_capa: tipoCapa,
      dia_periodo: diaPeriodo
    };
    const faltando = Object.entries(requiredValues)
      .filter(([, v]) => !v || !String(v).trim())
      .map(([k]) => requiredFieldLabels[k]);
    if (faltando.length) {
      logger.info(
        `[SMART ACTION] avisarGrupoWhatsapp: dados incompletos, mantendo conversa para coletar (${faltando.join(", ")}) — ticket ${ticket.id}`
      );
      return {
        success: false,
        message: `Dados incompletos para fechar o atendimento (faltando: ${faltando.join(", ")}).`,
        data: { missingFields: faltando }
      };
    }
  }

  const frontendBase = String(process.env.FRONTEND_URL || "").replace(/\/$/, "");
  const ticketUuid = String((ticket as any).uuid || "").trim();
  const link = frontendBase && ticketUuid
    ? `${frontendBase}/tickets/${ticketUuid}`
    : `ticket #${ticket.id}`;

  const hasCustomTemplate = !!sanitizeActionString(variables?.messageTemplate, 4000);
  const template = sanitizeActionString(variables?.messageTemplate, 4000) || DEFAULT_GROUP_NOTICE_TEMPLATE;
  const telefoneWa = await resolveWaPhone(ticket, contact, variables?.telefone, variables?.phone);
  const templateVars = hasCustomTemplate
    ? { nome, telefone: telefoneWa, resumo, link, carro, lugares_banco: lugaresBanco, material, tipo_capa: tipoCapa, dia_periodo: diaPeriodo }
    : withNaoInformadoFallback(
        { nome, telefone: telefoneWa, carro, lugares_banco: lugaresBanco, material, tipo_capa: tipoCapa, dia_periodo: diaPeriodo },
        ["carro", "lugares_banco", "material", "tipo_capa", "dia_periodo"]
      );
  let text = renderGroupNoticeTemplate(template, templateVars);
  if (!telefoneWa) {
    // Nunca manda link quebrado para o grupo.
    text = text.replace(/https:\/\/wa\.me\/(?!\d)/g, "número não disponível, abra a conversa no CRM");
  }

  try {
    const wbot = await getWbot(whatsappId);
    // linkPreview: null (item 3 do pedido de 21/12/2026) impede o Baileys de buscar o
    // og:title/thumbnail do link wa.me e montar o cartão "Compartilhar no WhatsApp";
    // o texto continua clicável normalmente, só sem o cartão de pré-visualização.
    await wbot.sendMessage(groupJid, { text, linkPreview: null });
  } catch (e) {
    logger.error(
      `[SMART ACTION] avisarGrupoWhatsapp falha ao enviar para o grupo — ticket ${ticket.id}, whatsappId=${whatsappId}, groupJid=${groupJid}`,
      e as any
    );
    return {
      success: false,
      message: "Não foi possível enviar o aviso para o grupo agora."
    };
  }

  logger.info(
    `[SMART ACTION] avisarGrupoWhatsapp enviado ticket=${ticket.id} whatsappId=${whatsappId} groupJid=${groupJid}`
  );

  await markOrderClosed(ticket.id);

  // Pino de localização da loja ao cliente (best-effort; não bloqueia o restante).
  await sendStoreLocationToCustomer(ticket, contact, variables);

  // Pedido de 29/12/2026 (Auto Capas Avenidas): por padrão esta ação transfere o
  // ticket e encerra o bot (useIntegration/isBot = false), deixando o cliente mudo
  // até um humano assumir. Quando a ação é configurada com
  // variables.manterBotAposAviso === true, pulamos a transferência: o grupo é só
  // avisado (FYI operacional), o bot continua no comando da conversa e segue
  // conduzindo o atendimento sozinho até o fim (confirmar pedido, prazo, local etc.),
  // sem depender de alguém do time responder. Default false preserva o comportamento
  // atual para todos os outros agentes/clientes que já usam esta ação.
  const manterBotAposAviso = variables?.manterBotAposAviso === true;
  if (manterBotAposAviso) {
    logger.info(
      `[SMART ACTION] avisarGrupoWhatsapp: manterBotAposAviso ativo, bot segue conduzindo — ticket ${ticket.id}`
    );
    return {
      success: true,
      message: "",
      data: { groupJid, whatsappId, text, transfer: null, manterBotAposAviso: true }
    };
  }

  // Transfere o ticket (fila/usuário configurados) e encerra o bot, sem alterar a
  // conexão do próprio ticket (não repassamos whatsappId aqui — esse campo em
  // handleTransferirChamado trocaria o canal do ticket, o que não é o objetivo).
  const transferVars: Record<string, unknown> = {
    ...variables,
    whatsappId: undefined
  };
  delete transferVars.whatsappId;
  const transferResult = await handleTransferirChamado(ticket, contact, transferVars, prompt);
  if (!transferResult.success) {
    logger.warn(
      `[SMART ACTION] avisarGrupoWhatsapp: aviso enviado mas transferência falhou — ticket ${ticket.id}: ${transferResult.message}`
    );
  }

  return {
    success: true,
    message: transferResult.message || "",
    data: { groupJid, whatsappId, text, transfer: transferResult.data }
  };
}

/**
 * Última rede de segurança quando o LLM do agente falhou (mesmo após retries/modelo de
 * reserva) ou o OUTBOUND-GUARD bloqueou todas as respostas por "repeated-question":
 * nunca deixar o cliente mudo. Reaproveita a conexão/grupo já configurados na ação
 * "Avisar grupo no WhatsApp" (quando existir e estiver habilitada neste agente) para
 * avisar a equipe que há um cliente aguardando. Best-effort: nunca lança erro.
 */
export async function notifyWaitingGroupForAgentStall(
  ticket: Ticket,
  contact: Contact,
  prompt: Prompt,
  reason: string
): Promise<boolean> {
  try {
    const action = await PromptSmartAction.findOne({
      where: {
        ...(smartActionWhereForRuntime(prompt, ticket.companyId) as any),
        slug: "avisar_grupo_whatsapp"
      }
    });
    if (!action || action.enabled === false) return false;
    const variables =
      action.variables && typeof action.variables === "object"
        ? (action.variables as Record<string, unknown>)
        : {};
    const whatsappRaw = variables.whatsappId;
    const whatsappId =
      whatsappRaw != null && Number.isFinite(Number(whatsappRaw)) ? Number(whatsappRaw) : NaN;
    const groupJid = sanitizeActionString(variables.groupJid, 100);
    if (!Number.isFinite(whatsappId) || whatsappId <= 0 || !groupJid || !/@g\.us$/i.test(groupJid)) {
      return false;
    }
    const nome = firstNonEmpty(contact?.name) || "Cliente";
    const telefoneWa = await resolveWaPhone(ticket, contact);
    // Sem link/preview do CRM: o motivo técnico fica só no log (reason), nunca no
    // grupo — o Marionildo só precisa saber que tem cliente esperando e chamar.
    const text = [
      "⚠️ Cliente esperando resposta",
      `Cliente: ${nome}`,
      telefoneWa ? `Chamar agora: https://wa.me/${telefoneWa}` : null
    ].filter(Boolean).join("\n");
    const wbot = await getWbot(whatsappId);
    await wbot.sendMessage(groupJid, { text, linkPreview: null });
    logger.info(
      `[SMART ACTION] notifyWaitingGroupForAgentStall: grupo avisado ticket=${ticket.id} whatsappId=${whatsappId} reason=${reason}`
    );
    return true;
  } catch (e) {
    logger.error(
      `[SMART ACTION] notifyWaitingGroupForAgentStall falhou ticket=${ticket.id} reason=${reason}`,
      e as any
    );
    return false;
  }
}

const GROUP_NOTICE_LABELS: Record<string, string> = {
  carro: "Carro",
  lugares_banco: "Lugares e banco",
  material: "Material",
  tipo_capa: "Tipo de capa",
  dia_periodo: "Dia e período na loja"
};

/**
 * Item 4 do pedido de 21/12/2026: "se o cliente sumir ou faltar dado, o bot encerra
 * com o que tem e envia o relatório com 'não informado' onde faltar". Chamado pelo
 * fechamento automático por inatividade (wbotClosedTickets.ts) ANTES de fechar o
 * ticket — nunca pelo próprio agente (ele não decide fechar por conta própria).
 * Reaproveita a conexão/grupo da ação "Avisar grupo no WhatsApp"; best-effort, nunca
 * lança erro, e só envia uma vez por ticket (marca em dataWebhook.agentState).
 */
export async function reportAbandonedTicketIfConfigured(ticket: Ticket): Promise<boolean> {
  try {
    const dw = normalizeTicketDataWebhook((ticket as any).dataWebhook) as Record<string, any>;
    const agentState = dw.agentState && typeof dw.agentState === "object" ? dw.agentState : {};
    if (agentState.abandonedReportSent) return false;

    const prompt = await Prompt.findOne({
      where: { companyId: ticket.companyId, queueId: ticket.queueId || 0 }
    });
    if (!prompt) return false;

    const action = await PromptSmartAction.findOne({
      where: {
        ...(smartActionWhereForRuntime(prompt, ticket.companyId) as any),
        slug: "avisar_grupo_whatsapp"
      }
    });
    if (!action || action.enabled === false) return false;
    const variables =
      action.variables && typeof action.variables === "object"
        ? (action.variables as Record<string, unknown>)
        : {};
    const whatsappRaw = variables.whatsappId;
    const whatsappId =
      whatsappRaw != null && Number.isFinite(Number(whatsappRaw)) ? Number(whatsappRaw) : NaN;
    const groupJid = sanitizeActionString(variables.groupJid, 100);
    if (!Number.isFinite(whatsappId) || whatsappId <= 0 || !groupJid || !/@g\.us$/i.test(groupJid)) {
      return false;
    }

    const contact =
      (ticket as any).contact || (await Contact.findByPk(ticket.contactId).catch(() => null));
    const nome = firstNonEmpty(contact?.name) || "Cliente";
    const telefoneWa = await resolveWaPhone(ticket, contact);

    const knownFacts =
      agentState.conversationalMemory && typeof agentState.conversationalMemory === "object"
        ? (agentState.conversationalMemory.knownFacts as Record<string, unknown>) || {}
        : {};

    const canonicalKeys = Object.keys(GROUP_NOTICE_LABELS) as SummaryFieldKey[];
    const hasAnyCanonical = canonicalKeys.some((k) => String(knownFacts[k] || "").trim());

    const lines = ["📋 ATENDIMENTO ENCERRADO (cliente sem resposta)", `Cliente: ${nome}`];
    if (telefoneWa) lines.push(`Chamar agora: https://wa.me/${telefoneWa}`);

    if (hasAnyCanonical || !Object.keys(knownFacts).length) {
      // Mesma resolução em camadas de handleAvisarGrupoWhatsapp (item 2 do pedido de
      // 21/12/2026): knownFacts primeiro (com os aliases, ex. "dia" -> dia_periodo),
      // depois extração por modelo e, por fim, regras — "não informado" só quando
      // nenhuma camada encontrar o dado na conversa.
      const summaryFields = await resolveGroupNoticeSummaryFields({
        ticket,
        prompt,
        toolCallFields: {},
        knownFacts
      });
      for (const key of canonicalKeys) {
        const label = GROUP_NOTICE_LABELS[key];
        const value = firstNonEmpty(summaryFields[key]) || "não informado";
        lines.push(`${label}: ${value}`);
      }
    } else {
      // Sem os campos canônicos, mas o agente coletou algo em formato livre: melhor
      // mostrar o que existe do que nada (nunca manda o grupo de mãos vazias).
      for (const [key, value] of Object.entries(knownFacts).slice(0, 10)) {
        const v = firstNonEmpty(value);
        if (v) lines.push(`${key}: ${v}`);
      }
    }

    const text = lines.join("\n");
    const wbot = await getWbot(whatsappId);
    await wbot.sendMessage(groupJid, { text, linkPreview: null });

    await ticket.update({
      dataWebhook: {
        ...dw,
        agentState: { ...agentState, abandonedReportSent: true }
      } as any
    });

    logger.info(
      `[SMART ACTION] reportAbandonedTicketIfConfigured: relatório de encerramento enviado ticket=${ticket.id} whatsappId=${whatsappId}`
    );
    return true;
  } catch (e) {
    logger.error(`[SMART ACTION] reportAbandonedTicketIfConfigured falhou ticket=${ticket.id}`, e as any);
    return false;
  }
}
