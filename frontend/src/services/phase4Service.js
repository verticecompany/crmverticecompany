import api, { openApi } from "./api";

const phase4Service = {
  // ===== AGENDAMENTOS PRO =====
  listCalendars: () => api.get("/agendamentos-pro/calendars").then((r) => r.data),
  saveCalendar: (data, id) =>
    (id ? api.put(`/agendamentos-pro/calendars/${id}`, data) : api.post("/agendamentos-pro/calendars", data)).then((r) => r.data),
  deleteCalendar: (id) => api.delete(`/agendamentos-pro/calendars/${id}`).then((r) => r.data),

  listProfessionals: (calendarId) =>
    api.get("/agendamentos-pro/professionals", { params: calendarId ? { calendarId } : {} }).then((r) => r.data),
  saveProfessional: (data, id) =>
    (id ? api.put(`/agendamentos-pro/professionals/${id}`, data) : api.post("/agendamentos-pro/professionals", data)).then((r) => r.data),
  deleteProfessional: (id) => api.delete(`/agendamentos-pro/professionals/${id}`).then((r) => r.data),

  listServices: (calendarId) =>
    api.get("/agendamentos-pro/services", { params: calendarId ? { calendarId } : {} }).then((r) => r.data),
  saveService: (data, id) =>
    (id ? api.put(`/agendamentos-pro/services/${id}`, data) : api.post("/agendamentos-pro/services", data)).then((r) => r.data),
  deleteService: (id) => api.delete(`/agendamentos-pro/services/${id}`).then((r) => r.data),

  listAppointments: (params) => api.get("/agendamentos-pro/appointments", { params }).then((r) => r.data),
  getAvailableSlots: (params) => api.get("/agendamentos-pro/slots", { params }).then((r) => r.data),
  createAppointment: (data) => api.post("/agendamentos-pro/appointments", data).then((r) => r.data),
  updateAppointment: (id, data) => api.put(`/agendamentos-pro/appointments/${id}`, data).then((r) => r.data),
  syncAppointmentGoogle: (id) => api.post(`/agendamentos-pro/appointments/${id}/google-sync`).then((r) => r.data),
  runRemindersNow: () => api.post("/agendamentos-pro/reminders/run").then((r) => r.data),
  getSchedulingReports: (params) => api.get("/agendamentos-pro/reports", { params }).then((r) => r.data),

  // ===== PÚBLICO CLIENTE =====
  publicGetCalendar: (slug) => openApi.get(`/public/scheduling/calendar/${slug}`).then((r) => r.data),
  publicGetCalendarSlots: (slug, params) =>
    openApi.get(`/public/scheduling/calendar/${slug}/slots`, { params }).then((r) => r.data),
  publicCreateBooking: (slug, data) =>
    openApi.post(`/public/scheduling/calendar/${slug}/book`, data).then((r) => r.data),
  publicGetAppointment: (token) => openApi.get(`/public/scheduling/appointment/${token}`).then((r) => r.data),
  publicGetRescheduleSlots: (token, date) =>
    openApi.get(`/public/scheduling/appointment/${token}/slots`, { params: { date } }).then((r) => r.data),
  publicManageAppointmentAction: (token, data) =>
    openApi.post(`/public/scheduling/appointment/${token}/action`, data).then((r) => r.data),

  // ===== INSTÂNCIAS PRO =====
  listWhatsApps: () => api.get("/whatsapp/").then((r) => r.data),
  getHealthDashboard: () => api.get("/instancias-pro/health").then((r) => r.data),
  syncHealth: () => api.post("/instancias-pro/health/sync").then((r) => r.data),

  listWarmupPlans: () => api.get("/instancias-pro/warmup").then((r) => r.data),
  saveWarmupPlan: (data, id) =>
    (id ? api.put(`/instancias-pro/warmup/${id}`, data) : api.post("/instancias-pro/warmup", data)).then((r) => r.data),
  recordWarmupCycle: (id, data) => api.post(`/instancias-pro/warmup/${id}/cycle`, data).then((r) => r.data),

  getUsageSummary: (month) => api.get("/instancias-pro/usage", { params: month ? { month } : {} }).then((r) => r.data),
  updateUsageBudget: (data) => api.put("/instancias-pro/usage/budget", data).then((r) => r.data),
  logChannelUsage: (data) => api.post("/instancias-pro/usage/log", data).then((r) => r.data),
  calculateMetaCoex: (data) => api.post("/instancias-pro/calculator", data).then((r) => r.data),

  listMetaTemplates: (whatsappId) =>
    api.get("/instancias-pro/templates", { params: whatsappId ? { whatsappId } : {} }).then((r) => r.data),
  syncMetaTemplates: (whatsappId) => api.get(`/whatsapp/sync-templates/${whatsappId}`).then((r) => r.data),
  submitMetaTemplate: (data) => api.post("/instancias-pro/templates", data).then((r) => r.data),

  listMonitoredGroups: (whatsappId) =>
    api.get("/instancias-pro/groups", { params: whatsappId ? { whatsappId } : {} }).then((r) => r.data),
  updateMonitoredGroup: (id, data) => api.put(`/instancias-pro/groups/${id}`, data).then((r) => r.data),

  listHistoryImports: (whatsappId) =>
    api.get("/instancias-pro/history-imports", { params: whatsappId ? { whatsappId } : {} }).then((r) => r.data),
  startHistoryImport: (data) => api.post("/instancias-pro/history-imports", data).then((r) => r.data),

  // ===== GOVERNANÇA =====
  getGovernance: () => api.get("/phase4/governance").then((r) => r.data),
  savePermissions: (data) => api.put("/phase4/governance/permissions", data).then((r) => r.data)
};

export default phase4Service;
