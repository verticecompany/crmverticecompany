import { Op } from "sequelize";
import CrmFollowUpCadence from "../../models/CrmFollowUpCadence";
import CrmCadenceEnrollment from "../../models/CrmCadenceEnrollment";
import CrmRecoveryCampaign from "../../models/CrmRecoveryCampaign";
import LeadSale from "../../models/LeadSale";
import Contact from "../../models/Contact";
import Ticket from "../../models/Ticket";
import Message from "../../models/Message";
import Tag from "../../models/Tag";
import ContactTag from "../../models/ContactTag";
import Activity from "../../models/Activity";
import Whatsapp from "../../models/Whatsapp";
import GetDefaultWhatsApp from "../../helpers/GetDefaultWhatsApp";
import FindOrCreateTicketService from "../TicketServices/FindOrCreateTicketService";
import SendWhatsAppMessage from "../WbotServices/SendWhatsAppMessage";
import SendWhatsAppOficialMessage from "../WhatsAppOficial/SendWhatsAppOficialMessage";
import { getMetaWhatsAppSessionInfo } from "../WhatsAppOficial/getMetaWhatsAppSessionInfo";
import { SendMail } from "../../helpers/SendMail";
import logger from "../../utils/logger";

function interpolateCrmText(tpl: string, vars: Record<string, any>): string {
  return String(tpl || "").replace(/\{\{\s*([a-zA-Z0-9_.]+)\s*\}\}|\{([a-zA-Z0-9_.]+)\}/g, (_m, a, b) => {
    const key = a || b;
    const val = vars[key];
    return val != null ? String(val) : "";
  });
}

function isWithinDefaultBusinessHours(date = new Date()): boolean {
  const day = date.getDay();
  const hr = date.getHours();
  return day >= 1 && day <= 6 && hr >= 8 && hr < 20;
}

export async function enrollLeadInCadence(params: {
  companyId: number;
  cadenceId: number;
  leadSaleId?: number | null;
  contactId?: number | null;
}): Promise<CrmCadenceEnrollment> {
  const cadence = await CrmFollowUpCadence.findOne({
    where: { id: params.cadenceId, companyId: params.companyId, active: true }
  });
  if (!cadence) throw new Error("Cadência de follow-up não encontrada ou inativa.");

  const existing = await CrmCadenceEnrollment.findOne({
    where: {
      companyId: params.companyId,
      cadenceId: cadence.id,
      leadSaleId: params.leadSaleId ?? null,
      status: "active"
    }
  });
  if (existing) return existing;

  const firstStep = Array.isArray(cadence.steps) && cadence.steps[0] ? cadence.steps[0] : null;
  const delayHours = Number(firstStep?.delayHours ?? cadence.triggerNoReplyHours ?? 24);

  return CrmCadenceEnrollment.create({
    companyId: params.companyId,
    cadenceId: cadence.id,
    leadSaleId: params.leadSaleId ?? null,
    contactId: params.contactId ?? null,
    status: "active",
    currentStepIndex: 0,
    sendsToday: 0,
    nextRunAt: new Date(Date.now() + Math.max(0, delayHours) * 3600000),
    enrolledAt: new Date()
  } as any);
}

export async function enrollLeadInMatchingCadences(lead: LeadSale): Promise<void> {
  try {
    const cadences = await CrmFollowUpCadence.findAll({
      where: {
        companyId: lead.companyId,
        active: true
      }
    });

    for (const cad of cadences) {
      if (cad.pipelineId && Number(cad.pipelineId) !== Number(lead.pipelineId)) continue;
      if (cad.stageKey && String(cad.stageKey).toLowerCase() !== String(lead.status || "").toLowerCase()) {
        continue;
      }
      await enrollLeadInCadence({
        companyId: lead.companyId,
        cadenceId: cad.id,
        leadSaleId: lead.id,
        contactId: lead.contactId || null
      }).catch(() => {});
    }
  } catch {
    /* non-blocking */
  }
}

export async function stopCadencesOnContactReply(contactId: number, companyId: number): Promise<void> {
  try {
    const enrollments = await CrmCadenceEnrollment.findAll({
      where: {
        companyId,
        contactId,
        status: "active"
      },
      include: [{ model: CrmFollowUpCadence, as: "cadence" }]
    });

    for (const enr of enrollments) {
      if (enr.cadence?.stopOnReply !== false) {
        await enr.update({
          status: "stopped_replied",
          stoppedAt: new Date(),
          stopReason: "contact_replied"
        });
      }
    }
  } catch {
    /* non-blocking */
  }
}

async function dispatchWhatsAppOrChannelMessage(params: {
  companyId: number;
  contact: Contact;
  body: string;
  userId?: number | null;
}): Promise<boolean> {
  let ticket = await Ticket.findOne({
    where: { companyId: params.companyId, contactId: params.contact.id },
    order: [["updatedAt", "DESC"]]
  });

  const whatsapp =
    (ticket?.whatsappId ? await Whatsapp.findByPk(ticket.whatsappId) : null) ||
    (await GetDefaultWhatsApp(params.companyId).catch(() => null));

  if (!whatsapp) return false;

  if (!ticket) {
    ticket = await FindOrCreateTicketService(
      params.contact,
      whatsapp,
      0,
      params.companyId,
      null,
      params.userId ?? null,
      undefined,
      whatsapp.channel || "whatsapp"
    );
  }

  if (whatsapp.channel === "whatsapp_oficial") {
    const session = await getMetaWhatsAppSessionInfo(ticket.id, params.companyId);
    if (session.within24h) {
      await SendWhatsAppOficialMessage({
        body: params.body,
        ticket,
        quotedMsg: null,
        type: "text",
        media: null
      });
      return true;
    }
    return false;
  }

  if (whatsapp.channel === "whatsapp") {
    await SendWhatsAppMessage({ body: params.body, ticket });
    return true;
  }

  return false;
}

export async function processDueCadenceSteps(companyIdFilter?: number): Promise<{
  processed: number;
  executed: number;
  stopped: number;
}> {
  const now = new Date();
  const todayStr = now.toISOString().slice(0, 10);

  const where: any = {
    status: "active",
    [Op.or]: [{ nextRunAt: null }, { nextRunAt: { [Op.lte]: now } }]
  };
  if (companyIdFilter) where.companyId = companyIdFilter;

  const enrollments = await CrmCadenceEnrollment.findAll({
    where,
    include: [
      { model: CrmFollowUpCadence, as: "cadence" },
      { model: LeadSale, as: "leadSale" },
      { model: Contact, as: "contact" }
    ],
    limit: 100
  });

  let processed = 0;
  let executed = 0;
  let stopped = 0;

  for (const enr of enrollments) {
    processed++;
    const cad = enr.cadence;
    if (!cad || !cad.active) {
      await enr.update({ status: "cancelled", stoppedAt: now, stopReason: "cadence_inactive" });
      stopped++;
      continue;
    }

    if (cad.respectBusinessHours && !isWithinDefaultBusinessHours(now)) {
      continue;
    }

    const steps = Array.isArray(cad.steps) ? cad.steps : [];
    const step = steps[enr.currentStepIndex];
    if (!step) {
      await enr.update({ status: "completed", stoppedAt: now, stopReason: "all_steps_done" });
      continue;
    }

    // Check anti-spam daily limit per lead
    const sendsToday = enr.lastSentDate === todayStr ? Number(enr.sendsToday || 0) : 0;
    if (sendsToday >= Number(cad.dailyMaxSendsPerLead || 2)) {
      await enr.update({
        sendsToday,
        lastSentDate: todayStr,
        nextRunAt: new Date(now.getTime() + 12 * 3600000)
      });
      continue;
    }

    const contact =
      enr.contact ||
      (enr.leadSale?.contactId ? await Contact.findByPk(enr.leadSale.contactId) : null);

    // Stop if contact replied since enrollment
    if (cad.stopOnReply && contact) {
      const inboundReply = await Message.findOne({
        where: {
          companyId: enr.companyId,
          contactId: contact.id,
          fromMe: false,
          createdAt: { [Op.gt]: enr.enrolledAt }
        }
      });
      if (inboundReply) {
        await enr.update({
          status: "stopped_replied",
          stoppedAt: now,
          stopReason: "contact_replied"
        });
        stopped++;
        continue;
      }
    }

    const vars = {
      nome: contact?.name || enr.leadSale?.name || "Cliente",
      name: contact?.name || enr.leadSale?.name || "Cliente",
      empresa: enr.leadSale?.companyName || "",
      valor: enr.leadSale?.value || 0,
      email: contact?.email || enr.leadSale?.email || "",
      telefone: contact?.number || enr.leadSale?.phone || ""
    };

    const renderedBody = interpolateCrmText(step.content, vars);

    try {
      if (step.channel === "whatsapp" && contact) {
        await dispatchWhatsAppOrChannelMessage({
          companyId: enr.companyId,
          contact,
          body: renderedBody,
          userId: enr.leadSale?.responsibleId
        });
      } else if (step.channel === "email") {
        const toEmail = contact?.email || enr.leadSale?.email;
        if (toEmail && toEmail.includes("@")) {
          await SendMail({
            to: toEmail,
            subject: interpolateCrmText(step.subject || cad.name, vars),
            text: renderedBody,
            html: `<p>${renderedBody.replace(/\n/g, "<br/>")}</p>`
          });
        }
      } else if (step.channel === "task" || step.channel === "call") {
        await Activity.create({
          companyId: enr.companyId,
          title:
            step.channel === "call"
              ? `Ligação follow-up: ${vars.nome}`
              : step.subject || `Follow-up: ${cad.name}`,
          description: renderedBody,
          type: step.channel === "call" ? "call" : "task",
          status: "pending",
          leadId: enr.leadSaleId,
          contactId: contact?.id || enr.contactId,
          responsibleId: enr.leadSale?.responsibleId || null,
          dueDate: now
        } as any);
      }

      const nextIndex = enr.currentStepIndex + 1;
      const nextStep = steps[nextIndex];
      await enr.update({
        currentStepIndex: nextIndex,
        sendsToday: sendsToday + 1,
        lastSentDate: todayStr,
        status: nextStep ? "active" : "completed",
        stoppedAt: nextStep ? null : now,
        stopReason: nextStep ? null : "completed",
        nextRunAt: nextStep
          ? new Date(now.getTime() + Math.max(1, Number(nextStep.delayHours || 24)) * 3600000)
          : null
      });
      executed++;
    } catch (err) {
      logger.warn("[CRM PRO CADENCE] Step execution failed:", err);
    }
  }

  return { processed, executed, stopped };
}

export async function runRecoveryCampaign(
  campaignId: number,
  companyId: number
): Promise<{ matchedCount: number; sentCount: number; skipped24h: number }> {
  const campaign = await CrmRecoveryCampaign.findOne({
    where: { id: campaignId, companyId }
  });
  if (!campaign) throw new Error("Campanha de recuperação não encontrada.");

  const now = new Date();
  const todayStr = now.toISOString().slice(0, 10);
  const currentSendsToday = campaign.lastRunDate === todayStr ? Number(campaign.sendsToday || 0) : 0;
  const remainingQuota = Math.max(0, Number(campaign.dailyLimit || 50) - currentSendsToday);

  if (remainingQuota === 0) {
    return { matchedCount: 0, sentCount: 0, skipped24h: 0 };
  }

  const cutoff = new Date(now.getTime() - Number(campaign.inactivityDays || 7) * 24 * 3600000);
  const ticketWhere: any = {
    companyId,
    status: { [Op.in]: ["open", "pending"] },
    updatedAt: { [Op.lte]: cutoff }
  };
  if (Array.isArray(campaign.queueIds) && campaign.queueIds.length > 0) {
    ticketWhere.queueId = { [Op.in]: campaign.queueIds.map(Number) };
  }

  const tickets = await Ticket.findAll({
    where: ticketWhere,
    include: [{ model: Contact, as: "contact" }],
    order: [["updatedAt", "ASC"]],
    limit: remainingQuota * 2
  });

  const requiredTags = Array.isArray(campaign.tagNames)
    ? campaign.tagNames.map((s) => String(s).trim().toLowerCase()).filter(Boolean)
    : [];

  let sentCount = 0;
  let skipped24h = 0;

  for (const ticket of tickets) {
    if (sentCount >= remainingQuota) break;
    if (!ticket.contact) continue;

    if (requiredTags.length > 0) {
      const cTags = await ContactTag.findAll({
        where: { contactId: ticket.contact.id },
        include: [{ model: Tag, as: "tag" }]
      }).catch(() => []);
      const names = cTags.map((ct: any) => String(ct.tag?.name || "").toLowerCase());
      const hasAny = requiredTags.some((reqT) => names.includes(reqT));
      if (!hasAny) continue;
    }

    if (ticket.channel === "whatsapp_oficial" && campaign.respectWindow24h) {
      const session = await getMetaWhatsAppSessionInfo(ticket.id, companyId);
      if (!session.within24h) {
        skipped24h++;
        continue;
      }
    }

    const body = interpolateCrmText(campaign.messageTemplate, {
      nome: ticket.contact.name || "Cliente",
      name: ticket.contact.name || "Cliente",
      protocolo: (ticket as any).protocol || `#${ticket.id}`
    });

    try {
      if (ticket.channel === "whatsapp") {
        await SendWhatsAppMessage({ body, ticket });
        sentCount++;
      } else if (ticket.channel === "whatsapp_oficial") {
        await SendWhatsAppOficialMessage({
          body,
          ticket,
          quotedMsg: null,
          type: "text",
          media: null
        });
        sentCount++;
      }
    } catch {
      /* continue */
    }
  }

  await campaign.update({
    sendsToday: currentSendsToday + sentCount,
    lastRunDate: todayStr,
    totalSent: Number(campaign.totalSent || 0) + sentCount
  });

  return { matchedCount: tickets.length, sentCount, skipped24h };
}
