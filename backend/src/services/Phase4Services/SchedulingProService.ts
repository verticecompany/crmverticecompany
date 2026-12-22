import crypto from "crypto";
import { Op } from "sequelize";
import { google } from "googleapis";
import AppError from "../../errors/AppError";
import SchedulingCalendar from "../../models/SchedulingCalendar";
import SchedulingProfessional from "../../models/SchedulingProfessional";
import SchedulingService from "../../models/SchedulingService";
import SchedulingAppointment from "../../models/SchedulingAppointment";
import Contact from "../../models/Contact";
import Whatsapp from "../../models/Whatsapp";
import Company from "../../models/Company";
import { getIO } from "../../libs/socket";
import logger from "../../utils/logger";
import { appendPhase4AuditLog } from "./Phase4PermissionsAndAuditService";
import { resolveGoogleCalendarConnection } from "../GoogleWorkspaceServices/googleCalendarEventsService";
import { getAuthorizedGoogleClient } from "../GoogleWorkspaceServices/googleOAuthService";
import { getWbot } from "../../libs/wbot";
import SendWhatsAppOficialMessage from "../WhatsAppOficial/SendWhatsAppOficialMessage";
import { SendMail } from "../../helpers/SendMail";

export const DEFAULT_WORKING_HOURS: Record<string, { enabled: boolean; start: string; end: string }> = {
  mon: { enabled: true, start: "08:00", end: "18:00" },
  tue: { enabled: true, start: "08:00", end: "18:00" },
  wed: { enabled: true, start: "08:00", end: "18:00" },
  thu: { enabled: true, start: "08:00", end: "18:00" },
  fri: { enabled: true, start: "08:00", end: "18:00" },
  sat: { enabled: false, start: "09:00", end: "13:00" },
  sun: { enabled: false, start: "09:00", end: "12:00" }
};

const DAY_KEYS = ["sun", "mon", "tue", "wed", "thu", "fri", "sat"];
const ACTIVE_BOOKING_STATUSES = ["scheduled", "confirmed"];

function slugify(value: string): string {
  return String(value || "")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "") || `agenda-${Date.now()}`;
}

function parseHm(hm: string): number {
  const [h, m] = String(hm || "08:00").split(":").map(Number);
  return (Number.isFinite(h) ? h : 8) * 60 + (Number.isFinite(m) ? m : 0);
}

function resolveFrontendBaseUrl(): string {
  return (
    process.env.FRONTEND_URL ||
    process.env.PUBLIC_URL ||
    "https://crm.grupoverticecompany.com.br"
  ).replace(/\/$/, "");
}

export function buildPublicManageUrl(publicToken: string): string {
  return `${resolveFrontendBaseUrl()}/agendamento/${publicToken}`;
}

export function buildPublicCalendarUrl(slug: string): string {
  return `${resolveFrontendBaseUrl()}/agenda/${slug}`;
}

export async function syncAppointmentToGoogleCalendar(
  appointment: SchedulingAppointment
): Promise<{ synced: boolean; googleEventId?: string | null; htmlLink?: string | null; error?: string }> {
  try {
    const calendar = await SchedulingCalendar.findByPk(appointment.calendarId);
    const connection = await resolveGoogleCalendarConnection(
      appointment.companyId,
      calendar?.googleConnectionId || undefined
    );
    if (!connection) {
      return { synced: false };
    }

    const auth = await getAuthorizedGoogleClient(connection);
    const gcal = google.calendar({ version: "v3", auth });
    const prof = appointment.professionalId
      ? await SchedulingProfessional.findByPk(appointment.professionalId)
      : null;
    const srv = appointment.serviceId
      ? await SchedulingService.findByPk(appointment.serviceId)
      : null;

    const targetCalendarId =
      prof?.googleCalendarId || calendar?.googleCalendarId || "primary";
    const timeZone = calendar?.timezone || "America/Sao_Paulo";

    if (appointment.status === "canceled") {
      if (appointment.googleEventId) {
        await gcal.events
          .delete({
            calendarId: targetCalendarId,
            eventId: appointment.googleEventId
          })
          .catch(() => {});
      }
      return { synced: true, googleEventId: appointment.googleEventId };
    }

    const summary = `${srv?.name || "Atendimento"} — ${appointment.customerName}`;
    const description = [
      `Cliente: ${appointment.customerName}`,
      appointment.customerPhone ? `Telefone: ${appointment.customerPhone}` : "",
      appointment.customerEmail ? `E-mail: ${appointment.customerEmail}` : "",
      prof ? `Profissional: ${prof.name}` : "",
      `Status: ${appointment.status}`,
      `Gerenciar: ${buildPublicManageUrl(appointment.publicToken)}`,
      appointment.notes ? `\nObs: ${appointment.notes}` : ""
    ]
      .filter(Boolean)
      .join("\n");

    const requestBody = {
      summary,
      description,
      start: { dateTime: new Date(appointment.startAt).toISOString(), timeZone },
      end: { dateTime: new Date(appointment.endAt).toISOString(), timeZone }
    };

    let result: any;
    if (appointment.googleEventId) {
      try {
        result = await gcal.events.update({
          calendarId: targetCalendarId,
          eventId: appointment.googleEventId,
          requestBody
        });
      } catch {
        result = await gcal.events.insert({
          calendarId: targetCalendarId,
          requestBody
        });
      }
    } else {
      result = await gcal.events.insert({
        calendarId: targetCalendarId,
        requestBody
      });
    }

    const googleEventId = String(result?.data?.id || appointment.googleEventId || "");
    const htmlLink = String(result?.data?.htmlLink || appointment.googleHtmlLink || "");
    if (googleEventId) {
      await appointment.update({ googleEventId, googleHtmlLink: htmlLink });
    }
    return { synced: true, googleEventId, htmlLink };
  } catch (err: any) {
    logger.warn(`[SCHEDULING GOOGLE SYNC] Falha leve appt #${appointment.id}: ${err?.message || err}`);
    return { synced: false, error: err?.message || String(err) };
  }
}

export async function getAvailableSlots(params: {
  companyId: number;
  calendarId: number;
  date: string; // YYYY-MM-DD
  serviceId?: number | null;
  professionalId?: number | null;
  excludeAppointmentId?: number | null;
  ignoreMinNotice?: boolean;
}): Promise<{
  date: string;
  durationMinutes: number;
  bufferBeforeMinutes: number;
  bufferAfterMinutes: number;
  slots: Array<{ startAt: string; endAt: string; bufferEndAt: string; label: string }>;
}> {
  const calendar = await SchedulingCalendar.findOne({
    where: { id: params.calendarId, companyId: params.companyId, isActive: true }
  });
  if (!calendar) throw new AppError("Agenda não encontrada.", 404);

  const service = params.serviceId
    ? await SchedulingService.findOne({
        where: { id: params.serviceId, companyId: params.companyId }
      })
    : null;
  const professional = params.professionalId
    ? await SchedulingProfessional.findOne({
        where: { id: params.professionalId, companyId: params.companyId }
      })
    : null;

  const durationMinutes = Math.max(5, Number(service?.durationMinutes || 30));
  const bufferBeforeMinutes = Math.max(0, Number(service?.bufferBeforeMinutes || 0));
  const bufferAfterMinutes = Math.max(0, Number(service?.bufferAfterMinutes || 10));

  const targetDate = new Date(`${params.date}T00:00:00`);
  if (Number.isNaN(targetDate.getTime())) {
    throw new AppError("Data inválida (use YYYY-MM-DD).", 400);
  }

  const dayKey = DAY_KEYS[targetDate.getDay()];
  const hoursConfig =
    (professional?.workingHours && (professional.workingHours as any)[dayKey]) ||
    (calendar.workingHours && (calendar.workingHours as any)[dayKey]) ||
    DEFAULT_WORKING_HOURS[dayKey];

  if (!hoursConfig || !hoursConfig.enabled) {
    return {
      date: params.date,
      durationMinutes,
      bufferBeforeMinutes,
      bufferAfterMinutes,
      slots: []
    };
  }

  const startMin = parseHm(hoursConfig.start || "08:00");
  const endMin = parseHm(hoursConfig.end || "18:00");
  const totalBlockMin = durationMinutes + bufferBeforeMinutes + bufferAfterMinutes;
  const stepMin =
    totalBlockMin <= 60 && totalBlockMin % 15 === 0
      ? totalBlockMin
      : Math.max(15, Math.min(30, durationMinutes));

  const dayStart = new Date(targetDate);
  dayStart.setHours(0, 0, 0, 0);
  const dayEnd = new Date(targetDate);
  dayEnd.setHours(23, 59, 59, 999);

  const whereAppt: any = {
    companyId: params.companyId,
    calendarId: calendar.id,
    status: { [Op.in]: ACTIVE_BOOKING_STATUSES },
    startAt: { [Op.lte]: dayEnd },
    bufferEndAt: { [Op.gte]: dayStart }
  };
  if (professional) {
    whereAppt.professionalId = professional.id;
  }
  if (params.excludeAppointmentId) {
    whereAppt.id = { [Op.ne]: params.excludeAppointmentId };
  }

  const existing = await SchedulingAppointment.findAll({ where: whereAppt });
  const nowLimit = params.ignoreMinNotice
    ? 0
    : Date.now() + Number(calendar.minNoticeMinutes || 0) * 60 * 1000;

  const slots: Array<{ startAt: string; endAt: string; bufferEndAt: string; label: string }> = [];

  for (let m = startMin; m + durationMinutes <= endMin; m += stepMin) {
    const slotStart = new Date(targetDate);
    slotStart.setHours(Math.floor(m / 60), m % 60, 0, 0);

    if (slotStart.getTime() < nowLimit) continue;

    const effectiveStart = new Date(slotStart.getTime() - bufferBeforeMinutes * 60 * 1000);
    const slotEnd = new Date(slotStart.getTime() + durationMinutes * 60 * 1000);
    const bufferEnd = new Date(slotEnd.getTime() + bufferAfterMinutes * 60 * 1000);

    const hasConflict = existing.some((appt) => {
      const exStart = new Date(appt.startAt).getTime();
      const exEnd = new Date(appt.bufferEndAt || appt.endAt).getTime();
      return effectiveStart.getTime() < exEnd && bufferEnd.getTime() > exStart;
    });

    if (!hasConflict) {
      const hh = String(slotStart.getHours()).padStart(2, "0");
      const mm = String(slotStart.getMinutes()).padStart(2, "0");
      slots.push({
        startAt: slotStart.toISOString(),
        endAt: slotEnd.toISOString(),
        bufferEndAt: bufferEnd.toISOString(),
        label: `${hh}:${mm}`
      });
    }
  }

  return {
    date: params.date,
    durationMinutes,
    bufferBeforeMinutes,
    bufferAfterMinutes,
    slots
  };
}

function advanceRecurrenceDate(base: Date, rule: string, stepIndex: number): Date {
  const next = new Date(base);
  if (rule === "weekly") {
    next.setDate(next.getDate() + stepIndex * 7);
  } else if (rule === "biweekly") {
    next.setDate(next.getDate() + stepIndex * 14);
  } else if (rule === "monthly") {
    next.setMonth(next.getMonth() + stepIndex);
  }
  return next;
}

export async function createAppointment(params: {
  companyId: number;
  userId?: number | null;
  calendarId: number;
  professionalId?: number | null;
  serviceId?: number | null;
  contactId?: number | null;
  ticketId?: number | null;
  leadSaleId?: number | null;
  customerName: string;
  customerPhone?: string | null;
  customerEmail?: string | null;
  startAt: string | Date;
  notes?: string | null;
  recurrenceRule?: "none" | "weekly" | "biweekly" | "monthly";
  recurrenceCount?: number;
  source?: string;
}): Promise<{
  primary: SchedulingAppointment;
  occurrences: SchedulingAppointment[];
  publicManageUrl: string;
}> {
  const calendar = await SchedulingCalendar.findOne({
    where: { id: params.calendarId, companyId: params.companyId, isActive: true }
  });
  if (!calendar) throw new AppError("Agenda não encontrada.", 404);

  const service = params.serviceId
    ? await SchedulingService.findOne({
        where: { id: params.serviceId, companyId: params.companyId }
      })
    : null;

  let professionalId = params.professionalId || null;
  if (!professionalId) {
    const defaultProf = await SchedulingProfessional.findOne({
      where: { companyId: params.companyId, calendarId: calendar.id, isActive: true },
      order: [["id", "ASC"]]
    });
    if (defaultProf) professionalId = defaultProf.id;
  }

  const baseStart = new Date(params.startAt);
  if (Number.isNaN(baseStart.getTime())) {
    throw new AppError("Data/hora inicial inválida.", 400);
  }

  const durationMinutes = Math.max(5, Number(service?.durationMinutes || 30));
  const bufferBeforeMinutes = Math.max(0, Number(service?.bufferBeforeMinutes || 0));
  const bufferAfterMinutes = Math.max(0, Number(service?.bufferAfterMinutes || 10));
  const price = Number(service?.price || 0);

  let contactId = params.contactId || null;
  if (!contactId && params.customerPhone) {
    const cleanDigits = String(params.customerPhone).replace(/\D/g, "");
    if (cleanDigits.length >= 8) {
      let contact = await Contact.findOne({
        where: { companyId: params.companyId, number: cleanDigits }
      });
      if (!contact) {
        contact = await Contact.create({
          companyId: params.companyId,
          name: params.customerName || cleanDigits,
          number: cleanDigits,
          email: params.customerEmail || ""
        } as any);
      }
      contactId = contact.id;
    }
  }

  const rule = params.recurrenceRule && params.recurrenceRule !== "none" ? params.recurrenceRule : "none";
  const count = rule === "none" ? 1 : Math.min(24, Math.max(1, Number(params.recurrenceCount || 1)));
  const recurrenceGroupId = rule !== "none" ? `rec-${crypto.randomBytes(6).toString("hex")}` : null;

  const occurrences: SchedulingAppointment[] = [];

  for (let i = 0; i < count; i += 1) {
    const occStart = i === 0 ? baseStart : advanceRecurrenceDate(baseStart, rule, i);
    const occEffectiveStart = new Date(occStart.getTime() - bufferBeforeMinutes * 60 * 1000);
    const occEnd = new Date(occStart.getTime() + durationMinutes * 60 * 1000);
    const occBufferEnd = new Date(occEnd.getTime() + bufferAfterMinutes * 60 * 1000);

    const conflictWhere: any = {
      companyId: params.companyId,
      calendarId: calendar.id,
      status: { [Op.in]: ACTIVE_BOOKING_STATUSES },
      startAt: { [Op.lt]: occBufferEnd },
      bufferEndAt: { [Op.gt]: occEffectiveStart }
    };
    if (professionalId) conflictWhere.professionalId = professionalId;

    const conflict = await SchedulingAppointment.findOne({ where: conflictWhere });
    if (conflict) {
      if (i === 0) {
        throw new AppError(
          `Conflito de horário: já existe um agendamento às ${new Date(conflict.startAt).toLocaleTimeString("pt-BR", {
            hour: "2-digit",
            minute: "2-digit"
          })}.`,
          409
        );
      }
      continue;
    }

    const publicToken = crypto.randomBytes(16).toString("hex");
    const status = calendar.autoConfirm ? "confirmed" : "scheduled";

    const appt = await SchedulingAppointment.create({
      companyId: params.companyId,
      calendarId: calendar.id,
      professionalId,
      serviceId: service?.id || null,
      contactId,
      ticketId: params.ticketId || null,
      leadSaleId: params.leadSaleId || null,
      userId: params.userId || null,
      customerName: String(params.customerName || "Cliente").trim(),
      customerPhone: params.customerPhone || null,
      customerEmail: params.customerEmail || null,
      startAt: occStart,
      endAt: occEnd,
      bufferEndAt: occBufferEnd,
      status,
      confirmedAt: status === "confirmed" ? new Date() : null,
      notes: params.notes || null,
      publicToken,
      recurrenceRule: rule,
      recurrenceCount: count,
      recurrenceGroupId,
      price,
      source: params.source || "manual"
    } as any);

    await syncAppointmentToGoogleCalendar(appt);
    occurrences.push(appt);
  }

  if (occurrences.length === 0) {
    throw new AppError("Não foi possível criar nenhuma ocorrência devido a conflitos.", 409);
  }

  const primary = occurrences[0];
  await appendPhase4AuditLog({
    companyId: params.companyId,
    userId: params.userId || null,
    action: "appointment.create",
    entity: "scheduling_appointments",
    entityId: primary.id,
    details: { count: occurrences.length, source: params.source || "manual" }
  });

  try {
    getIO()
      .of(String(params.companyId))
      .emit(`company-${params.companyId}-scheduling`, { action: "create", appointment: primary });
  } catch {
    /* socket optional */
  }

  return {
    primary,
    occurrences,
    publicManageUrl: buildPublicManageUrl(primary.publicToken)
  };
}

export async function updateAppointmentStatusOrReschedule(params: {
  companyId?: number | null;
  appointmentId?: number;
  publicToken?: string;
  userId?: number | null;
  status?: "scheduled" | "confirmed" | "completed" | "canceled" | "no_show";
  startAt?: string;
  cancelReason?: string;
  notes?: string;
}): Promise<SchedulingAppointment> {
  const where: any = params.publicToken
    ? { publicToken: params.publicToken }
    : { id: params.appointmentId, companyId: params.companyId };

  const appt = await SchedulingAppointment.findOne({ where });
  if (!appt) throw new AppError("Agendamento não encontrado.", 404);

  const calendar = await SchedulingCalendar.findByPk(appt.calendarId);
  const service = appt.serviceId ? await SchedulingService.findByPk(appt.serviceId) : null;
  const durationMinutes = Math.max(5, Number(service?.durationMinutes || 30));
  const bufferBeforeMinutes = Math.max(0, Number(service?.bufferBeforeMinutes || 0));
  const bufferAfterMinutes = Math.max(0, Number(service?.bufferAfterMinutes || 10));

  const patch: any = {};

  if (params.startAt) {
    if (params.publicToken && calendar && !calendar.allowReschedule) {
      throw new AppError("Esta agenda não permite remarcação pelo link público.", 403);
    }
    const nextStart = new Date(params.startAt);
    if (Number.isNaN(nextStart.getTime())) {
      throw new AppError("Novo horário inválido.", 400);
    }
    const nextEffStart = new Date(nextStart.getTime() - bufferBeforeMinutes * 60 * 1000);
    const nextEnd = new Date(nextStart.getTime() + durationMinutes * 60 * 1000);
    const nextBufferEnd = new Date(nextEnd.getTime() + bufferAfterMinutes * 60 * 1000);

    const conflictWhere: any = {
      companyId: appt.companyId,
      calendarId: appt.calendarId,
      id: { [Op.ne]: appt.id },
      status: { [Op.in]: ACTIVE_BOOKING_STATUSES },
      startAt: { [Op.lt]: nextBufferEnd },
      bufferEndAt: { [Op.gt]: nextEffStart }
    };
    if (appt.professionalId) conflictWhere.professionalId = appt.professionalId;

    const conflict = await SchedulingAppointment.findOne({ where: conflictWhere });
    if (conflict) {
      throw new AppError("O novo horário selecionado já está ocupado.", 409);
    }

    patch.startAt = nextStart;
    patch.endAt = nextEnd;
    patch.bufferEndAt = nextBufferEnd;
    patch.rescheduledCount = Number(appt.rescheduledCount || 0) + 1;
    patch.status = "scheduled";
    patch.reminder24hSentAt = null;
    patch.reminder2hSentAt = null;
  }

  if (params.status) {
    patch.status = params.status;
    if (params.status === "confirmed") patch.confirmedAt = new Date();
    if (params.status === "canceled") {
      patch.canceledAt = new Date();
      if (params.cancelReason) patch.cancelReason = params.cancelReason;
    }
  }
  if (params.notes !== undefined) patch.notes = params.notes;

  await appt.update(patch);
  await syncAppointmentToGoogleCalendar(appt);

  await appendPhase4AuditLog({
    companyId: appt.companyId,
    userId: params.userId || null,
    action: params.startAt ? "appointment.reschedule" : "appointment.status",
    entity: "scheduling_appointments",
    entityId: appt.id,
    details: patch
  });

  try {
    getIO()
      .of(String(appt.companyId))
      .emit(`company-${appt.companyId}-scheduling`, { action: "update", appointment: appt });
  } catch {
    /* ignore */
  }

  return appt;
}

export async function createOrUpdateCalendar(params: {
  companyId: number;
  userId: number;
  id?: number;
  data: any;
}): Promise<SchedulingCalendar> {
  const name = String(params.data?.name || "").trim();
  if (!name && !params.id) throw new AppError("Nome da agenda é obrigatório.", 400);

  if (params.id) {
    const existing = await SchedulingCalendar.findOne({
      where: { id: params.id, companyId: params.companyId }
    });
    if (!existing) throw new AppError("Agenda não encontrada.", 404);
    await existing.update({
      ...params.data,
      slug: params.data.slug ? slugify(params.data.slug) : existing.slug
    });
    await appendPhase4AuditLog({
      companyId: params.companyId,
      userId: params.userId,
      action: "calendar.update",
      entity: "scheduling_calendars",
      entityId: existing.id
    });
    return existing;
  }

  const baseSlug = slugify(params.data?.slug || name);
  const dup = await SchedulingCalendar.findOne({
    where: { companyId: params.companyId, slug: baseSlug }
  });
  const slug = dup ? `${baseSlug}-${Math.random().toString(36).slice(2, 6)}` : baseSlug;

  const created = await SchedulingCalendar.create({
    companyId: params.companyId,
    name,
    unitName: params.data?.unitName || "",
    slug,
    description: params.data?.description || "",
    timezone: params.data?.timezone || "America/Sao_Paulo",
    whatsappId: params.data?.whatsappId || null,
    googleConnectionId: params.data?.googleConnectionId || null,
    googleCalendarId: params.data?.googleCalendarId || "primary",
    workingHours: params.data?.workingHours || DEFAULT_WORKING_HOURS,
    minNoticeMinutes: Number(params.data?.minNoticeMinutes ?? 60),
    maxAdvanceDays: Number(params.data?.maxAdvanceDays ?? 60),
    allowReschedule: params.data?.allowReschedule !== false,
    autoConfirm: Boolean(params.data?.autoConfirm),
    reminderLeadMinutes: Array.isArray(params.data?.reminderLeadMinutes)
      ? params.data.reminderLeadMinutes
      : [1440, 120],
    reminderChannels: Array.isArray(params.data?.reminderChannels)
      ? params.data.reminderChannels
      : ["whatsapp"],
    isActive: params.data?.isActive !== false
  } as any);

  await appendPhase4AuditLog({
    companyId: params.companyId,
    userId: params.userId,
    action: "calendar.create",
    entity: "scheduling_calendars",
    entityId: created.id
  });
  return created;
}

export async function getSchedulingReports(params: {
  companyId: number;
  from?: string;
  to?: string;
  calendarId?: number;
  professionalId?: number;
}) {
  const fromDate = params.from
    ? new Date(params.from)
    : new Date(Date.now() - 30 * 24 * 60 * 60 * 1000);
  const toDate = params.to ? new Date(params.to) : new Date(Date.now() + 30 * 24 * 60 * 60 * 1000);

  const where: any = {
    companyId: params.companyId,
    startAt: { [Op.between]: [fromDate, toDate] }
  };
  if (params.calendarId) where.calendarId = params.calendarId;
  if (params.professionalId) where.professionalId = params.professionalId;

  const appointments = await SchedulingAppointment.findAll({
    where,
    include: [
      { model: SchedulingProfessional, as: "professional", attributes: ["id", "name", "specialty"] },
      { model: SchedulingService, as: "service", attributes: ["id", "name", "durationMinutes", "price"] },
      { model: SchedulingCalendar, as: "calendar", attributes: ["id", "name", "unitName"] }
    ],
    order: [["startAt", "ASC"]]
  });

  const total = appointments.length;
  const byStatus: Record<string, number> = {
    scheduled: 0,
    confirmed: 0,
    completed: 0,
    canceled: 0,
    no_show: 0
  };
  let realizedRevenue = 0;
  let projectedRevenue = 0;
  let bookedMinutes = 0;

  const byProfessionalMap = new Map<string, any>();
  const byServiceMap = new Map<string, any>();

  for (const a of appointments) {
    const st = a.status || "scheduled";
    byStatus[st] = (byStatus[st] || 0) + 1;
    const val = Number(a.price || a.service?.price || 0);
    const dur = Math.max(5, Math.round((new Date(a.endAt).getTime() - new Date(a.startAt).getTime()) / 60000));

    if (st === "completed") realizedRevenue += val;
    if (["scheduled", "confirmed", "completed"].includes(st)) {
      projectedRevenue += val;
      bookedMinutes += dur;
    }

    const profName = a.professional?.name || "Sem profissional";
    const pRow = byProfessionalMap.get(profName) || {
      professional: profName,
      total: 0,
      completed: 0,
      noShow: 0,
      canceled: 0,
      revenue: 0,
      minutes: 0
    };
    pRow.total += 1;
    if (st === "completed") {
      pRow.completed += 1;
      pRow.revenue += val;
    }
    if (st === "no_show") pRow.noShow += 1;
    if (st === "canceled") pRow.canceled += 1;
    if (["scheduled", "confirmed", "completed"].includes(st)) pRow.minutes += dur;
    byProfessionalMap.set(profName, pRow);

    const srvName = a.service?.name || "Serviço geral";
    const sRow = byServiceMap.get(srvName) || {
      service: srvName,
      total: 0,
      completed: 0,
      revenue: 0
    };
    sRow.total += 1;
    if (st === "completed") {
      sRow.completed += 1;
      sRow.revenue += val;
    }
    byServiceMap.set(srvName, sRow);
  }

  const daysRange = Math.max(1, Math.ceil((toDate.getTime() - fromDate.getTime()) / (24 * 60 * 60 * 1000)));
  const professionalsCount = Math.max(
    1,
    await SchedulingProfessional.count({ where: { companyId: params.companyId, isActive: true } })
  );
  const theoreticalCapacityMinutes = daysRange * professionalsCount * 8 * 60;
  const occupancyRatePct = Math.min(
    100,
    Math.round((bookedMinutes / Math.max(1, theoreticalCapacityMinutes)) * 1000) / 10
  );
  const finishedBase = byStatus.completed + byStatus.no_show;
  const noShowRatePct =
    finishedBase > 0 ? Math.round((byStatus.no_show / finishedBase) * 1000) / 10 : 0;

  return {
    period: { from: fromDate.toISOString(), to: toDate.toISOString() },
    summary: {
      total,
      byStatus,
      occupancyRatePct,
      noShowRatePct,
      realizedRevenue: Math.round(realizedRevenue * 100) / 100,
      projectedRevenue: Math.round(projectedRevenue * 100) / 100,
      bookedHours: Math.round((bookedMinutes / 60) * 10) / 10
    },
    byProfessional: Array.from(byProfessionalMap.values()),
    byService: Array.from(byServiceMap.values())
  };
}

async function deliverReminderMessage(
  appt: SchedulingAppointment,
  calendar: SchedulingCalendar,
  leadLabel: string
): Promise<boolean> {
  const manageUrl = buildPublicManageUrl(appt.publicToken);
  const whenStr = new Date(appt.startAt).toLocaleString("pt-BR", {
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit"
  });
  const text = `Olá ${appt.customerName}! Lembrete (${leadLabel}): você tem um agendamento em *${calendar.name}* para *${whenStr}*.\n\nConfirme ou remarque pelo link: ${manageUrl}`;

  let sentAny = false;
  const channels = Array.isArray(calendar.reminderChannels) ? calendar.reminderChannels : ["whatsapp"];

  if (channels.includes("whatsapp") && appt.customerPhone) {
    try {
      const whatsapp = calendar.whatsappId
        ? await Whatsapp.findOne({ where: { id: calendar.whatsappId, companyId: appt.companyId } })
        : await Whatsapp.findOne({ where: { companyId: appt.companyId, status: "CONNECTED" }, order: [["isDefault", "DESC"]] });

      const digits = String(appt.customerPhone).replace(/\D/g, "");
      if (whatsapp && digits.length >= 10) {
        if (whatsapp.channel === "whatsapp_oficial") {
          await SendWhatsAppOficialMessage({
            body: text,
            ticket: {
              id: appt.ticketId || 0,
              companyId: appt.companyId,
              whatsappId: whatsapp.id,
              contact: { number: digits, name: appt.customerName }
            } as any
          } as any);
          sentAny = true;
        } else {
          const wbot = await getWbot(whatsapp.id);
          await wbot.sendMessage(`${digits}@s.whatsapp.net`, { text });
          sentAny = true;
        }
      }
    } catch (err: any) {
      logger.warn(`[SCHEDULING REMINDER] WhatsApp falhou appt #${appt.id}: ${err?.message || err}`);
    }
  }

  if (channels.includes("email") && appt.customerEmail) {
    try {
      await SendMail({
        to: appt.customerEmail,
        subject: `Lembrete de agendamento — ${calendar.name} (${whenStr})`,
        text
      });
      sentAny = true;
    } catch (err: any) {
      logger.warn(`[SCHEDULING REMINDER] Email falhou appt #${appt.id}: ${err?.message || err}`);
    }
  }

  return sentAny;
}

export async function runAppointmentRemindersJob(): Promise<{ sent24h: number; sent2h: number }> {
  const now = Date.now();
  const in25h = new Date(now + 25 * 60 * 60 * 1000);
  const in3h = new Date(now + 3 * 60 * 60 * 1000);

  let sent24h = 0;
  let sent2h = 0;

  const due24 = await SchedulingAppointment.findAll({
    where: {
      status: { [Op.in]: ACTIVE_BOOKING_STATUSES },
      reminder24hSentAt: null,
      startAt: { [Op.gt]: new Date(now + 3 * 60 * 60 * 1000), [Op.lte]: in25h }
    },
    limit: 50
  });

  for (const appt of due24) {
    const cal = await SchedulingCalendar.findByPk(appt.calendarId);
    if (!cal) continue;
    const ok = await deliverReminderMessage(appt, cal, "24h antes");
    if (ok) {
      await appt.update({ reminder24hSentAt: new Date() });
      sent24h += 1;
    }
  }

  const due2h = await SchedulingAppointment.findAll({
    where: {
      status: { [Op.in]: ACTIVE_BOOKING_STATUSES },
      reminder2hSentAt: null,
      startAt: { [Op.gt]: new Date(now), [Op.lte]: in3h }
    },
    limit: 50
  });

  for (const appt of due2h) {
    const cal = await SchedulingCalendar.findByPk(appt.calendarId);
    if (!cal) continue;
    const ok = await deliverReminderMessage(appt, cal, "em instantes");
    if (ok) {
      await appt.update({ reminder2hSentAt: new Date() });
      sent2h += 1;
    }
  }

  return { sent24h, sent2h };
}
