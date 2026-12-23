import api, { openApi } from "./api";

const phase6Service = {
  // Webhooks & API Logs
  getWebhooksAndCatalog: (webhookId) =>
    api.get("/plataforma/webhooks", { params: webhookId ? { webhookId } : {} }).then((r) => r.data),
  saveWebhook: (data, id) =>
    (id ? api.put(`/plataforma/webhooks/${id}`, data) : api.post("/plataforma/webhooks", data)).then((r) => r.data),
  deleteWebhook: (id) => api.delete(`/plataforma/webhooks/${id}`).then((r) => r.data),
  testWebhook: (id, eventName) => api.post(`/plataforma/webhooks/${id}/test`, { eventName }).then((r) => r.data),
  retryWebhooksNow: () => api.post("/plataforma/webhooks/retry-now").then((r) => r.data),
  getApiLogsAndTokens: () => api.get("/plataforma/api-logs").then((r) => r.data),

  // Custom Fields (3 níveis)
  listCustomFields: (entityType) =>
    api.get("/plataforma/custom-fields", { params: entityType ? { entityType } : {} }).then((r) => r.data),
  saveCustomField: (data, id) =>
    (id ? api.put(`/plataforma/custom-fields/${id}`, data) : api.post("/plataforma/custom-fields", data)).then((r) => r.data),

  // Papéis Customizados & Departamentos
  listRolesAndAudit: () => api.get("/plataforma/roles").then((r) => r.data),
  saveCustomRole: (data, id) =>
    (id ? api.put(`/plataforma/roles/${id}`, data) : api.post("/plataforma/roles", data)).then((r) => r.data),
  listDepartments: () => api.get("/plataforma/departments").then((r) => r.data),
  saveDepartment: (data, id) =>
    (id ? api.put(`/plataforma/departments/${id}`, data) : api.post("/plataforma/departments", data)).then((r) => r.data),

  // LGPD
  listLgpdRecords: () => api.get("/plataforma/lgpd").then((r) => r.data),
  registerLgpdRecord: (data) => api.post("/plataforma/lgpd", data).then((r) => r.data),
  checkBlacklist: (identifier) =>
    api.get("/plataforma/lgpd/blacklist-check", { params: { identifier } }).then((r) => r.data),
  exportContactDossier: (contactId) => api.post(`/plataforma/lgpd/export/${contactId}`).then((r) => r.data),
  anonymizeContact: (contactId, reason) =>
    api.post(`/plataforma/lgpd/anonymize/${contactId}`, { reason }).then((r) => r.data),

  // Embed / Widget / SDK
  listEmbeds: () => api.get("/plataforma/embeds").then((r) => r.data),
  saveEmbed: (data, id) =>
    (id ? api.put(`/plataforma/embeds/${id}`, data) : api.post("/plataforma/embeds", data)).then((r) => r.data),
  publicAccessEmbed: (key, origin) =>
    openApi.get(`/public/embed/${key}`, { params: origin ? { origin } : {} }).then((r) => r.data),

  // Áudios, Importação Legado & Central de Ajuda
  listAudios: () => api.get("/plataforma/audios").then((r) => r.data),
  saveAudio: (data) => api.post("/plataforma/audios", data).then((r) => r.data),
  deleteAudio: (id) => api.delete(`/plataforma/audios/${id}`).then((r) => r.data),
  importLegacyBatch: (data) => api.post("/plataforma/legacy-import", data).then((r) => r.data),

  listHelpTickets: () => api.get("/plataforma/help-tickets").then((r) => r.data),
  createHelpTicket: (data) => api.post("/plataforma/help-tickets", data).then((r) => r.data),
  resolveHelpTicket: (id, data) => api.put(`/plataforma/help-tickets/${id}`, data).then((r) => r.data),
  listKbAndRoadmap: () => api.get("/plataforma/kb").then((r) => r.data),
  saveKbArticle: (data) => api.post("/plataforma/kb", data).then((r) => r.data)
};

export default phase6Service;
