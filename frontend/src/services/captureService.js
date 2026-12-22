import api, { openApi } from "./api";
import { getBackendUrl } from "../config";

const captureService = {
  // Options & Overview
  getOptions: async () => {
    const { data } = await api.get("/capture/options");
    return data;
  },
  getOverview: async () => {
    const { data } = await api.get("/capture/overview");
    return data;
  },

  // 1.1 Capture Forms
  listForms: async () => {
    const { data } = await api.get("/capture/forms");
    return data;
  },
  getForm: async (id) => {
    const { data } = await api.get(`/capture/forms/${id}`);
    return data;
  },
  createForm: async (payload) => {
    const { data } = await api.post("/capture/forms", payload);
    return data;
  },
  updateForm: async (id, payload) => {
    const { data } = await api.put(`/capture/forms/${id}`, payload);
    return data;
  },
  duplicateForm: async (id) => {
    const { data } = await api.post(`/capture/forms/${id}/duplicate`);
    return data;
  },
  deleteForm: async (id) => {
    const { data } = await api.delete(`/capture/forms/${id}`);
    return data;
  },
  listSubmissions: async (params = {}) => {
    const { data } = await api.get("/capture/submissions", { params });
    return data;
  },
  reprocessSubmission: async (id) => {
    const { data } = await api.post(`/capture/submissions/${id}/reprocess`);
    return data;
  },

  // Public Form & LP helpers (no auth)
  getPublicForm: async (slug) => {
    const { data } = await openApi.get(`/capture/public/forms/${slug}`);
    return data;
  },
  submitPublicForm: async (slug, payload) => {
    const { data } = await openApi.post(`/capture/public/forms/${slug}/submit`, payload);
    return data;
  },
  uploadPublicFormFile: async (slug, file) => {
    const formData = new FormData();
    formData.append("file", file);
    const { data } = await openApi.post(`/capture/public/forms/${slug}/upload`, formData, {
      headers: { "Content-Type": "multipart/form-data" }
    });
    return data;
  },
  getFormPublicUrl: (slug) => {
    const origin = typeof window !== "undefined" ? window.location.origin : "";
    return `${origin}/f/${slug}`;
  },
  getFormEmbedScriptUrl: (slug) => {
    const backendUrl = String(getBackendUrl() || "").replace(/\/+$/, "");
    return `${backendUrl}/capture/public/forms/${slug}/embed.js`;
  },

  // 1.2 Meta Lead Ads
  listMetaPages: async () => {
    const { data } = await api.get("/capture/meta/pages");
    return data;
  },
  connectMetaPage: async (payload) => {
    const { data } = await api.post("/capture/meta/pages", payload);
    return data;
  },
  deleteMetaPage: async (id) => {
    const { data } = await api.delete(`/capture/meta/pages/${id}`);
    return data;
  },
  importExistingMetaPages: async () => {
    const { data } = await api.post("/capture/meta/pages/import-existing");
    return data;
  },
  syncMetaForms: async (pageConnId) => {
    const { data } = await api.post(`/capture/meta/pages/${pageConnId}/sync-forms`);
    return data;
  },
  listMetaForms: async () => {
    const { data } = await api.get("/capture/meta/forms");
    return data;
  },
  updateMetaForm: async (id, payload) => {
    const { data } = await api.put(`/capture/meta/forms/${id}`, payload);
    return data;
  },
  importRetroactiveLeads: async (formId, payload) => {
    const { data } = await api.post(`/capture/meta/forms/${formId}/import`, payload);
    return data;
  },
  getTrafficDashboard: async (params = {}) => {
    const { data } = await api.get("/capture/meta/traffic-dashboard", { params });
    return data;
  },

  // 1.3 Meta CAPI
  saveCapiConfig: async (payload) => {
    const { data } = await api.post("/capture/capi/config", payload);
    return data;
  },
  listCapiLogs: async (params = {}) => {
    const { data } = await api.get("/capture/capi/logs", { params });
    return data;
  },
  sendTestCapiEvent: async (payload) => {
    const { data } = await api.post("/capture/capi/test", payload);
    return data;
  },

  // 1.4 Tracking Links (UTM)
  listTrackingLinks: async () => {
    const { data } = await api.get("/capture/tracking-links");
    return data;
  },
  createTrackingLink: async (payload) => {
    const { data } = await api.post("/capture/tracking-links", payload);
    return data;
  },
  updateTrackingLink: async (id, payload) => {
    const { data } = await api.put(`/capture/tracking-links/${id}`, payload);
    return data;
  },
  deleteTrackingLink: async (id) => {
    const { data } = await api.delete(`/capture/tracking-links/${id}`);
    return data;
  },
  getTrackingShortUrl: (slug) => {
    const backendUrl = String(getBackendUrl() || "").replace(/\/+$/, "");
    return `${backendUrl}/r/${slug}`;
  },

  // 1.5 Landing Pages
  listLandingPages: async () => {
    const { data } = await api.get("/capture/landing-pages");
    return data;
  },
  createLandingPage: async (payload) => {
    const { data } = await api.post("/capture/landing-pages", payload);
    return data;
  },
  updateLandingPage: async (id, payload) => {
    const { data } = await api.put(`/capture/landing-pages/${id}`, payload);
    return data;
  },
  deleteLandingPage: async (id) => {
    const { data } = await api.delete(`/capture/landing-pages/${id}`);
    return data;
  },
  getPublicLandingPage: async (slug) => {
    const { data } = await openApi.get(`/capture/public/landing-pages/${slug}`);
    return data;
  },
  trackPublicLandingPage: async (slug) => {
    const { data } = await openApi.post(`/capture/public/landing-pages/${slug}/track`);
    return data;
  },
  getLandingPagePublicUrl: (slug) => {
    const origin = typeof window !== "undefined" ? window.location.origin : "";
    return `${origin}/lp/${slug}`;
  },

  // Permissions & Audit
  getPermissions: async () => {
    const { data } = await api.get("/capture/permissions");
    return data;
  },
  updatePermissions: async (payload) => {
    const { data } = await api.put("/capture/permissions", payload);
    return data;
  },
  getAuditLogs: async () => {
    const { data } = await api.get("/capture/audit-logs");
    return data;
  }
};

export default captureService;
