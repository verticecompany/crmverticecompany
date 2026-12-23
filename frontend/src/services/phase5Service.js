import api from "./api";

const phase5Service = {
  // ===== BILLING WL =====
  getWlDashboard: () => api.get("/billing-wl/dashboard").then((r) => r.data),
  getWlCatalog: () => api.get("/billing-wl/catalog").then((r) => r.data),
  saveWlProduct: (data, id) =>
    (id ? api.put(`/billing-wl/products/${id}`, data) : api.post("/billing-wl/products", data)).then((r) => r.data),
  saveWlPriceTable: (data, id) =>
    (id ? api.put(`/billing-wl/price-tables/${id}`, data) : api.post("/billing-wl/price-tables", data)).then((r) => r.data),
  savePlanQuota: (planId, data) => api.put(`/billing-wl/plan-quotas/${planId}`, data).then((r) => r.data),

  listCoupons: () => api.get("/billing-wl/coupons").then((r) => r.data),
  saveCoupon: (data) => api.post("/billing-wl/coupons", data).then((r) => r.data),

  listSubscriptions: () => api.get("/billing-wl/subscriptions").then((r) => r.data),
  saveSubscription: (data) => api.post("/billing-wl/subscriptions", data).then((r) => r.data),

  listMonthlyBilling: () => api.get("/billing-wl/monthly").then((r) => r.data),
  runMonthlyBilling: (data) => api.post("/billing-wl/monthly/run", data).then((r) => r.data),
  reconcileInvoiceExternal: (id, data) =>
    api.post(`/billing-wl/invoices/${id}/reconcile-external`, data).then((r) => r.data),
  issueInvoiceNfse: (id) => api.post(`/billing-wl/invoices/${id}/nfse`).then((r) => r.data),
  runCollectionCadence: () => api.post("/billing-wl/cadence/run").then((r) => r.data),

  listWalletEntries: () => api.get("/billing-wl/wallet").then((r) => r.data),
  createWalletEntry: (data) => api.post("/billing-wl/wallet", data).then((r) => r.data),

  // ===== FINANCEIRO OPERACIONAL =====
  getCashFlow: (params) => api.get("/financeiro-pro/cashflow", { params }).then((r) => r.data),
  listFinCategories: () => api.get("/financeiro-pro/categories").then((r) => r.data),
  saveFinCategory: (data, id) =>
    (id ? api.put(`/financeiro-pro/categories/${id}`, data) : api.post("/financeiro-pro/categories", data)).then((r) => r.data),
  listFinBanks: () => api.get("/financeiro-pro/banks").then((r) => r.data),
  saveFinBank: (data, id) =>
    (id ? api.put(`/financeiro-pro/banks/${id}`, data) : api.post("/financeiro-pro/banks", data)).then((r) => r.data),
  listFinTransactions: (params) => api.get("/financeiro-pro/transactions", { params }).then((r) => r.data),
  createFinTransaction: (data) => api.post("/financeiro-pro/transactions", data).then((r) => r.data),
  settleFinTransaction: (id, data) => api.post(`/financeiro-pro/transactions/${id}/settle`, data).then((r) => r.data),
  reconcileFinTransaction: (id, data) =>
    api.post(`/financeiro-pro/transactions/${id}/reconcile`, data).then((r) => r.data),
  issueFinNfse: (id) => api.post(`/financeiro-pro/transactions/${id}/nfse`).then((r) => r.data),

  // ===== GOVERNANÇA =====
  getGovernance: () => api.get("/phase5/governance").then((r) => r.data),
  savePermissions: (data) => api.put("/phase5/governance/permissions", data).then((r) => r.data)
};

export default phase5Service;
