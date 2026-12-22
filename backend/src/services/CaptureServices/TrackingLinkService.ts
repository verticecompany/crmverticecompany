import TrackingLink from "../../models/TrackingLink";
import Whatsapp from "../../models/Whatsapp";
import Ticket from "../../models/Ticket";
import Contact from "../../models/Contact";
import TicketTag from "../../models/TicketTag";
import ContactTag from "../../models/ContactTag";
import Tag from "../../models/Tag";
import { processCapturedLead } from "./CaptureProcessingService";
import logger from "../../utils/logger";

export function buildTrackingWhatsAppUrl(link: {
  slug: string;
  phoneNumber?: string | null;
  whatsapp?: { number?: string | null } | null;
  prefillMessage?: string | null;
  prefilledMessage?: string | null;
}): string {
  const rawPhone = String(link.phoneNumber || link.whatsapp?.number || "").replace(/\D/g, "");
  const baseText = String(link.prefillMessage ?? link.prefilledMessage ?? "").trim();
  const refTag = `[ref:${link.slug}]`;
  const textWithRef = baseText ? `${baseText} ${refTag}` : refTag;
  const encodedText = encodeURIComponent(textWithRef);
  if (rawPhone) {
    return `https://wa.me/${rawPhone}?text=${encodedText}`;
  }
  return `https://wa.me/?text=${encodedText}`;
}

export async function attributeInboundTrackingLink(params: {
  companyId: number;
  whatsappId: number;
  contact: Contact;
  ticket: Ticket;
  messageBody?: string | null;
  isFirstConversationMessage?: boolean;
}): Promise<TrackingLink | null> {
  try {
    const body = String(params.messageBody || "").trim();
    if (!body) return null;

    let matchedLink: TrackingLink | null = null;
    const refMatch = body.match(/\[ref:([a-zA-Z0-9_-]+)\]/i);
    if (refMatch?.[1]) {
      matchedLink = await TrackingLink.findOne({
        where: {
          companyId: params.companyId,
          slug: refMatch[1],
          active: true
        }
      });
    }

    if (!matchedLink) {
      const candidates = await TrackingLink.findAll({
        where: {
          companyId: params.companyId,
          active: true
        }
      });
      const normalizedBody = body.toLowerCase();
      matchedLink =
        candidates.find((c) => {
          const prefill = String(c.prefillMessage || "").trim().toLowerCase();
          return prefill.length >= 6 && normalizedBody.startsWith(prefill);
        }) || null;
    }

    if (!matchedLink) return null;

    const alreadyAttributed =
      Number((params.ticket as any)?.dataWebhook?.trackingLinkId || 0) === matchedLink.id ||
      String((params.ticket as any)?.dataWebhook?.trackingSlug || "") === matchedLink.slug;

    if (!alreadyAttributed) {
      await matchedLink.increment("conversationsCount", { by: 1 });

      const ticketUpdates: Record<string, any> = {};
      if (matchedLink.queueId && !params.ticket.queueId) {
        ticketUpdates.queueId = matchedLink.queueId;
      }
      if (matchedLink.responsibleUserId && !params.ticket.userId) {
        ticketUpdates.userId = matchedLink.responsibleUserId;
      }
      ticketUpdates.dataWebhook = {
        ...((params.ticket.dataWebhook as any) || {}),
        trackingSlug: matchedLink.slug,
        trackingLinkId: matchedLink.id,
        utmSource: matchedLink.utmSource,
        utmMedium: matchedLink.utmMedium,
        utmCampaign: matchedLink.utmCampaign
      };
      await params.ticket.update(ticketUpdates);

      const tagNames = Array.isArray(matchedLink.tagNames) ? matchedLink.tagNames : [];
      for (const rawName of tagNames) {
        const cleanName = String(rawName || "").trim();
        if (!cleanName) continue;
        const [tag] = await Tag.findOrCreate({
          where: { companyId: params.companyId, name: cleanName },
          defaults: { name: cleanName, color: "#1976d2", companyId: params.companyId, kanban: 0 } as any
        });
        await TicketTag.findOrCreate({
          where: { ticketId: params.ticket.id, tagId: tag.id },
          defaults: { ticketId: params.ticket.id, tagId: tag.id } as any
        });
        await ContactTag.findOrCreate({
          where: { contactId: params.contact.id, tagId: tag.id },
          defaults: { contactId: params.contact.id, tagId: tag.id } as any
        });
      }

      if (matchedLink.pipelineId || matchedLink.stageKey) {
        const result = await processCapturedLead({
          companyId: params.companyId,
          sourceType: "utm",
          name: params.contact.name,
          email: params.contact.email,
          phone: params.contact.number,
          origin: `UTM - ${matchedLink.name}`,
          pipelineId: matchedLink.pipelineId || undefined,
          stageKey: matchedLink.stageKey || "new",
          tagNames,
          distributionMode: matchedLink.responsibleUserId ? "fixed" : matchedLink.queueId ? "queue" : undefined,
          responsibleUserId: matchedLink.responsibleUserId || undefined,
          queueId: matchedLink.queueId || undefined,
          whatsappId: params.whatsappId || matchedLink.whatsappId || undefined,
          utmSource: matchedLink.utmSource,
          utmMedium: matchedLink.utmMedium,
          utmCampaign: matchedLink.utmCampaign,
          utmContent: matchedLink.utmContent,
          utmTerm: matchedLink.utmTerm,
          fireCapiLead: true,
          rawPayload: {
            trackingLinkId: matchedLink.id,
            trackingSlug: matchedLink.slug,
            messageBody: body
          }
        });
        if (result.leadSaleId) {
          await matchedLink.increment("leadsCount", { by: 1 });
        }
      }
    }

    return matchedLink;
  } catch (err) {
    logger.warn("[CAPTURE] attributeInboundTrackingLink failed:", err);
    return null;
  }
}

export async function resolvePublicRedirectUrl(slug: string, _extraParams?: Record<string, any>) {
  const link = await TrackingLink.findOne({
    where: { slug, active: true }
  });
  if (!link) return null;

  const whatsapp = link.whatsappId
    ? await Whatsapp.findByPk(link.whatsappId, { attributes: ["id", "name", "number"] })
    : null;

  await link.increment("clicksCount", { by: 1 });
  const url = buildTrackingWhatsAppUrl({
    slug: link.slug,
    phoneNumber: link.phoneNumber,
    whatsapp,
    prefillMessage: link.prefillMessage
  });

  return { link, redirectUrl: url };
}
