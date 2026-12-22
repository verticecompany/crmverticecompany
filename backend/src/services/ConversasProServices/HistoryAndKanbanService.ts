import { Op } from "sequelize";
import Ticket from "../../models/Ticket";
import Contact from "../../models/Contact";
import ContactCustomField from "../../models/ContactCustomField";
import ContactTag from "../../models/ContactTag";
import Tag from "../../models/Tag";
import TicketTag from "../../models/TicketTag";
import User from "../../models/User";
import Queue from "../../models/Queue";
import Whatsapp from "../../models/Whatsapp";
import Message from "../../models/Message";
import LeadSale from "../../models/LeadSale";
import Schedule from "../../models/Schedule";
import Activity from "../../models/Activity";
import TicketNote from "../../models/TicketNote";
import CallHistory from "../../models/CallHistory";
import ConversationKanbanConfig from "../../models/ConversationKanbanConfig";
import { analyzeTicketSentimentAndMemory } from "./SlaAndMetricsService";

export async function searchConversationHistory(
  companyId: number,
  filters?: {
    protocol?: string;
    messageSearch?: string;
    contactSearch?: string;
    status?: string;
    channel?: string;
    queueId?: number;
    userId?: number;
    sentiment?: string;
    slaBreached?: string;
    dateFrom?: string;
    dateTo?: string;
    page?: number;
    limit?: number;
  }
) {
  const page = Math.max(1, Number(filters?.page || 1));
  const limit = Math.min(200, Math.max(1, Number(filters?.limit || 50)));
  const offset = (page - 1) * limit;

  const where: any = { companyId };
  if (filters?.protocol) {
    where.protocol = { [Op.iLike]: `%${String(filters.protocol).trim()}%` };
  }
  if (filters?.status) where.status = String(filters.status);
  if (filters?.channel) where.channel = String(filters.channel);
  if (filters?.queueId) where.queueId = Number(filters.queueId);
  if (filters?.userId) where.userId = Number(filters.userId);
  if (filters?.sentiment) where.sentiment = String(filters.sentiment);
  if (filters?.slaBreached === "true") where.slaBreached = true;
  if (filters?.slaBreached === "false") where.slaBreached = false;

  if (filters?.dateFrom || filters?.dateTo) {
    where.createdAt = {};
    if (filters.dateFrom) where.createdAt[Op.gte] = new Date(`${filters.dateFrom}T00:00:00`);
    if (filters.dateTo) where.createdAt[Op.lte] = new Date(`${filters.dateTo}T23:59:59`);
  }

  if (filters?.messageSearch) {
    const q = String(filters.messageSearch).trim();
    const matchedMsgs = await Message.findAll({
      where: {
        companyId,
        body: { [Op.iLike]: `%${q}%` }
      },
      attributes: ["ticketId"],
      limit: 500
    });
    const matchedIds = Array.from(new Set(matchedMsgs.map((m) => Number(m.ticketId))));
    if (matchedIds.length === 0) {
      return { total: 0, page, limit, records: [] };
    }
    where.id = { [Op.in]: matchedIds };
  }

  const contactWhere: any = {};
  if (filters?.contactSearch) {
    const cs = String(filters.contactSearch).trim();
    contactWhere[Op.or] = [
      { name: { [Op.iLike]: `%${cs}%` } },
      { number: { [Op.iLike]: `%${cs}%` } },
      { email: { [Op.iLike]: `%${cs}%` } }
    ];
  }

  const { count, rows } = await Ticket.findAndCountAll({
    where,
    include: [
      {
        model: Contact,
        as: "contact",
        attributes: ["id", "name", "number", "email"],
        ...(Object.keys(contactWhere).length ? { where: contactWhere, required: true } : {})
      },
      { model: User, as: "user", attributes: ["id", "name"] },
      { model: Queue, as: "queue", attributes: ["id", "name", "color"] },
      { model: Whatsapp, as: "whatsapp", attributes: ["id", "name", "channel"] }
    ],
    order: [["updatedAt", "DESC"]],
    limit,
    offset
  });

  return {
    total: count,
    page,
    limit,
    records: rows.map((t: any) => ({
      ...t.toJSON(),
      protocol: t.protocol || `VRT-${String(t.id).padStart(6, "0")}`
    }))
  };
}

export async function getContactFullPanel(ticketId: number, companyId: number) {
  const ticket = await Ticket.findOne({
    where: { id: ticketId, companyId },
    include: [
      {
        model: Contact,
        as: "contact",
        include: [
          { model: ContactCustomField, as: "extraInfo" },
          { model: Tag, as: "tags" }
        ]
      },
      { model: User, as: "user", attributes: ["id", "name", "email", "presenceStatus"] },
      { model: Queue, as: "queue", attributes: ["id", "name", "color"] }
    ]
  });

  if (!ticket) throw new Error("Atendimento não encontrado.");

  const contactId = ticket.contactId;
  const cleanPhone = String(ticket.contact?.number || "").replace(/\D/g, "");

  const [opportunities, schedules, activities, recentTickets, notes] = await Promise.all([
    LeadSale.findAll({
      where: {
        companyId,
        [Op.or]: [
          ...(contactId ? [{ contactId }] : []),
          ...(cleanPhone.length >= 8 ? [{ phone: { [Op.like]: `%${cleanPhone.slice(-8)}` } }] : [])
        ]
      },
      order: [["updatedAt", "DESC"]],
      limit: 15
    }),
    contactId
      ? Schedule.findAll({
          where: { companyId, contactId },
          order: [["sendAt", "DESC"]],
          limit: 15
        })
      : Promise.resolve([]),
    contactId
      ? Activity.findAll({
          where: {
            companyId,
            ...(ticket.contact?.name
              ? {
                  [Op.or]: [
                    { title: { [Op.iLike]: `%${ticket.contact.name}%` } },
                    { description: { [Op.iLike]: `%${ticket.contact.name}%` } }
                  ]
                }
              : {})
          },
          order: [["createdAt", "DESC"]],
          limit: 10
        }).catch(() => [])
      : Promise.resolve([]),
    contactId
      ? Ticket.findAll({
          where: { companyId, contactId },
          include: [
            { model: Queue, as: "queue", attributes: ["id", "name"] },
            { model: User, as: "user", attributes: ["id", "name"] }
          ],
          order: [["createdAt", "DESC"]],
          limit: 15
        })
      : Promise.resolve([]),
    TicketNote.findAll({
      where: { ticketId: ticket.id },
      include: [{ model: User, as: "user", attributes: ["id", "name"] }],
      order: [["createdAt", "DESC"]],
      limit: 20
    })
  ]);

  if (!ticket.sentiment) {
    await analyzeTicketSentimentAndMemory(ticket.id, companyId).catch(() => {});
    await ticket.reload();
  }

  return {
    ticket: {
      id: ticket.id,
      protocol: (ticket as any).protocol || `VRT-${String(ticket.id).padStart(6, "0")}`,
      status: ticket.status,
      priority: (ticket as any).priority || "medium",
      sentiment: (ticket as any).sentiment || ticket.contact?.sentiment || "neutral",
      sentimentScore: (ticket as any).sentimentScore ?? 0.5,
      aiSummary: (ticket as any).aiSummary || null,
      slaBreached: Boolean((ticket as any).slaBreached),
      firstResponseSeconds: (ticket as any).firstResponseSeconds ?? null
    },
    contact: ticket.contact,
    customFields: (ticket.contact as any)?.extraInfo || [],
    tags: (ticket.contact as any)?.tags || [],
    aiMemory: Array.isArray((ticket.contact as any)?.aiMemory) ? (ticket.contact as any).aiMemory : [],
    opportunities,
    schedules,
    activities,
    recentTickets: recentTickets.map((rt: any) => ({
      id: rt.id,
      protocol: rt.protocol || `VRT-${String(rt.id).padStart(6, "0")}`,
      status: rt.status,
      queueName: rt.queue?.name || "Sem fila",
      userName: rt.user?.name || "—",
      sentiment: rt.sentiment || "neutral",
      createdAt: rt.createdAt
    })),
    notes
  };
}

export async function getKanbanBoard(
  companyId: number,
  userId: number,
  groupByParam?: string
) {
  let config = await ConversationKanbanConfig.findOne({
    where: {
      companyId,
      [Op.or]: [{ userId }, { userId: null }]
    },
    order: [["userId", "DESC"]]
  });

  const groupBy = groupByParam || config?.groupBy || "status";

  let columns: Array<{ key: string; label: string; color?: string; visible?: boolean }> = [];
  if (config && config.groupBy === groupBy && Array.isArray(config.columns) && config.columns.length > 0) {
    columns = config.columns;
  } else if (groupBy === "queue") {
    const queues = await Queue.findAll({ where: { companyId }, order: [["orderQueue", "ASC"], ["name", "ASC"]] });
    columns = [
      { key: "unassigned", label: "Sem departamento", color: "#64748b", visible: true },
      ...queues.map((q) => ({ key: String(q.id), label: q.name, color: q.color || "#3b82f6", visible: true }))
    ];
  } else if (groupBy === "tag") {
    const tags = await Tag.findAll({ where: { companyId }, order: [["name", "ASC"]] });
    columns = [
      { key: "untagged", label: "Sem etiqueta", color: "#64748b", visible: true },
      ...tags.map((t) => ({ key: String(t.id), label: t.name, color: t.color || "#6366f1", visible: true }))
    ];
  } else {
    columns = [
      { key: "pending", label: "Aguardando", color: "#f59e0b", visible: true },
      { key: "chatbot", label: "No Bot / IA", color: "#8b5cf6", visible: true },
      { key: "open", label: "Em Atendimento", color: "#3b82f6", visible: true },
      { key: "closed", label: "Finalizados (hoje)", color: "#10b981", visible: true }
    ];
  }

  const startOfDay = new Date();
  startOfDay.setHours(0, 0, 0, 0);

  const tickets = await Ticket.findAll({
    where: {
      companyId,
      [Op.or]: [
        { status: { [Op.in]: ["open", "pending", "chatbot", "lgpd"] } },
        { status: "closed", updatedAt: { [Op.gte]: startOfDay } }
      ]
    },
    include: [
      { model: Contact, as: "contact", attributes: ["id", "name", "number", "profilePicUrl", "sentiment"] },
      { model: User, as: "user", attributes: ["id", "name"] },
      { model: Queue, as: "queue", attributes: ["id", "name", "color"] },
      { model: Tag, as: "tags", attributes: ["id", "name", "color"] }
    ],
    order: [["updatedAt", "DESC"]],
    limit: 300
  });

  const lanes = columns
    .filter((c) => c.visible !== false)
    .map((col) => {
      const items = tickets.filter((t: any) => {
        if (groupBy === "queue") {
          return col.key === "unassigned" ? !t.queueId : String(t.queueId) === String(col.key);
        }
        if (groupBy === "tag") {
          const tTags = Array.isArray(t.tags) ? t.tags : [];
          return col.key === "untagged"
            ? tTags.length === 0
            : tTags.some((tg: any) => String(tg.id) === String(col.key));
        }
        if (col.key === "chatbot") return t.status === "chatbot" || t.isBot;
        return t.status === col.key && !(col.key !== "closed" && t.isBot && columns.some((c) => c.key === "chatbot"));
      });
      return { ...col, items };
    });

  return { groupBy, columns, lanes };
}

export async function saveKanbanConfig(
  companyId: number,
  userId: number,
  payload: { groupBy: string; columns: any[]; global?: boolean }
) {
  const targetUserId = payload.global ? null : userId;
  const existing = await ConversationKanbanConfig.findOne({
    where: { companyId, userId: targetUserId }
  });
  if (existing) {
    await existing.update({
      groupBy: payload.groupBy,
      columns: payload.columns
    });
    return existing;
  }
  return ConversationKanbanConfig.create({
    companyId,
    userId: targetUserId,
    groupBy: payload.groupBy,
    columns: payload.columns
  } as any);
}

export async function moveKanbanConversation(params: {
  companyId: number;
  ticketId: number;
  groupBy: string;
  targetKey: string;
}) {
  const ticket = await Ticket.findOne({
    where: { id: params.ticketId, companyId: params.companyId }
  });
  if (!ticket) throw new Error("Conversa não encontrada.");

  if (params.groupBy === "queue") {
    await ticket.update({
      queueId: params.targetKey === "unassigned" ? null : Number(params.targetKey)
    });
  } else if (params.groupBy === "tag") {
    if (params.targetKey !== "untagged") {
      await TicketTag.destroy({ where: { ticketId: ticket.id } });
      await TicketTag.create({ ticketId: ticket.id, tagId: Number(params.targetKey) } as any);
    }
  } else {
    const isBot = params.targetKey === "chatbot";
    await ticket.update({
      status: params.targetKey === "chatbot" ? "pending" : params.targetKey,
      isBot
    });
  }

  return ticket;
}

export async function getCallsSupervision(
  companyId: number,
  filters?: { since?: string; until?: string; userId?: number }
) {
  const where: any = { company_id: companyId };
  if (filters?.userId) where.user_id = Number(filters.userId);
  if (filters?.since || filters?.until) {
    where.createdAt = {};
    if (filters.since) where.createdAt[Op.gte] = new Date(`${filters.since}T00:00:00`);
    if (filters.until) where.createdAt[Op.lte] = new Date(`${filters.until}T23:59:59`);
  }

  const rows = await CallHistory.findAll({
    where,
    include: [{ model: User, attributes: ["id", "name"] }],
    order: [["createdAt", "DESC"]],
    limit: 150
  });

  return rows;
}
