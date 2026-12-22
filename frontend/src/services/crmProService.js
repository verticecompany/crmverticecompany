import api, { openApi } from "./api";

const crmProService = {
  getOptions: async () => {
    const { data } = await api.get("/crm-pro/options");
    return data;
  },

  // Products & Services
  listCatalog: async () => {
    const { data } = await api.get("/crm-pro/catalog");
    return data;
  },
  saveCatalogItem: async (payload) => {
    if (payload.id) {
      const { data } = await api.put(`/crm-pro/catalog/${payload.id}`, payload);
      return data;
    }
    const { data } = await api.post("/crm-pro/catalog", payload);
    return data;
  },
  deleteCatalogItem: async (id) => {
    const { data } = await api.delete(`/crm-pro/catalog/${id}`);
    return data;
  },
  linkProductsToOpportunity: async (leadId, items, syncValue = true) => {
    const { data } = await api.put(`/crm-pro/opportunities/${leadId}/products`, { items, syncValue });
    return data;
  },

  // Cadences
  listCadences: async () => {
    const { data } = await api.get("/crm-pro/cadences");
    return data;
  },
  saveCadence: async (payload) => {
    if (payload.id) {
      const { data } = await api.put(`/crm-pro/cadences/${payload.id}`, payload);
      return data;
    }
    const { data } = await api.post("/crm-pro/cadences", payload);
    return data;
  },
  deleteCadence: async (id) => {
    const { data } = await api.delete(`/crm-pro/cadences/${id}`);
    return data;
  },
  enrollCadence: async (cadenceId, payload) => {
    const { data } = await api.post(`/crm-pro/cadences/${cadenceId}/enroll`, payload);
    return data;
  },
  runCadencesNow: async () => {
    const { data } = await api.post("/crm-pro/cadences/run-now");
    return data;
  },

  // Recovery Campaigns
  listRecovery: async () => {
    const { data } = await api.get("/crm-pro/recovery");
    return data;
  },
  saveRecovery: async (payload) => {
    if (payload.id) {
      const { data } = await api.put(`/crm-pro/recovery/${payload.id}`, payload);
      return data;
    }
    const { data } = await api.post("/crm-pro/recovery", payload);
    return data;
  },
  deleteRecovery: async (id) => {
    const { data } = await api.delete(`/crm-pro/recovery/${id}`);
    return data;
  },
  runRecovery: async (id) => {
    const { data } = await api.post(`/crm-pro/recovery/${id}/run`);
    return data;
  },

  // Documents & Proposals
  listDocumentTemplates: async () => {
    const { data } = await api.get("/crm-pro/document-templates");
    return data;
  },
  saveDocumentTemplate: async (payload) => {
    if (payload.id) {
      const { data } = await api.put(`/crm-pro/document-templates/${payload.id}`, payload);
      return data;
    }
    const { data } = await api.post("/crm-pro/document-templates", payload);
    return data;
  },
  deleteDocumentTemplate: async (id) => {
    const { data } = await api.delete(`/crm-pro/document-templates/${id}`);
    return data;
  },
  listDocuments: async () => {
    const { data } = await api.get("/crm-pro/documents");
    return data;
  },
  createDocument: async (payload) => {
    const { data } = await api.post("/crm-pro/documents", payload);
    return data;
  },
  sendDocument: async (id, payload = {}) => {
    const { data } = await api.post(`/crm-pro/documents/${id}/send`, payload);
    return data;
  },
  deleteDocument: async (id) => {
    const { data } = await api.delete(`/crm-pro/documents/${id}`);
    return data;
  },
  getPublicDocument: async (token) => {
    const { data } = await openApi.get(`/crm-pro/public/documents/${token}`);
    return data;
  },
  signPublicDocument: async (token, payload) => {
    const { data } = await openApi.post(`/crm-pro/public/documents/${token}/sign`, payload);
    return data;
  },

  // Loss Reasons, Forecast & Reports
  listLossReasons: async () => {
    const { data } = await api.get("/crm-pro/loss-reasons");
    return data;
  },
  saveLossReason: async (payload) => {
    if (payload.id) {
      const { data } = await api.put(`/crm-pro/loss-reasons/${payload.id}`, payload);
      return data;
    }
    const { data } = await api.post("/crm-pro/loss-reasons", payload);
    return data;
  },
  deleteLossReason: async (id) => {
    const { data } = await api.delete(`/crm-pro/loss-reasons/${id}`);
    return data;
  },
  getReportsForecast: async (params = {}) => {
    const { data } = await api.get("/crm-pro/reports/forecast", { params });
    return data;
  },
  listScheduledReports: async () => {
    const { data } = await api.get("/crm-pro/reports/scheduled");
    return data;
  },
  saveScheduledReport: async (payload) => {
    if (payload.id) {
      const { data } = await api.put(`/crm-pro/reports/scheduled/${payload.id}`, payload);
      return data;
    }
    const { data } = await api.post("/crm-pro/reports/scheduled", payload);
    return data;
  },
  sendReportNow: async (id) => {
    const { data } = await api.post(`/crm-pro/reports/scheduled/${id}/send-now`);
    return data;
  },
  deleteScheduledReport: async (id) => {
    const { data } = await api.delete(`/crm-pro/reports/scheduled/${id}`);
    return data;
  },

  // Base Cleanup
  previewBaseCleanup: async (inactiveDays = 60) => {
    const { data } = await api.get("/crm-pro/cleanup/preview", { params: { inactiveDays } });
    return data;
  },
  executeBaseCleanup: async (payload) => {
    const { data } = await api.post("/crm-pro/cleanup/execute", payload);
    return data;
  },

  // Automations Pro
  listAutomations: async () => {
    const { data } = await api.get("/crm-pro/automations");
    return data;
  },
  saveAutomation: async (payload) => {
    if (payload.id) {
      const { data } = await api.put(`/crm-pro/automations/${payload.id}`, payload);
      return data;
    }
    const { data } = await api.post("/crm-pro/automations", payload);
    return data;
  },
  deleteAutomation: async (id) => {
    const { data } = await api.delete(`/crm-pro/automations/${id}`);
    return data;
  },
  runTimedAutomations: async () => {
    const { data } = await api.post("/crm-pro/automations/run-timed");
    return data;
  },

  // Governance
  getPermissions: async () => {
    const { data } = await api.get("/crm-pro/permissions");
    return data;
  },
  updatePermissions: async (payload) => {
    const { data } = await api.put("/crm-pro/permissions", payload);
    return data;
  },
  getAuditLogs: async () => {
    const { data } = await api.get("/crm-pro/audit-logs");
    return data;
  }
};

export default crmProService;
