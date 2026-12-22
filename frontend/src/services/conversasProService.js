import api, { openApi } from "./api";

const conversasProService = {
  // Presença e Jornada
  getPresence: async () => {
    const { data } = await api.get("/conversas-pro/presence");
    return data;
  },
  updateMyPresence: async (payload) => {
    const { data } = await api.put("/conversas-pro/presence", payload);
    return data;
  },
  getJourneyReport: async (params = {}) => {
    const { data } = await api.get("/conversas-pro/journey", { params });
    return data;
  },

  // Painel Operacional & Janela 24h
  getOperationalPanel: async (params = {}) => {
    const { data } = await api.get("/conversas-pro/panel", { params });
    return data;
  },
  getOfficialTemplates: async () => {
    const { data } = await api.get("/conversas-pro/templates/official");
    return data;
  },
  extend24hWindow: async (ticketId, payload) => {
    const { data } = await api.post(`/conversas-pro/tickets/${ticketId}/extend-24h`, payload);
    return data;
  },
  updateTicketPriority: async (ticketId, priority) => {
    const { data } = await api.put(`/conversas-pro/tickets/${ticketId}/priority`, { priority });
    return data;
  },
  analyzeSentiment: async (ticketId) => {
    const { data } = await api.post(`/conversas-pro/tickets/${ticketId}/analyze-sentiment`);
    return data;
  },

  // Supervisão, SLA & Chamadas
  getSupervision: async (params = {}) => {
    const { data } = await api.get("/conversas-pro/supervision", { params });
    return data;
  },
  listSlaPolicies: async () => {
    const { data } = await api.get("/conversas-pro/sla-policies");
    return data;
  },
  saveSlaPolicy: async (payload) => {
    if (payload.id) {
      const { data } = await api.put(`/conversas-pro/sla-policies/${payload.id}`, payload);
      return data;
    }
    const { data } = await api.post("/conversas-pro/sla-policies", payload);
    return data;
  },
  deleteSlaPolicy: async (id) => {
    const { data } = await api.delete(`/conversas-pro/sla-policies/${id}`);
    return data;
  },
  listCalls: async (params = {}) => {
    const { data } = await api.get("/conversas-pro/calls", { params });
    return data;
  },
  transcribeCall: async (id, payload = {}) => {
    const { data } = await api.post(`/conversas-pro/calls/${id}/transcribe`, payload);
    return data;
  },

  // Pesquisas de Satisfação
  listSurveys: async () => {
    const { data } = await api.get("/conversas-pro/surveys");
    return data;
  },
  saveSurvey: async (payload) => {
    if (payload.id) {
      const { data } = await api.put(`/conversas-pro/surveys/${payload.id}`, payload);
      return data;
    }
    const { data } = await api.post("/conversas-pro/surveys", payload);
    return data;
  },
  deleteSurvey: async (id) => {
    const { data } = await api.delete(`/conversas-pro/surveys/${id}`);
    return data;
  },
  getSurveyResults: async (params = {}) => {
    const { data } = await api.get("/conversas-pro/surveys/results", { params });
    return data;
  },
  getPublicSurvey: async (token) => {
    const { data } = await openApi.get(`/conversas-pro/public/surveys/${token}`);
    return data;
  },
  submitPublicSurvey: async (token, answers) => {
    const { data } = await openApi.post(`/conversas-pro/public/surveys/${token}/submit`, { answers });
    return data;
  },

  // Histórico, Painel do Contato & Kanban Personalizável
  searchHistory: async (params = {}) => {
    const { data } = await api.get("/conversas-pro/history", { params });
    return data;
  },
  getContactPanel: async (ticketId) => {
    const { data } = await api.get(`/conversas-pro/contact-panel/${ticketId}`);
    return data;
  },
  updateContactAiMemory: async (contactId, aiMemory) => {
    const { data } = await api.put(`/conversas-pro/contacts/${contactId}/ai-memory`, { aiMemory });
    return data;
  },
  getKanbanBoard: async (groupBy) => {
    const { data } = await api.get("/conversas-pro/kanban", { params: { groupBy } });
    return data;
  },
  saveKanbanConfig: async (payload) => {
    const { data } = await api.put("/conversas-pro/kanban/config", payload);
    return data;
  },
  moveKanbanCard: async (ticketId, payload) => {
    const { data } = await api.put(`/conversas-pro/kanban/${ticketId}/move`, payload);
    return data;
  },

  // Composer helpers
  sendComposerLocation: async (ticketId, payload) => {
    const { data } = await api.post(`/conversas-pro/composer/${ticketId}/location`, payload);
    return data;
  },
  scheduleComposerMessage: async (ticketId, payload) => {
    const { data } = await api.post(`/conversas-pro/composer/${ticketId}/schedule`, payload);
    return data;
  },
  createMentionNote: async (ticketId, payload) => {
    const { data } = await api.post(`/conversas-pro/composer/${ticketId}/mention`, payload);
    return data;
  },

  // Governança
  getPermissions: async () => {
    const { data } = await api.get("/conversas-pro/permissions");
    return data;
  },
  updatePermissions: async (payload) => {
    const { data } = await api.put("/conversas-pro/permissions", payload);
    return data;
  },
  getAuditLogs: async () => {
    const { data } = await api.get("/conversas-pro/audit-logs");
    return data;
  }
};

export default conversasProService;
