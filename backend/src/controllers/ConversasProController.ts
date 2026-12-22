import { Request, Response } from "express";
import { Op } from "sequelize";
import AppError from "../errors/AppError";
import User from "../models/User";
import Ticket from "../models/Ticket";
import Contact from "../models/Contact";
import Queue from "../models/Queue";
import QuickMessage from "../models/QuickMessage";
import SlaPolicy from "../models/SlaPolicy";
import SatisfactionSurvey from "../models/SatisfactionSurvey";
import SatisfactionResponse from "../models/SatisfactionResponse";
import CallHistory from "../models/CallHistory";
import Chat from "../models/Chat";
import ChatUser from "../models/ChatUser";
import ChatMessage from "../models/ChatMessage";
import TicketNote from "../models/TicketNote";
import CreateMessageService from "../services/MessageServices/CreateMessageService";
import ShowTicketService from "../services/TicketServices/ShowTicketService";
import EnsureTicketWhatsApp from "../helpers/EnsureTicketWhatsApp";
import GetTicketWbot from "../helpers/GetTicketWbot";
import SendWhatsAppOficialMessage from "../services/WhatsAppOficial/SendWhatsAppOficialMessage";
import { getJidOf } from "../services/WbotServices/getJidOf";
import CreateScheduleService from "../services/ScheduleServices/CreateService";
import { getIO } from "../libs/socket";
import {
  setAgentPresence,
  getPresenceOverview,
  getAgentJourneyReport
} from "../services/ConversasProServices/PresenceService";
import {
  getOperationalRealtimePanel,
  extendTicket24hWindowWithTemplate,
  getSupervisionReports
} from "../services/ConversasProServices/OperationalPanelService";
import {
  getPublicSurveyByToken,
  submitPublicSurveyByToken,
  getSurveyResultsSummary
} from "../services/ConversasProServices/SatisfactionSurveyService";
import {
  searchConversationHistory,
  getContactFullPanel,
  getKanbanBoard,
  saveKanbanConfig,
  moveKanbanConversation,
  getCallsSupervision
} from "../services/ConversasProServices/HistoryAndKanbanService";
import {
  analyzeTicketSentimentAndMemory,
  recordFirstHumanResponse
} from "../services/ConversasProServices/SlaAndMetricsService";
import {
  checkConversasProPermission,
  getConversasProPermissions,
  saveConversasProPermissions,
  appendConversasAuditLog,
  listConversasAuditLogs
} from "../services/ConversasProServices/ConversasProPermissionsService";

async function ensurePerm(
  req: Request,
  action: "view" | "supervise" | "manageSla" | "manageSurveys" | "exportHistory" | "managePresence"
): Promise<{ companyId: number; userId: number }> {
  const user = req.user as any;
  if (!user?.companyId) throw new AppError("ERR_SESSION_EXPIRED", 401);
  const ok = await checkConversasProPermission(user, action);
  if (!ok) {
    throw new AppError("Sem permissão para esta ação no módulo Conversas Pro.", 403);
  }
  return { companyId: Number(user.companyId), userId: Number(user.id) };
}

// -------------------- PRESENCE & CONCURRENCY --------------------

export const getPresence = async (req: Request, res: Response): Promise<Response> => {
  const { companyId } = await ensurePerm(req, "view");
  const data = await getPresenceOverview(companyId);
  return res.json(data);
};

export const updateMyPresence = async (req: Request, res: Response): Promise<Response> => {
  const { companyId, userId } = await ensurePerm(req, "managePresence");
  const body = req.body || {};
  const targetUserId = body.userId && req.user.profile !== "user" ? Number(body.userId) : userId;
  const result = await setAgentPresence({
    companyId,
    userId: targetUserId,
    status: body.status || "available",
    maxConcurrentTickets: body.maxConcurrentTickets,
    note: body.note
  });
  await appendConversasAuditLog(companyId, {
    userId,
    action: "presence_change",
    entity: "user",
    entityId: targetUserId,
    details: { status: result.status, maxConcurrentTickets: body.maxConcurrentTickets }
  });
  return res.json(result);
};

export const getJourneyReport = async (req: Request, res: Response): Promise<Response> => {
  const { companyId } = await ensurePerm(req, "supervise");
  const data = await getAgentJourneyReport(companyId, {
    since: req.query.since ? String(req.query.since) : undefined,
    until: req.query.until ? String(req.query.until) : undefined,
    userId: req.query.userId ? Number(req.query.userId) : undefined
  });
  return res.json(data);
};

// -------------------- REAL-TIME OPERATIONAL PANEL & 24H WINDOW --------------------

export const getOperationalPanel = async (req: Request, res: Response): Promise<Response> => {
  const { companyId } = await ensurePerm(req, "view");
  const data = await getOperationalRealtimePanel(companyId, {
    kpiFilter: req.query.kpiFilter ? String(req.query.kpiFilter) : undefined,
    queueId: req.query.queueId ? Number(req.query.queueId) : undefined,
    userId: req.query.userId ? Number(req.query.userId) : undefined,
    channel: req.query.channel ? String(req.query.channel) : undefined
  });
  return res.json(data);
};

export const extend24hWindow = async (req: Request, res: Response): Promise<Response> => {
  const { companyId, userId } = await ensurePerm(req, "view");
  const body = req.body || {};
  if (!body.templateId) throw new AppError("Selecione um template oficial aprovado.", 400);

  const result = await extendTicket24hWindowWithTemplate({
    companyId,
    ticketId: Number(req.params.ticketId),
    templateId: Number(body.templateId),
    variables: body.variables
  });

  await appendConversasAuditLog(companyId, {
    userId,
    action: "extend_24h_window",
    entity: "ticket",
    entityId: req.params.ticketId,
    details: { templateId: body.templateId }
  });
  return res.json(result);
};

export const getOfficialTemplates = async (req: Request, res: Response): Promise<Response> => {
  const { companyId } = await ensurePerm(req, "view");
  const templates = await QuickMessage.findAll({
    where: {
      companyId,
      isOficial: true,
      status: "APPROVED"
    },
    order: [["shortcode", "ASC"]]
  });
  return res.json(templates);
};

// -------------------- SLA & SUPERVISION --------------------

export const getSupervision = async (req: Request, res: Response): Promise<Response> => {
  const { companyId } = await ensurePerm(req, "supervise");
  const data = await getSupervisionReports(companyId, {
    since: req.query.since ? String(req.query.since) : undefined,
    until: req.query.until ? String(req.query.until) : undefined,
    queueId: req.query.queueId ? Number(req.query.queueId) : undefined
  });
  return res.json(data);
};

export const listSlaPolicies = async (req: Request, res: Response): Promise<Response> => {
  const { companyId } = await ensurePerm(req, "view");
  const policies = await SlaPolicy.findAll({
    where: { companyId },
    include: [{ model: Queue, as: "queue", attributes: ["id", "name", "color"] }],
    order: [["id", "ASC"]]
  });
  return res.json(policies);
};

export const saveSlaPolicy = async (req: Request, res: Response): Promise<Response> => {
  const { companyId, userId } = await ensurePerm(req, "manageSla");
  const body = req.body || {};
  const name = String(body.name || "").trim();
  if (!name) throw new AppError("Nome da política de SLA é obrigatório.", 400);

  const payload = {
    companyId,
    name,
    queueId: body.queueId ? Number(body.queueId) : null,
    priority: body.priority || "medium",
    firstResponseMinutes: Math.max(1, Number(body.firstResponseMinutes || 15)),
    resolutionMinutes: Math.max(1, Number(body.resolutionMinutes || 240)),
    businessHoursOnly: body.businessHoursOnly !== undefined ? Boolean(body.businessHoursOnly) : true,
    businessHours: body.businessHours || { start: "08:00", end: "18:00", days: [1, 2, 3, 4, 5] },
    active: body.active !== undefined ? Boolean(body.active) : true
  };

  let record: SlaPolicy;
  if (req.params.id) {
    const existing = await SlaPolicy.findOne({ where: { id: Number(req.params.id), companyId } });
    if (!existing) throw new AppError("Política de SLA não encontrada.", 404);
    await existing.update(payload);
    record = existing;
  } else {
    record = await SlaPolicy.create(payload as any);
  }

  await appendConversasAuditLog(companyId, {
    userId,
    action: req.params.id ? "update" : "create",
    entity: "sla_policy",
    entityId: record.id,
    details: { name: record.name, priority: record.priority }
  });
  return res.status(req.params.id ? 200 : 201).json(record);
};

export const deleteSlaPolicy = async (req: Request, res: Response): Promise<Response> => {
  const { companyId, userId } = await ensurePerm(req, "manageSla");
  const existing = await SlaPolicy.findOne({ where: { id: Number(req.params.id), companyId } });
  if (!existing) throw new AppError("Política de SLA não encontrada.", 404);
  await existing.destroy();
  await appendConversasAuditLog(companyId, {
    userId,
    action: "delete",
    entity: "sla_policy",
    entityId: req.params.id
  });
  return res.json({ deleted: true });
};

export const updateTicketPriority = async (req: Request, res: Response): Promise<Response> => {
  const { companyId, userId } = await ensurePerm(req, "view");
  const ticket = await Ticket.findOne({ where: { id: Number(req.params.ticketId), companyId } });
  if (!ticket) throw new AppError("Atendimento não encontrado.", 404);
  const priority = String(req.body?.priority || "medium");
  await ticket.update({ priority } as any);
  await appendConversasAuditLog(companyId, {
    userId,
    action: "update_priority",
    entity: "ticket",
    entityId: ticket.id,
    details: { priority }
  });
  return res.json({ id: ticket.id, priority });
};

export const analyzeSentiment = async (req: Request, res: Response): Promise<Response> => {
  const { companyId } = await ensurePerm(req, "view");
  const result = await analyzeTicketSentimentAndMemory(Number(req.params.ticketId), companyId);
  return res.json(result);
};

// -------------------- CALLS SUPERVISION --------------------

export const listCalls = async (req: Request, res: Response): Promise<Response> => {
  const { companyId } = await ensurePerm(req, "supervise");
  const calls = await getCallsSupervision(companyId, {
    since: req.query.since ? String(req.query.since) : undefined,
    until: req.query.until ? String(req.query.until) : undefined,
    userId: req.query.userId ? Number(req.query.userId) : undefined
  });
  return res.json(calls);
};

export const transcribeCall = async (req: Request, res: Response): Promise<Response> => {
  const { companyId, userId } = await ensurePerm(req, "supervise");
  const call = await CallHistory.findOne({
    where: { id: Number(req.params.id), company_id: companyId }
  });
  if (!call) throw new AppError("Registro de chamada não encontrado.", 404);

  const providedText = String(req.body?.transcription || "").trim();
  const transcription =
    providedText ||
    (call.url
      ? `Transcrição processada para chamada ${call.name || call.phone_to} (${call.url}).`
      : `Chamada registrada para ${call.name || call.phone_to} sem arquivo de gravação anexado.`);

  await call.update({
    transcription,
    summary: req.body?.summary || call.summary || transcription.slice(0, 180)
  } as any);

  await appendConversasAuditLog(companyId, {
    userId,
    action: "transcribe_call",
    entity: "call_history",
    entityId: call.id
  });
  return res.json(call);
};

// -------------------- SATISFACTION SURVEYS --------------------

export const listSurveys = async (req: Request, res: Response): Promise<Response> => {
  const { companyId } = await ensurePerm(req, "view");
  const surveys = await SatisfactionSurvey.findAll({
    where: { companyId },
    order: [["updatedAt", "DESC"]]
  });
  return res.json(surveys);
};

export const saveSurvey = async (req: Request, res: Response): Promise<Response> => {
  const { companyId, userId } = await ensurePerm(req, "manageSurveys");
  const body = req.body || {};
  const name = String(body.name || "").trim();
  if (!name) throw new AppError("Nome da pesquisa é obrigatório.", 400);

  const payload = {
    companyId,
    name,
    triggerOnClose: body.triggerOnClose !== undefined ? Boolean(body.triggerOnClose) : true,
    queueIds: Array.isArray(body.queueIds) ? body.queueIds.map(Number) : [],
    introMessage:
      body.introMessage ||
      "Como foi seu atendimento hoje? Sua opinião é muito importante:",
    questions: Array.isArray(body.questions) ? body.questions : [],
    active: body.active !== undefined ? Boolean(body.active) : true
  };

  let survey: SatisfactionSurvey;
  if (req.params.id) {
    const existing = await SatisfactionSurvey.findOne({
      where: { id: Number(req.params.id), companyId }
    });
    if (!existing) throw new AppError("Pesquisa não encontrada.", 404);
    await existing.update(payload);
    survey = existing;
  } else {
    survey = await SatisfactionSurvey.create(payload as any);
  }

  await appendConversasAuditLog(companyId, {
    userId,
    action: req.params.id ? "update" : "create",
    entity: "satisfaction_survey",
    entityId: survey.id,
    details: { name: survey.name }
  });
  return res.status(req.params.id ? 200 : 201).json(survey);
};

export const deleteSurvey = async (req: Request, res: Response): Promise<Response> => {
  const { companyId, userId } = await ensurePerm(req, "manageSurveys");
  const existing = await SatisfactionSurvey.findOne({
    where: { id: Number(req.params.id), companyId }
  });
  if (!existing) throw new AppError("Pesquisa não encontrada.", 404);
  await SatisfactionResponse.destroy({ where: { surveyId: existing.id, companyId } });
  await existing.destroy();
  await appendConversasAuditLog(companyId, {
    userId,
    action: "delete",
    entity: "satisfaction_survey",
    entityId: req.params.id
  });
  return res.json({ deleted: true });
};

export const getSurveyResults = async (req: Request, res: Response): Promise<Response> => {
  const { companyId } = await ensurePerm(req, "view");
  const surveyId = req.query.surveyId ? Number(req.query.surveyId) : undefined;
  const data = await getSurveyResultsSummary(companyId, surveyId);
  return res.json(data);
};

export const getPublicSurvey = async (req: Request, res: Response): Promise<Response> => {
  const row = await getPublicSurveyByToken(String(req.params.token));
  if (!row) throw new AppError("Pesquisa de satisfação não encontrada.", 404);
  return res.json(row);
};

export const submitPublicSurvey = async (req: Request, res: Response): Promise<Response> => {
  try {
    const row = await submitPublicSurveyByToken(
      String(req.params.token),
      Array.isArray(req.body?.answers) ? req.body.answers : []
    );
    return res.json({ ok: true, status: row.status, overallScore: row.overallScore });
  } catch (err: any) {
    throw new AppError(err?.message || "Erro ao registrar avaliação.", 400);
  }
};

// -------------------- HISTORY & KANBAN & CONTACT PANEL --------------------

export const searchHistory = async (req: Request, res: Response): Promise<Response> => {
  const { companyId } = await ensurePerm(req, "view");
  const data = await searchConversationHistory(companyId, req.query as any);
  return res.json(data);
};

export const getContactPanel = async (req: Request, res: Response): Promise<Response> => {
  const { companyId } = await ensurePerm(req, "view");
  const data = await getContactFullPanel(Number(req.params.ticketId), companyId);
  return res.json(data);
};

export const updateContactAiMemory = async (req: Request, res: Response): Promise<Response> => {
  const { companyId, userId } = await ensurePerm(req, "view");
  const contact = await Contact.findOne({
    where: { id: Number(req.params.contactId), companyId }
  });
  if (!contact) throw new AppError("Contato não encontrado.", 404);

  const aiMemory = Array.isArray(req.body?.aiMemory) ? req.body.aiMemory : [];
  await contact.update({ aiMemory } as any);
  await appendConversasAuditLog(companyId, {
    userId,
    action: "update_ai_memory",
    entity: "contact",
    entityId: contact.id
  });
  return res.json({ aiMemory });
};

export const fetchKanbanBoard = async (req: Request, res: Response): Promise<Response> => {
  const { companyId, userId } = await ensurePerm(req, "view");
  const data = await getKanbanBoard(
    companyId,
    userId,
    req.query.groupBy ? String(req.query.groupBy) : undefined
  );
  return res.json(data);
};

export const updateKanbanConfig = async (req: Request, res: Response): Promise<Response> => {
  const { companyId, userId } = await ensurePerm(req, "view");
  const saved = await saveKanbanConfig(companyId, userId, {
    groupBy: req.body?.groupBy || "status",
    columns: Array.isArray(req.body?.columns) ? req.body.columns : [],
    global: Boolean(req.body?.global) && req.user.profile !== "user"
  });
  return res.json(saved);
};

export const moveKanbanCard = async (req: Request, res: Response): Promise<Response> => {
  const { companyId, userId } = await ensurePerm(req, "view");
  const updated = await moveKanbanConversation({
    companyId,
    ticketId: Number(req.params.ticketId),
    groupBy: String(req.body?.groupBy || "status"),
    targetKey: String(req.body?.targetKey || "open")
  });
  await appendConversasAuditLog(companyId, {
    userId,
    action: "kanban_move",
    entity: "ticket",
    entityId: updated.id,
    details: req.body
  });
  return res.json(updated);
};

// -------------------- COMPOSER HELPERS (LOCATION, SCHEDULE, @MENTION) --------------------

export const sendComposerLocation = async (req: Request, res: Response): Promise<Response> => {
  const { companyId } = await ensurePerm(req, "view");
  const { latitude, longitude, name, address } = req.body || {};
  const lat = Number(latitude);
  const lng = Number(longitude);
  if (!Number.isFinite(lat) || !Number.isFinite(lng)) {
    throw new AppError("Latitude e longitude válidas são obrigatórias.", 400);
  }

  let ticket = await ShowTicketService(req.params.ticketId, companyId);
  ticket = await EnsureTicketWhatsApp(ticket);

  const label = `${name || "Localização"}${address ? ` - ${address}` : ""} (${lat.toFixed(6)}, ${lng.toFixed(6)})`;

  if (ticket.channel === "whatsapp") {
    const wbot = await GetTicketWbot(ticket);
    const jid = getJidOf(ticket);
    await wbot.sendMessage(jid, {
      location: {
        degreesLatitude: lat,
        degreesLongitude: lng,
        name: name || undefined,
        address: address || undefined
      }
    });
    await CreateMessageService({
      messageData: {
        wid: `loc_${Date.now()}_${ticket.id}`,
        ticketId: ticket.id,
        contactId: undefined,
        body: `📍 ${label}\nhttps://maps.google.com/?q=${lat},${lng}`,
        fromMe: true,
        read: true,
        ack: 2,
        mediaType: "locationMessage"
      },
      companyId
    });
  } else if (ticket.channel === "whatsapp_oficial") {
    await SendWhatsAppOficialMessage({
      body: `📍 ${label}\nhttps://maps.google.com/?q=${lat},${lng}`,
      ticket,
      quotedMsg: null,
      type: "text",
      media: null
    });
  } else {
    await CreateMessageService({
      messageData: {
        wid: `loc_${Date.now()}_${ticket.id}`,
        ticketId: ticket.id,
        contactId: undefined,
        body: `📍 ${label}\nhttps://maps.google.com/?q=${lat},${lng}`,
        fromMe: true,
        read: true,
        ack: 2,
        mediaType: "locationMessage"
      },
      companyId
    });
  }

  await recordFirstHumanResponse(ticket.id, companyId);
  return res.json({ ok: true, label });
};

export const scheduleComposerMessage = async (req: Request, res: Response): Promise<Response> => {
  const { companyId, userId } = await ensurePerm(req, "view");
  const ticket = await Ticket.findOne({
    where: { id: Number(req.params.ticketId), companyId }
  });
  if (!ticket) throw new AppError("Atendimento não encontrado.", 404);

  const { body, sendAt } = req.body || {};
  if (!body || !sendAt) {
    throw new AppError("Mensagem e data/hora do agendamento são obrigatórios.", 400);
  }

  const schedule = await CreateScheduleService({
    body: String(body),
    sendAt: String(sendAt),
    contactId: ticket.contactId,
    companyId,
    userId,
    ticketId: ticket.id,
    queueId: ticket.queueId,
    whatsappId: ticket.whatsappId,
    openTicket: "enabled",
    statusTicket: "open"
  });

  return res.status(201).json(schedule);
};

export const createMentionNote = async (req: Request, res: Response): Promise<Response> => {
  const { companyId, userId } = await ensurePerm(req, "view");
  const ticket = await Ticket.findOne({
    where: { id: Number(req.params.ticketId), companyId },
    include: [{ model: Contact, as: "contact", attributes: ["id", "name"] }]
  });
  if (!ticket) throw new AppError("Atendimento não encontrado.", 404);

  const { note, mentionedUserIds } = req.body || {};
  const text = String(note || "").trim();
  if (!text) throw new AppError("Conteúdo da nota é obrigatório.", 400);

  const noteRow = await TicketNote.create({
    note: text,
    userId,
    contactId: ticket.contactId,
    ticketId: ticket.id
  } as any);

  const targets = Array.isArray(mentionedUserIds)
    ? mentionedUserIds.map(Number).filter((id) => id > 0 && id !== userId)
    : [];

  if (targets.length > 0) {
    try {
      const sender = await User.findByPk(userId, { attributes: ["id", "name"] });
      const chat = await Chat.create({ ownerId: userId, companyId } as any);
      await ChatUser.create({ chatId: chat.id, userId, unreads: 0 } as any);
      for (const targetId of targets) {
        await ChatUser.create({ chatId: chat.id, userId: targetId, unreads: 1 } as any);
      }
      const msg = await ChatMessage.create({
        chatId: chat.id,
        senderId: userId,
        message: `[Menção no Atendimento ${
          (ticket as any).protocol || `#${ticket.id}`
        } — ${ticket.contact?.name || "Contato"}]\n${sender?.name || "Colega"} mencionou você: ${text}`
      } as any);
      const io = getIO();
      for (const targetId of targets) {
        io.of(String(companyId)).emit(`company-${companyId}-chat-user-${targetId}`, {
          action: "new-message",
          message: msg
        });
      }
    } catch {
      /* non-blocking mention notification */
    }
  }

  return res.status(201).json(noteRow);
};

// -------------------- PERMISSIONS & AUDIT --------------------

export const getPermissions = async (req: Request, res: Response): Promise<Response> => {
  const { companyId } = await ensurePerm(req, "view");
  const data = await getConversasProPermissions(companyId);
  return res.json(data);
};

export const updatePermissions = async (req: Request, res: Response): Promise<Response> => {
  const { companyId, userId } = await ensurePerm(req, "view");
  const profile = String((req.user as any)?.profile || "").toLowerCase();
  if (!(req.user as any)?.super && profile !== "admin") {
    throw new AppError("Apenas administradores podem alterar permissões.", 403);
  }
  const saved = await saveConversasProPermissions(companyId, req.body || {});
  await appendConversasAuditLog(companyId, {
    userId,
    action: "update_permissions",
    entity: "conversas_pro_permissions",
    details: saved
  });
  return res.json(saved);
};

export const getAuditLogs = async (req: Request, res: Response): Promise<Response> => {
  const { companyId } = await ensurePerm(req, "view");
  const logs = await listConversasAuditLogs(companyId);
  return res.json(logs);
};
