import { Op } from "sequelize";
import { subHours, subMinutes } from "date-fns";

import CrmAutomationRule from "../../models/CrmAutomationRule";
import Setting from "../../models/Setting";
import LeadSale from "../../models/LeadSale";
import Activity from "../../models/Activity";
import Ticket from "../../models/Ticket";
import Contact from "../../models/Contact";
import ContactTag from "../../models/ContactTag";
import TicketTag from "../../models/TicketTag";
import Tag from "../../models/Tag";
import Whatsapp from "../../models/Whatsapp";
import { FlowBuilderModel } from "../../models/FlowBuilder";
import UpdateTicketService from "../TicketServices/UpdateTicketService";
import CreateLogTicketService from "../TicketServices/CreateLogTicketService";
import { ActionsWebhookService } from "../WebhookService/ActionsWebhookService";
import logger from "../../utils/logger";

export type CrmAutomationTriggerType =
  | "stage_entered"
  | "activity_completed"
  | "ticket_closed"
  | "time_in_stage"
  | "time_without_activity"
  | "tag_added"
  | "won"
  | "lost"
  | "field_changed"
  | "message_keyword"
  | "message_received"
  | "heat_score_reached"
  | "cadence_ended"
  | "appointment_created";

export interface CrmAutomationSettings {
  autoCalculateHeatScore: boolean;
  heatScoreHighThreshold: number;
  heatScoreLowThreshold: number;
  sendInactivityAlerts: boolean;
  inactivityThresholdDays: number;
  sendCloseDateAlerts: boolean;
  closeDateAlertDays: number;
  sendSlaAlerts: boolean;
  sendHotLeadAlerts: boolean;
  sendOverdueActionAlerts: boolean;
  overdueActionHours: number;
  syncNotesToOpportunityComments: boolean;
  alertNotifyOwner: boolean;
  alertNotifyPipelineManager: boolean;
  alertNotifyViaWhatsapp: boolean;
}

export const DEFAULT_CRM_AUTOMATION_SETTINGS: CrmAutomationSettings = {
  autoCalculateHeatScore: true,
  heatScoreHighThreshold: 80,
  heatScoreLowThreshold: 30,
  sendInactivityAlerts: true,
  inactivityThresholdDays: 5,
  sendCloseDateAlerts: true,
  closeDateAlertDays: 3,
  sendSlaAlerts: true,
  sendHotLeadAlerts: true,
  sendOverdueActionAlerts: true,
  overdueActionHours: 24,
  syncNotesToOpportunityComments: true,
  alertNotifyOwner: true,
  alertNotifyPipelineManager: true,
  alertNotifyViaWhatsapp: false
};

const CRM_SETTINGS_KEY = "crm_automation_settings";
const CRM_LOGS_KEY = "crm_automation_logs";

export const getCrmAutomationSettings = async (
  companyId: number
): Promise<CrmAutomationSettings> => {
  try {
    const row = await Setting.findOne({
      where: { companyId, key: CRM_SETTINGS_KEY }
    });
    if (!row?.value) return { ...DEFAULT_CRM_AUTOMATION_SETTINGS };
    return {
      ...DEFAULT_CRM_AUTOMATION_SETTINGS,
      ...JSON.parse(row.value)
    };
  } catch {
    return { ...DEFAULT_CRM_AUTOMATION_SETTINGS };
  }
};

export const saveCrmAutomationSettings = async (
  companyId: number,
  patch: Partial<CrmAutomationSettings>
): Promise<CrmAutomationSettings> => {
  const current = await getCrmAutomationSettings(companyId);
  const next: CrmAutomationSettings = {
    ...current,
    ...(patch && typeof patch === "object" ? patch : {})
  };
  const serialized = JSON.stringify(next);
  const existing = await Setting.findOne({
    where: { companyId, key: CRM_SETTINGS_KEY }
  });
  if (existing) await existing.update({ value: serialized });
  else await Setting.create({ companyId, key: CRM_SETTINGS_KEY, value: serialized } as any);
  return next;
};

export const getCrmAutomationLogs = async (companyId: number): Promise<any[]> => {
  try {
    const row = await Setting.findOne({
      where: { companyId, key: CRM_LOGS_KEY }
    });
    if (!row?.value) return [];
    const parsed = JSON.parse(row.value);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
};

const appendCrmAutomationLog = async (
  companyId: number,
  entry: {
    ruleId: number;
    ruleName: string;
    triggerType: string;
    actionType: string;
    status: "ok" | "error";
    detail?: string;
  }
): Promise<void> => {
  try {
    const current = await getCrmAutomationLogs(companyId);
    const next = [
      {
        id: `${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        timestamp: new Date().toISOString(),
        ...entry
      },
      ...current
    ].slice(0, 80);
    const serialized = JSON.stringify(next);
    const existing = await Setting.findOne({
      where: { companyId, key: CRM_LOGS_KEY }
    });
    if (existing) await existing.update({ value: serialized });
    else await Setting.create({ companyId, key: CRM_LOGS_KEY, value: serialized } as any);
  } catch {
    // non-fatal
  }
};

interface EvaluateEventInput {
  companyId: number;
  triggerType: CrmAutomationTriggerType;
  lead?: LeadSale | null;
  activity?: Activity | null;
  ticket?: Ticket | null;
  contactId?: number | null;
  tagId?: number | null;
  changedFields?: string[];
}

const matchesTriggerConfig = (
  rule: CrmAutomationRule,
  ctx: EvaluateEventInput
): boolean => {
  const cfg = rule.triggerConfig || {};

  if (ctx.triggerType === "stage_entered" && ctx.lead) {
    if (cfg.pipelineId && Number(cfg.pipelineId) !== Number(ctx.lead.pipelineId)) {
      return false;
    }
    if (
      cfg.stageKey &&
      String(cfg.stageKey).toLowerCase() !== String(ctx.lead.status || "").toLowerCase()
    ) {
      return false;
    }
  }

  if (ctx.triggerType === "activity_completed" && ctx.activity) {
    if (
      cfg.activityType &&
      String(cfg.activityType).toLowerCase() !== String(ctx.activity.type || "").toLowerCase()
    ) {
      return false;
    }
  }

  if (ctx.triggerType === "ticket_closed" && ctx.ticket) {
    if (cfg.queueId && Number(cfg.queueId) !== Number(ctx.ticket.queueId)) {
      return false;
    }
  }

  if (ctx.triggerType === "tag_added" && cfg.tagId) {
    if (Number(cfg.tagId) !== Number(ctx.tagId)) return false;
  }

  if (ctx.triggerType === "field_changed" && cfg.fieldName) {
    const changed = Array.isArray(ctx.changedFields) ? ctx.changedFields : [];
    if (!changed.includes(String(cfg.fieldName))) return false;
  }

  if ((ctx.triggerType === "won" || ctx.triggerType === "lost") && cfg.pipelineId && ctx.lead) {
    if (Number(cfg.pipelineId) !== Number(ctx.lead.pipelineId)) return false;
  }

  return true;
};

const resolveLeadAndTicket = async (ctx: EvaluateEventInput): Promise<{
  lead: LeadSale | null;
  ticket: Ticket | null;
  contactId: number | null;
}> => {
  let lead = ctx.lead || null;
  let ticket = ctx.ticket || null;
  let contactId =
    ctx.contactId ||
    lead?.contactId ||
    ctx.activity?.contactId ||
    ticket?.contactId ||
    null;

  if (!lead && ctx.activity?.leadId) {
    lead = await LeadSale.findOne({
      where: { id: ctx.activity.leadId, companyId: ctx.companyId }
    });
    if (lead && !contactId) contactId = lead.contactId;
  }

  if (!lead && contactId) {
    lead = await LeadSale.findOne({
      where: { companyId: ctx.companyId, contactId },
      order: [["id", "DESC"]]
    });
  }

  if (!ticket && contactId) {
    ticket = await Ticket.findOne({
      where: { companyId: ctx.companyId, contactId },
      order: [["updatedAt", "DESC"]]
    });
  }

  return { lead, ticket, contactId };
};

const executeRuleAction = async (
  rule: CrmAutomationRule,
  ctx: EvaluateEventInput
): Promise<void> => {
  const cfg = rule.actionConfig || {};
  const { lead, ticket, contactId } = await resolveLeadAndTicket(ctx);

  if (rule.actionType === "move_stage" && lead) {
    const patch: Record<string, any> = {};
    if (cfg.pipelineId) patch.pipelineId = Number(cfg.pipelineId);
    if (cfg.stageKey) patch.status = String(cfg.stageKey);
    if (Object.keys(patch).length > 0) {
      await lead.update(patch);
    }
    return;
  }

  if (rule.actionType === "assign_responsible" && lead && cfg.responsibleId) {
    await lead.update({ responsibleId: Number(cfg.responsibleId) });
    return;
  }

  if (rule.actionType === "create_task") {
    await Activity.create({
      companyId: ctx.companyId,
      title: String(cfg.title || `Tarefa: ${lead?.name || "Oportunidade"}`),
      description: String(cfg.description || `Automação CRM #${rule.id}`),
      type: String(cfg.activityType || "task"),
      status: "pending",
      leadId: lead?.id || null,
      contactId: contactId || lead?.contactId || null,
      responsibleId: Number(cfg.responsibleId || lead?.responsibleId || 0) || null,
      dueDate: new Date(Date.now() + Number(cfg.dueInHours || 24) * 3600000)
    } as any);
    return;
  }

  if (rule.actionType === "send_message" && ticket && cfg.message) {
    try {
      const contact = contactId ? await Contact.findByPk(contactId) : null;
      const body = String(cfg.message)
        .replace(/\{\{\s*nome\s*\}\}/gi, contact?.name || lead?.name || "Cliente")
        .replace(/\{\{\s*valor\s*\}\}/gi, String(lead?.value || 0));
      if (ticket.channel === "whatsapp") {
        const SendWhatsAppMessage = (await import("../WbotServices/SendWhatsAppMessage")).default;
        await SendWhatsAppMessage({ body, ticket });
      } else if (ticket.channel === "whatsapp_oficial") {
        const SendWhatsAppOficialMessage = (
          await import("../WhatsAppOficial/SendWhatsAppOficialMessage")
        ).default;
        await SendWhatsAppOficialMessage({
          body,
          ticket,
          quotedMsg: null,
          type: "text",
          media: null
        });
      }
    } catch {
      /* non-blocking */
    }
    return;
  }

  if (rule.actionType === "trigger_webhook" && cfg.url) {
    const axios = (await import("axios")).default;
    await axios({
      method: (cfg.method || "POST") as any,
      url: String(cfg.url),
      data: {
        event: ctx.triggerType,
        ruleId: rule.id,
        companyId: ctx.companyId,
        leadSale: lead ? lead.toJSON() : null,
        contactId
      },
      timeout: 10000
    });
    return;
  }

  if (rule.actionType === "enroll_cadence" && cfg.cadenceId) {
    const { enrollLeadInCadence } = await import("../CrmProServices/CadenceAndRecoveryService");
    await enrollLeadInCadence({
      companyId: ctx.companyId,
      cadenceId: Number(cfg.cadenceId),
      leadSaleId: lead?.id || null,
      contactId: contactId || lead?.contactId || null
    });
    return;
  }

  if (rule.actionType === "add_tag" && cfg.tagId) {
    const tag = await Tag.findOne({
      where: { id: Number(cfg.tagId), companyId: ctx.companyId }
    });
    if (tag) {
      if (contactId) {
        const exists = await ContactTag.findOne({
          where: { contactId, tagId: tag.id }
        });
        if (!exists) await ContactTag.create({ contactId, tagId: tag.id });
      }
      if (ticket) {
        const existsT = await TicketTag.findOne({
          where: { ticketId: ticket.id, tagId: tag.id }
        });
        if (!existsT) await TicketTag.create({ ticketId: ticket.id, tagId: tag.id });
      }
    }
    return;
  }

  if (rule.actionType === "transfer_ticket_queue" && ticket && cfg.queueId) {
    const targetQueueId = Number(cfg.queueId);
    await UpdateTicketService({
      ticketData: {
        status: "pending",
        queueId: targetQueueId,
        userId: cfg.keepUser ? ticket.userId : null,
        isTransfered: true,
        isBot: false,
        useIntegration: false,
        flowWebhook: false
      } as any,
      ticketId: ticket.id,
      companyId: ctx.companyId
    });
    await CreateLogTicketService({
      ticketId: ticket.id,
      type: "queue",
      queueId: targetQueueId
    });
    return;
  }

  if (rule.actionType === "trigger_flow" && ticket && cfg.flowId) {
    const flow = await FlowBuilderModel.findOne({
      where: { id: Number(cfg.flowId), company_id: ctx.companyId, active: true }
    });
    const whatsapp = ticket.whatsappId
      ? await Whatsapp.findByPk(ticket.whatsappId)
      : null;
    if (!flow || !whatsapp) return;

    const flowJson: any =
      typeof flow.flow === "string" ? JSON.parse(flow.flow) : flow.flow || {};
    const nodes = Array.isArray(flowJson.nodes) ? flowJson.nodes : [];
    const connections = Array.isArray(flowJson.connections)
      ? flowJson.connections
      : [];
    const startNode = nodes.find((n: any) => n.type === "start") || nodes[0];
    if (!startNode) return;

    const contact = contactId ? await Contact.findByPk(contactId) : null;
    await ActionsWebhookService(
      whatsapp.id,
      flow.id,
      ctx.companyId,
      nodes,
      connections,
      startNode.id,
      null,
      { idFlow: flow.id, inputs: [], keysFull: [] },
      `crm-auto-${rule.id}-${ticket.id}`,
      "",
      ticket.id,
      {
        number: contact?.number || "",
        name: contact?.name || "",
        email: contact?.email || ""
      }
    );
  }
};

export const evaluateCrmAutomationsForEvent = async (
  ctx: EvaluateEventInput
): Promise<void> => {
  try {
    const rules = await CrmAutomationRule.findAll({
      where: {
        companyId: ctx.companyId,
        triggerType: ctx.triggerType,
        active: true
      }
    });

    for (const rule of rules) {
      if (!matchesTriggerConfig(rule, ctx)) continue;
      try {
        await executeRuleAction(rule, ctx);
        await appendCrmAutomationLog(ctx.companyId, {
          ruleId: rule.id,
          ruleName: rule.name,
          triggerType: ctx.triggerType,
          actionType: rule.actionType,
          status: "ok"
        });
        logger.info(
          `[CRM AUTO] Regra #${rule.id} (${rule.name}) executada para ${ctx.triggerType}`
        );
      } catch (ruleErr: any) {
        await appendCrmAutomationLog(ctx.companyId, {
          ruleId: rule.id,
          ruleName: rule.name,
          triggerType: ctx.triggerType,
          actionType: rule.actionType,
          status: "error",
          detail: ruleErr?.message || String(ruleErr)
        });
        logger.warn(
          `[CRM AUTO] Falha na regra #${rule.id}: ${ruleErr?.message || ruleErr}`
        );
      }
    }
  } catch (err: any) {
    // Tabela pode ainda não estar migrada em alguns ambientes
    logger.warn(`[CRM AUTO] Avaliação ignorada: ${err?.message || err}`);
  }
};

export const runTimedCrmAutomationsJob = async (
  companyIdFilter?: number
): Promise<{ rulesEvaluated: number; executedCount: number }> => {
  let rulesEvaluated = 0;
  let executedCount = 0;
  try {
    const whereRule: any = {
      active: true,
      triggerType: { [Op.in]: ["time_in_stage", "time_without_activity"] }
    };
    if (companyIdFilter) whereRule.companyId = Number(companyIdFilter);

    const rules = await CrmAutomationRule.findAll({ where: whereRule });
    rulesEvaluated = rules.length;

    for (const rule of rules) {
      const cfg = rule.triggerConfig || {};
      const minutes = Number(cfg.minutes || 0);
      const hours = Number(cfg.hours || 0);
      const cutoff =
        minutes > 0
          ? subMinutes(new Date(), minutes)
          : subHours(new Date(), hours > 0 ? hours : 24);

      const whereLead: any = {
        companyId: rule.companyId,
        updatedAt: { [Op.lte]: cutoff }
      };
      if (cfg.pipelineId) whereLead.pipelineId = Number(cfg.pipelineId);
      if (cfg.stageKey) whereLead.status = String(cfg.stageKey);

      const leads = await LeadSale.findAll({ where: whereLead, limit: 50 });
      for (const lead of leads) {
        if (rule.triggerType === "time_without_activity") {
          const recentActivity = await Activity.findOne({
            where: {
              companyId: rule.companyId,
              leadId: lead.id,
              updatedAt: { [Op.gt]: cutoff }
            }
          });
          if (recentActivity) continue;
        }

        await executeRuleAction(rule, {
          companyId: rule.companyId,
          triggerType: rule.triggerType as CrmAutomationTriggerType,
          lead
        });
        executedCount += 1;
        await appendCrmAutomationLog(rule.companyId, {
          ruleId: rule.id,
          ruleName: rule.name,
          triggerType: rule.triggerType,
          actionType: rule.actionType,
          status: "ok",
          detail: `Lead #${lead.id}`
        });
      }
    }
  } catch (err: any) {
    logger.warn(`[CRM AUTO TIMED] Execução ignorada: ${err?.message || err}`);
  }
  return { rulesEvaluated, executedCount };
};
