import { Router } from "express";
import isAuth from "../middleware/isAuth";
import * as Phase4Controller from "../controllers/Phase4Controller";

const phase4Routes = Router();

// ====== ROTAS PÚBLICAS (AUTOAGENDAMENTO E CONFIRMAÇÃO/REMARCAÇÃO DO CLIENTE) ======
phase4Routes.get("/public/scheduling/calendar/:slug", Phase4Controller.publicGetCalendarBySlug);
phase4Routes.get("/public/scheduling/calendar/:slug/slots", Phase4Controller.publicGetSlotsBySlug);
phase4Routes.post("/public/scheduling/calendar/:slug/book", Phase4Controller.publicCreateBooking);
phase4Routes.get("/public/scheduling/appointment/:token", Phase4Controller.publicGetAppointmentByToken);
phase4Routes.get("/public/scheduling/appointment/:token/slots", Phase4Controller.publicGetRescheduleSlots);
phase4Routes.post("/public/scheduling/appointment/:token/action", Phase4Controller.publicManageAppointmentAction);

// ====== ROTAS AUTENTICADAS — AGENDAMENTOS PRO ======
phase4Routes.get("/agendamentos-pro/calendars", isAuth, Phase4Controller.listCalendars);
phase4Routes.post("/agendamentos-pro/calendars", isAuth, Phase4Controller.saveCalendar);
phase4Routes.put("/agendamentos-pro/calendars/:id", isAuth, Phase4Controller.saveCalendar);
phase4Routes.delete("/agendamentos-pro/calendars/:id", isAuth, Phase4Controller.deleteCalendar);

phase4Routes.get("/agendamentos-pro/professionals", isAuth, Phase4Controller.listProfessionals);
phase4Routes.post("/agendamentos-pro/professionals", isAuth, Phase4Controller.saveProfessional);
phase4Routes.put("/agendamentos-pro/professionals/:id", isAuth, Phase4Controller.saveProfessional);
phase4Routes.delete("/agendamentos-pro/professionals/:id", isAuth, Phase4Controller.deleteProfessional);

phase4Routes.get("/agendamentos-pro/services", isAuth, Phase4Controller.listServices);
phase4Routes.post("/agendamentos-pro/services", isAuth, Phase4Controller.saveService);
phase4Routes.put("/agendamentos-pro/services/:id", isAuth, Phase4Controller.saveService);
phase4Routes.delete("/agendamentos-pro/services/:id", isAuth, Phase4Controller.deleteService);

phase4Routes.get("/agendamentos-pro/appointments", isAuth, Phase4Controller.listAppointments);
phase4Routes.get("/agendamentos-pro/slots", isAuth, Phase4Controller.availableSlots);
phase4Routes.post("/agendamentos-pro/appointments", isAuth, Phase4Controller.storeAppointment);
phase4Routes.put("/agendamentos-pro/appointments/:id", isAuth, Phase4Controller.updateAppointment);
phase4Routes.post("/agendamentos-pro/appointments/:id/google-sync", isAuth, Phase4Controller.syncAppointmentGoogle);
phase4Routes.post("/agendamentos-pro/reminders/run", isAuth, Phase4Controller.triggerRemindersNow);
phase4Routes.get("/agendamentos-pro/reports", isAuth, Phase4Controller.schedulingReports);

// ====== ROTAS AUTENTICADAS — INSTÂNCIAS PRO ======
phase4Routes.get("/instancias-pro/health", isAuth, Phase4Controller.instancesHealthDashboard);
phase4Routes.post("/instancias-pro/health/sync", isAuth, Phase4Controller.instancesHealthSync);

phase4Routes.get("/instancias-pro/warmup", isAuth, Phase4Controller.warmupList);
phase4Routes.post("/instancias-pro/warmup", isAuth, Phase4Controller.warmupSave);
phase4Routes.put("/instancias-pro/warmup/:id", isAuth, Phase4Controller.warmupSave);
phase4Routes.post("/instancias-pro/warmup/:id/cycle", isAuth, Phase4Controller.warmupCycle);

phase4Routes.get("/instancias-pro/usage", isAuth, Phase4Controller.usageSummary);
phase4Routes.put("/instancias-pro/usage/budget", isAuth, Phase4Controller.usageBudgetUpdate);
phase4Routes.post("/instancias-pro/usage/log", isAuth, Phase4Controller.usageRecordLog);
phase4Routes.post("/instancias-pro/calculator", isAuth, Phase4Controller.metaCoexCalculator);

phase4Routes.get("/instancias-pro/templates", isAuth, Phase4Controller.metaTemplatesList);
phase4Routes.post("/instancias-pro/templates", isAuth, Phase4Controller.metaTemplatesSubmit);

phase4Routes.get("/instancias-pro/groups", isAuth, Phase4Controller.monitoredGroupsList);
phase4Routes.put("/instancias-pro/groups/:id", isAuth, Phase4Controller.monitoredGroupUpdate);

phase4Routes.get("/instancias-pro/history-imports", isAuth, Phase4Controller.historyImportsList);
phase4Routes.post("/instancias-pro/history-imports", isAuth, Phase4Controller.historyImportsStart);

// ====== GOVERNANÇA FASE 4 (PERMISSÕES & AUDITORIA) ======
phase4Routes.get("/phase4/governance", isAuth, Phase4Controller.getPermissionsAndAudit);
phase4Routes.put("/phase4/governance/permissions", isAuth, Phase4Controller.savePermissions);

export default phase4Routes;
