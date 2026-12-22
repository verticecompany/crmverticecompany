import crypto from "crypto";
import { Op } from "sequelize";
import SatisfactionSurvey from "../../models/SatisfactionSurvey";
import SatisfactionResponse from "../../models/SatisfactionResponse";
import Ticket from "../../models/Ticket";
import Contact from "../../models/Contact";
import User from "../../models/User";
import Queue from "../../models/Queue";
import UserRating from "../../models/UserRating";
import SendWhatsAppMessage from "../WbotServices/SendWhatsAppMessage";
import SendWhatsAppOficialMessage from "../WhatsAppOficial/SendWhatsAppOficialMessage";
import logger from "../../utils/logger";

export async function triggerSurveyOnTicketClose(ticket: Ticket): Promise<SatisfactionResponse | null> {
  try {
    const existing = await SatisfactionResponse.findOne({
      where: { companyId: ticket.companyId, ticketId: ticket.id }
    });
    if (existing) return existing;

    const surveys = await SatisfactionSurvey.findAll({
      where: { companyId: ticket.companyId, active: true, triggerOnClose: true },
      order: [["id", "ASC"]]
    });
    if (surveys.length === 0) return null;

    const matched =
      surveys.find(
        (s) =>
          Array.isArray(s.queueIds) &&
          s.queueIds.length > 0 &&
          ticket.queueId != null &&
          s.queueIds.map(Number).includes(Number(ticket.queueId))
      ) ||
      surveys.find((s) => !Array.isArray(s.queueIds) || s.queueIds.length === 0) ||
      null;

    if (!matched) return null;

    const token = crypto.randomBytes(16).toString("hex");
    const responseRow = await SatisfactionResponse.create({
      companyId: ticket.companyId,
      surveyId: matched.id,
      ticketId: ticket.id,
      contactId: ticket.contactId,
      userId: ticket.userId,
      queueId: ticket.queueId,
      token,
      status: "pending",
      sentAt: new Date()
    } as any);

    const frontendBase = String(process.env.FRONTEND_URL || "").replace(/\/+$/, "");
    if (frontendBase && ticket.whatsappId) {
      const surveyLink = `${frontendBase}/avaliacao/${token}`;
      const msgBody = `${
        matched.introMessage ||
        "Como foi seu atendimento? Avalie em menos de 30 segundos:"
      }\n${surveyLink}`;

      try {
        if (ticket.channel === "whatsapp") {
          await SendWhatsAppMessage({ body: msgBody, ticket });
        } else if (ticket.channel === "whatsapp_oficial") {
          await SendWhatsAppOficialMessage({
            body: msgBody,
            ticket,
            quotedMsg: null,
            type: "text",
            media: null
          });
        }
      } catch (sendErr) {
        logger.warn("[SURVEY] Falha não bloqueante ao enviar link de pesquisa:", sendErr);
      }
    }

    return responseRow;
  } catch (err) {
    logger.warn("[SURVEY] triggerSurveyOnTicketClose error:", err);
    return null;
  }
}

export async function getPublicSurveyByToken(token: string) {
  const row = await SatisfactionResponse.findOne({
    where: { token },
    include: [
      { model: SatisfactionSurvey, as: "survey" },
      { model: Contact, as: "contact", attributes: ["id", "name"] },
      { model: User, as: "user", attributes: ["id", "name"] },
      { model: Queue, as: "queue", attributes: ["id", "name"] },
      { model: Ticket, as: "ticket", attributes: ["id", "protocol"] }
    ]
  });
  if (!row || !row.survey) return null;
  return row;
}

export async function submitPublicSurveyByToken(
  token: string,
  answers: Array<{ questionId: string; value: any }>
) {
  const row = await SatisfactionResponse.findOne({
    where: { token },
    include: [{ model: SatisfactionSurvey, as: "survey" }]
  });
  if (!row || !row.survey) {
    throw new Error("Pesquisa não encontrada.");
  }
  if (row.status === "completed") {
    return row;
  }

  const questions = Array.isArray(row.survey.questions) ? row.survey.questions : [];
  const enrichedAnswers: Array<{ questionId: string; label?: string; type?: string; value: any }> = [];
  const numericScores: number[] = [];

  for (const q of questions) {
    const provided = (answers || []).find((a) => String(a.questionId) === String(q.id));
    const val = provided?.value;
    if (q.required && (val === undefined || val === null || String(val).trim() === "")) {
      throw new Error(`Pergunta obrigatória não respondida: ${q.label}`);
    }
    enrichedAnswers.push({
      questionId: q.id,
      label: q.label,
      type: q.type,
      value: val ?? null
    });
    if ((q.type === "rating" || q.type === "scale") && val != null && val !== "") {
      const n = Number(val);
      if (Number.isFinite(n)) numericScores.push(n);
    }
  }

  const overallScore =
    numericScores.length > 0
      ? Math.round((numericScores.reduce((a, b) => a + b, 0) / numericScores.length) * 10) / 10
      : null;

  await row.update({
    status: "completed",
    answers: enrichedAnswers,
    overallScore,
    respondedAt: new Date()
  });

  if (overallScore != null && row.ticketId) {
    try {
      await UserRating.create({
        companyId: row.companyId,
        ticketId: row.ticketId,
        userId: row.userId,
        rate: Math.round(overallScore)
      } as any);
    } catch {
      /* non-blocking legacy rating sync */
    }
  }

  return row;
}

export async function getSurveyResultsSummary(companyId: number, surveyId?: number) {
  const where: any = { companyId };
  if (surveyId) where.surveyId = surveyId;

  const responses = await SatisfactionResponse.findAll({
    where,
    include: [
      { model: SatisfactionSurvey, as: "survey", attributes: ["id", "name", "questions"] },
      { model: Contact, as: "contact", attributes: ["id", "name", "number"] },
      { model: User, as: "user", attributes: ["id", "name"] },
      { model: Queue, as: "queue", attributes: ["id", "name"] },
      { model: Ticket, as: "ticket", attributes: ["id", "protocol"] }
    ],
    order: [["createdAt", "DESC"]],
    limit: 300
  });

  const pending = responses.filter((r) => r.status === "pending");
  const completed = responses.filter((r) => r.status === "completed");
  const scores = completed.map((r) => r.overallScore).filter((s) => s != null) as number[];
  const avgScore = scores.length
    ? Math.round((scores.reduce((a, b) => a + b, 0) / scores.length) * 10) / 10
    : 0;
  const responseRate = responses.length
    ? Math.round((completed.length / responses.length) * 100)
    : 0;

  // Per agent breakdown
  const byAgent = new Map<number, { userId: number; name: string; count: number; totalScore: number }>();
  for (const r of completed) {
    if (!r.userId || r.overallScore == null) continue;
    const prev = byAgent.get(r.userId) || {
      userId: r.userId,
      name: r.user?.name || `Usuário #${r.userId}`,
      count: 0,
      totalScore: 0
    };
    prev.count += 1;
    prev.totalScore += Number(r.overallScore);
    byAgent.set(r.userId, prev);
  }

  return {
    totalSent: responses.length,
    pendingCount: pending.length,
    completedCount: completed.length,
    responseRate,
    avgScore,
    agentAverages: Array.from(byAgent.values()).map((a) => ({
      ...a,
      avgScore: Math.round((a.totalScore / a.count) * 10) / 10
    })),
    pending,
    completed
  };
}
