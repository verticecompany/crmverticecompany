import { Request, Response } from "express";
import { Op } from "sequelize";
import AppError from "../errors/AppError";
import SchedulingCalendar from "../models/SchedulingCalendar";
import SchedulingProfessional from "../models/SchedulingProfessional";
import SchedulingService from "../models/SchedulingService";
import SchedulingAppointment from "../models/SchedulingAppointment";
import {
  assertPhase4Permission,
  appendPhase4AuditLog,
  getPhase4RolePermissions,
  listPhase4AuditLogs,
  updatePhase4RolePermissions
} from "../services/Phase4Services/Phase4PermissionsAndAuditService";
import {
  buildPublicCalendarUrl,
  buildPublicManageUrl,
  createAppointment,
  createOrUpdateCalendar,
  getAvailableSlots,
  getSchedulingReports,
  runAppointmentRemindersJob,
  syncAppointmentToGoogleCalendar,
  updateAppointmentStatusOrReschedule
} from "../services/Phase4Services/SchedulingProService";
import {
  calculateMetaAndCoexEstimate,
  getInstancesHealthDashboard,
  getUsageSummaryAndBudget,
  listHistoryImportJobs,
  listMetaTemplatesForCompany,
  listWarmupPlans,
  logChannelUsage,
  recordWarmupCycle,
  saveWarmupPlan,
  startHistoryImportJob,
  submitMetaTemplateForApproval,
  syncAndEvaluateInstancesHealth,
  syncAndListMonitoredGroups,
  updateMonitoredGroup,
  updateUsageBudgetConfig
} from "../services/Phase4Services/InstancesProService";

// ========================= AGENDAMENTOS PRO =========================

export const listCalendars = async (req: Request, res: Response): Promise<Response> => {
  const { companyId } = req.user;
  const rows = await SchedulingCalendar.findAll({
    where: { companyId },
    order: [["id", "ASC"]]
  });
  return res.json(
    rows.map((r) => ({
      ...r.toJSON(),
      publicBookingUrl: buildPublicCalendarUrl(r.slug)
    }))
  );
};

export const saveCalendar = async (req: Request, res: Response): Promise<Response> => {
  const { companyId, id: rawUserId } = req.user;
  const userId = Number(rawUserId);
  await assertPhase4Permission(companyId, req.user, "manageCalendars");
  const calendarId = req.params.id ? Number(req.params.id) : undefined;
  const saved = await createOrUpdateCalendar({
    companyId,
    userId,
    id: calendarId,
    data: req.body || {}
  });
  return res.json({
    ...saved.toJSON(),
    publicBookingUrl: buildPublicCalendarUrl(saved.slug)
  });
};

export const deleteCalendar = async (req: Request, res: Response): Promise<Response> => {
  const { companyId, id: rawUserId } = req.user;
  const userId = Number(rawUserId);
  await assertPhase4Permission(companyId, req.user, "manageCalendars");
  const row = await SchedulingCalendar.findOne({
    where: { id: Number(req.params.id), companyId }
  });
  if (!row) throw new AppError("Agenda não encontrada.", 404);
  await row.destroy();
  await appendPhase4AuditLog({
    companyId,
    userId,
    action: "calendar.delete",
    entity: "scheduling_calendars",
    entityId: req.params.id
  });
  return res.json({ ok: true });
};

export const listProfessionals = async (req: Request, res: Response): Promise<Response> => {
  const { companyId } = req.user;
  const where: any = { companyId };
  if (req.query.calendarId) where.calendarId = Number(req.query.calendarId);
  const rows = await SchedulingProfessional.findAll({ where, order: [["id", "ASC"]] });
  return res.json(rows);
};

export const saveProfessional = async (req: Request, res: Response): Promise<Response> => {
  const { companyId, id: rawUserId } = req.user;
  const userId = Number(rawUserId);
  await assertPhase4Permission(companyId, req.user, "manageCalendars");
  const id = req.params.id ? Number(req.params.id) : undefined;
  if (id) {
    const row = await SchedulingProfessional.findOne({ where: { id, companyId } });
    if (!row) throw new AppError("Profissional não encontrado.", 404);
    await row.update(req.body || {});
    return res.json(row);
  }
  const name = String(req.body?.name || "").trim();
  if (!name) throw new AppError("Nome do profissional é obrigatório.", 400);
  const created = await SchedulingProfessional.create({
    companyId,
    ...req.body,
    name
  } as any);
  await appendPhase4AuditLog({
    companyId,
    userId,
    action: "professional.create",
    entity: "scheduling_professionals",
    entityId: created.id
  });
  return res.json(created);
};

export const deleteProfessional = async (req: Request, res: Response): Promise<Response> => {
  const { companyId } = req.user;
  await assertPhase4Permission(companyId, req.user, "manageCalendars");
  const row = await SchedulingProfessional.findOne({
    where: { id: Number(req.params.id), companyId }
  });
  if (!row) throw new AppError("Profissional não encontrado.", 404);
  await row.destroy();
  return res.json({ ok: true });
};

export const listServices = async (req: Request, res: Response): Promise<Response> => {
  const { companyId } = req.user;
  const where: any = { companyId };
  if (req.query.calendarId) where.calendarId = Number(req.query.calendarId);
  const rows = await SchedulingService.findAll({ where, order: [["id", "ASC"]] });
  return res.json(rows);
};

export const saveService = async (req: Request, res: Response): Promise<Response> => {
  const { companyId, id: rawUserId } = req.user;
  const userId = Number(rawUserId);
  await assertPhase4Permission(companyId, req.user, "manageCalendars");
  const id = req.params.id ? Number(req.params.id) : undefined;
  if (id) {
    const row = await SchedulingService.findOne({ where: { id, companyId } });
    if (!row) throw new AppError("Serviço não encontrado.", 404);
    await row.update(req.body || {});
    return res.json(row);
  }
  const name = String(req.body?.name || "").trim();
  if (!name) throw new AppError("Nome do serviço é obrigatório.", 400);
  const created = await SchedulingService.create({
    companyId,
    ...req.body,
    name
  } as any);
  await appendPhase4AuditLog({
    companyId,
    userId,
    action: "service.create",
    entity: "scheduling_services",
    entityId: created.id
  });
  return res.json(created);
};

export const deleteService = async (req: Request, res: Response): Promise<Response> => {
  const { companyId } = req.user;
  await assertPhase4Permission(companyId, req.user, "manageCalendars");
  const row = await SchedulingService.findOne({
    where: { id: Number(req.params.id), companyId }
  });
  if (!row) throw new AppError("Serviço não encontrado.", 404);
  await row.destroy();
  return res.json({ ok: true });
};

export const listAppointments = async (req: Request, res: Response): Promise<Response> => {
  const { companyId } = req.user;
  const { from, to, calendarId, professionalId, status } = req.query as any;
  const where: any = { companyId };
  if (calendarId) where.calendarId = Number(calendarId);
  if (professionalId) where.professionalId = Number(professionalId);
  if (status && status !== "all") where.status = String(status);
  if (from || to) {
    where.startAt = {};
    if (from) where.startAt[Op.gte] = new Date(String(from));
    if (to) where.startAt[Op.lte] = new Date(String(to));
  }

  const rows = await SchedulingAppointment.findAll({
    where,
    include: [
      { model: SchedulingCalendar, as: "calendar", attributes: ["id", "name", "unitName", "slug"] },
      { model: SchedulingProfessional, as: "professional", attributes: ["id", "name", "specialty"] },
      { model: SchedulingService, as: "service", attributes: ["id", "name", "durationMinutes", "price", "color"] }
    ],
    order: [["startAt", "ASC"]],
    limit: 500
  });

  return res.json(
    rows.map((r) => ({
      ...r.toJSON(),
      publicManageUrl: buildPublicManageUrl(r.publicToken)
    }))
  );
};

export const availableSlots = async (req: Request, res: Response): Promise<Response> => {
  const { companyId } = req.user;
  const calendarId = Number(req.query.calendarId);
  const date = String(req.query.date || new Date().toISOString().slice(0, 10));
  if (!calendarId) throw new AppError("calendarId é obrigatório.", 400);

  const data = await getAvailableSlots({
    companyId,
    calendarId,
    date,
    serviceId: req.query.serviceId ? Number(req.query.serviceId) : null,
    professionalId: req.query.professionalId ? Number(req.query.professionalId) : null
  });
  return res.json(data);
};

export const storeAppointment = async (req: Request, res: Response): Promise<Response> => {
  const { companyId, id: rawUserId } = req.user;
  const userId = Number(rawUserId);
  await assertPhase4Permission(companyId, req.user, "manageAppointments");
  const result = await createAppointment({
    companyId,
    userId,
    ...req.body
  });
  return res.status(201).json(result);
};

export const updateAppointment = async (req: Request, res: Response): Promise<Response> => {
  const { companyId, id: rawUserId } = req.user;
  const userId = Number(rawUserId);
  await assertPhase4Permission(companyId, req.user, "manageAppointments");
  const updated = await updateAppointmentStatusOrReschedule({
    companyId,
    userId,
    appointmentId: Number(req.params.id),
    status: req.body?.status,
    startAt: req.body?.startAt,
    cancelReason: req.body?.cancelReason,
    notes: req.body?.notes
  });
  return res.json({
    ...updated.toJSON(),
    publicManageUrl: buildPublicManageUrl(updated.publicToken)
  });
};

export const syncAppointmentGoogle = async (req: Request, res: Response): Promise<Response> => {
  const { companyId } = req.user;
  const appt = await SchedulingAppointment.findOne({
    where: { id: Number(req.params.id), companyId }
  });
  if (!appt) throw new AppError("Agendamento não encontrado.", 404);
  const syncRes = await syncAppointmentToGoogleCalendar(appt);
  return res.json(syncRes);
};

export const triggerRemindersNow = async (req: Request, res: Response): Promise<Response> => {
  const { companyId } = req.user;
  await assertPhase4Permission(companyId, req.user, "manageAppointments");
  const stats = await runAppointmentRemindersJob();
  return res.json(stats);
};

export const schedulingReports = async (req: Request, res: Response): Promise<Response> => {
  const { companyId } = req.user;
  await assertPhase4Permission(companyId, req.user, "viewReports");
  const report = await getSchedulingReports({
    companyId,
    from: req.query.from ? String(req.query.from) : undefined,
    to: req.query.to ? String(req.query.to) : undefined,
    calendarId: req.query.calendarId ? Number(req.query.calendarId) : undefined,
    professionalId: req.query.professionalId ? Number(req.query.professionalId) : undefined
  });
  return res.json(report);
};

// ========================= PÚBLICO CLIENTE (SEM LOGIN) =========================

export const publicGetCalendarBySlug = async (req: Request, res: Response): Promise<Response> => {
  const slug = String(req.params.slug || "").trim();
  const calendar = await SchedulingCalendar.findOne({
    where: { slug, isActive: true }
  });
  if (!calendar) throw new AppError("Agenda pública não encontrada ou inativa.", 404);

  const [professionals, services] = await Promise.all([
    SchedulingProfessional.findAll({
      where: { companyId: calendar.companyId, calendarId: calendar.id, isActive: true },
      attributes: ["id", "name", "specialty"]
    }),
    SchedulingService.findAll({
      where: { companyId: calendar.companyId, calendarId: calendar.id, isActive: true },
      attributes: ["id", "name", "description", "durationMinutes", "price", "color"]
    })
  ]);

  return res.json({
    calendar: {
      id: calendar.id,
      name: calendar.name,
      unitName: calendar.unitName,
      slug: calendar.slug,
      description: calendar.description,
      timezone: calendar.timezone,
      allowReschedule: calendar.allowReschedule
    },
    professionals,
    services
  });
};

export const publicGetSlotsBySlug = async (req: Request, res: Response): Promise<Response> => {
  const slug = String(req.params.slug || "").trim();
  const calendar = await SchedulingCalendar.findOne({
    where: { slug, isActive: true }
  });
  if (!calendar) throw new AppError("Agenda não encontrada.", 404);

  const date = String(req.query.date || new Date().toISOString().slice(0, 10));
  const data = await getAvailableSlots({
    companyId: calendar.companyId,
    calendarId: calendar.id,
    date,
    serviceId: req.query.serviceId ? Number(req.query.serviceId) : null,
    professionalId: req.query.professionalId ? Number(req.query.professionalId) : null
  });
  return res.json(data);
};

export const publicCreateBooking = async (req: Request, res: Response): Promise<Response> => {
  const slug = String(req.params.slug || "").trim();
  const calendar = await SchedulingCalendar.findOne({
    where: { slug, isActive: true }
  });
  if (!calendar) throw new AppError("Agenda não encontrada.", 404);

  const booked = await createAppointment({
    companyId: calendar.companyId,
    calendarId: calendar.id,
    professionalId: req.body?.professionalId ? Number(req.body.professionalId) : null,
    serviceId: req.body?.serviceId ? Number(req.body.serviceId) : null,
    customerName: String(req.body?.customerName || "").trim(),
    customerPhone: req.body?.customerPhone || null,
    customerEmail: req.body?.customerEmail || null,
    startAt: req.body?.startAt,
    notes: req.body?.notes || null,
    source: "public_link"
  });

  return res.status(201).json({
    appointment: booked.primary,
    publicToken: booked.primary.publicToken,
    publicManageUrl: booked.publicManageUrl
  });
};

export const publicGetAppointmentByToken = async (req: Request, res: Response): Promise<Response> => {
  const token = String(req.params.token || "").trim();
  const appt = await SchedulingAppointment.findOne({
    where: { publicToken: token },
    include: [
      { model: SchedulingCalendar, as: "calendar", attributes: ["id", "name", "unitName", "slug", "allowReschedule"] },
      { model: SchedulingProfessional, as: "professional", attributes: ["id", "name", "specialty"] },
      { model: SchedulingService, as: "service", attributes: ["id", "name", "durationMinutes", "price"] }
    ]
  });
  if (!appt) throw new AppError("Agendamento não encontrado.", 404);
  return res.json(appt);
};

export const publicGetRescheduleSlots = async (req: Request, res: Response): Promise<Response> => {
  const token = String(req.params.token || "").trim();
  const appt = await SchedulingAppointment.findOne({ where: { publicToken: token } });
  if (!appt) throw new AppError("Agendamento não encontrado.", 404);

  const date = String(req.query.date || new Date(appt.startAt).toISOString().slice(0, 10));
  const data = await getAvailableSlots({
    companyId: appt.companyId,
    calendarId: appt.calendarId,
    date,
    serviceId: appt.serviceId,
    professionalId: appt.professionalId,
    excludeAppointmentId: appt.id
  });
  return res.json(data);
};

export const publicManageAppointmentAction = async (req: Request, res: Response): Promise<Response> => {
  const token = String(req.params.token || "").trim();
  const action = String(req.body?.action || "");

  if (action === "confirm") {
    const updated = await updateAppointmentStatusOrReschedule({
      publicToken: token,
      status: "confirmed"
    });
    return res.json(updated);
  }
  if (action === "cancel") {
    const updated = await updateAppointmentStatusOrReschedule({
      publicToken: token,
      status: "canceled",
      cancelReason: req.body?.cancelReason || "Cancelado pelo cliente via link"
    });
    return res.json(updated);
  }
  if (action === "reschedule") {
    const updated = await updateAppointmentStatusOrReschedule({
      publicToken: token,
      startAt: req.body?.startAt
    });
    return res.json(updated);
  }
  throw new AppError("Ação pública inválida (use confirm, reschedule ou cancel).", 400);
};

// ========================= INSTÂNCIAS PRO =========================

export const instancesHealthDashboard = async (req: Request, res: Response): Promise<Response> => {
  const { companyId } = req.user;
  const data = await getInstancesHealthDashboard(companyId);
  return res.json(data);
};

export const instancesHealthSync = async (req: Request, res: Response): Promise<Response> => {
  const { companyId, id: rawUserId } = req.user;
  const userId = Number(rawUserId);
  await assertPhase4Permission(companyId, req.user, "manageInstancesHealth");
  const data = await syncAndEvaluateInstancesHealth(companyId, userId);
  return res.json(data);
};

export const warmupList = async (req: Request, res: Response): Promise<Response> => {
  const { companyId } = req.user;
  const plans = await listWarmupPlans(companyId);
  return res.json(plans);
};

export const warmupSave = async (req: Request, res: Response): Promise<Response> => {
  const { companyId, id: rawUserId } = req.user;
  const userId = Number(rawUserId);
  await assertPhase4Permission(companyId, req.user, "manageWarmup");
  const saved = await saveWarmupPlan({
    companyId,
    userId,
    id: req.params.id ? Number(req.params.id) : undefined,
    data: req.body || {}
  });
  return res.json(saved);
};

export const warmupCycle = async (req: Request, res: Response): Promise<Response> => {
  const { companyId, id: rawUserId } = req.user;
  const userId = Number(rawUserId);
  await assertPhase4Permission(companyId, req.user, "manageWarmup");
  const result = await recordWarmupCycle({
    companyId,
    userId,
    planId: Number(req.params.id),
    sentDelta: Number(req.body?.sentDelta ?? 0),
    receivedDelta: Number(req.body?.receivedDelta ?? 0),
    advanceDay: Boolean(req.body?.advanceDay)
  });
  return res.json(result);
};

export const usageSummary = async (req: Request, res: Response): Promise<Response> => {
  const { companyId } = req.user;
  const month = req.query.month ? String(req.query.month) : undefined;
  const data = await getUsageSummaryAndBudget(companyId, month);
  return res.json(data);
};

export const usageBudgetUpdate = async (req: Request, res: Response): Promise<Response> => {
  const { companyId, id: rawUserId } = req.user;
  const userId = Number(rawUserId);
  await assertPhase4Permission(companyId, req.user, "manageInstancesHealth");
  const next = await updateUsageBudgetConfig(companyId, userId, req.body || {});
  return res.json(next);
};

export const usageRecordLog = async (req: Request, res: Response): Promise<Response> => {
  const { companyId } = req.user;
  await assertPhase4Permission(companyId, req.user, "manageInstancesHealth");
  const row = await logChannelUsage({
    companyId,
    ...req.body
  });
  return res.status(201).json(row);
};

export const metaCoexCalculator = async (req: Request, res: Response): Promise<Response> => {
  const estimate = calculateMetaAndCoexEstimate(req.body || {});
  return res.json(estimate);
};

export const metaTemplatesList = async (req: Request, res: Response): Promise<Response> => {
  const { companyId } = req.user;
  const whatsappId = req.query.whatsappId ? Number(req.query.whatsappId) : undefined;
  const rows = await listMetaTemplatesForCompany(companyId, whatsappId);
  return res.json(rows);
};

export const metaTemplatesSubmit = async (req: Request, res: Response): Promise<Response> => {
  const { companyId, id: rawUserId } = req.user;
  const userId = Number(rawUserId);
  await assertPhase4Permission(companyId, req.user, "manageTemplates");
  const result = await submitMetaTemplateForApproval({
    companyId,
    userId,
    ...req.body
  });
  return res.status(201).json(result);
};

export const monitoredGroupsList = async (req: Request, res: Response): Promise<Response> => {
  const { companyId } = req.user;
  const whatsappId = req.query.whatsappId ? Number(req.query.whatsappId) : undefined;
  const rows = await syncAndListMonitoredGroups(companyId, whatsappId);
  return res.json(rows);
};

export const monitoredGroupUpdate = async (req: Request, res: Response): Promise<Response> => {
  const { companyId, id: rawUserId } = req.user;
  const userId = Number(rawUserId);
  await assertPhase4Permission(companyId, req.user, "manageInstancesHealth");
  const updated = await updateMonitoredGroup({
    companyId,
    userId,
    groupId: Number(req.params.id),
    data: req.body || {}
  });
  return res.json(updated);
};

export const historyImportsList = async (req: Request, res: Response): Promise<Response> => {
  const { companyId } = req.user;
  const whatsappId = req.query.whatsappId ? Number(req.query.whatsappId) : undefined;
  const rows = await listHistoryImportJobs(companyId, whatsappId);
  return res.json(rows);
};

export const historyImportsStart = async (req: Request, res: Response): Promise<Response> => {
  const { companyId, id: rawUserId } = req.user;
  const userId = Number(rawUserId);
  await assertPhase4Permission(companyId, req.user, "manageImports");
  const job = await startHistoryImportJob({
    companyId,
    userId,
    ...req.body
  });
  return res.status(201).json(job);
};

export const getPermissionsAndAudit = async (req: Request, res: Response): Promise<Response> => {
  const { companyId } = req.user;
  const [permissions, auditLogs] = await Promise.all([
    getPhase4RolePermissions(companyId),
    listPhase4AuditLogs(companyId, 50)
  ]);
  return res.json({ permissions, auditLogs });
};

export const savePermissions = async (req: Request, res: Response): Promise<Response> => {
  const { companyId, id: rawUserId } = req.user;
  const userId = Number(rawUserId);
  if (String(req.user.profile || "").toLowerCase() !== "admin" && !(req.user as any).super) {
    throw new AppError("Apenas administradores podem alterar permissões da Fase 4.", 403);
  }
  const next = await updatePhase4RolePermissions(companyId, userId, req.body || {});
  return res.json(next);
};
