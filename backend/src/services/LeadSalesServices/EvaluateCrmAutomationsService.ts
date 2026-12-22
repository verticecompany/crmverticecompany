import { Op } from "sequelize";
import { subHours, subMinutes } from "date-fns";

import CrmAutomationRule from "../../models/CrmAutomationRule";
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
  | "tag_added";

interface EvaluateEventInput {
  companyId: number;
  triggerType: CrmAutomationTriggerType;
  lead?: LeadSale | null;
  activity?: Activity | null;
  ticket?: Ticket | null;
  contactId?: number | null;
  tagId?: number | null;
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
        logger.info(
          `[CRM AUTO] Regra #${rule.id} (${rule.name}) executada para ${ctx.triggerType}`
        );
      } catch (ruleErr: any) {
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

export const runTimedCrmAutomationsJob = async (): Promise<void> => {
  try {
    const rules = await CrmAutomationRule.findAll({
      where: {
        active: true,
        triggerType: { [Op.in]: ["time_in_stage", "time_without_activity"] }
      }
    });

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
      }
    }
  } catch (err: any) {
    logger.warn(`[CRM AUTO TIMED] Execução ignorada: ${err?.message || err}`);
  }
};
