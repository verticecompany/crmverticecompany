import { Request, Response } from "express";
import AppError from "../errors/AppError";
import Company from "../models/Company";
import WlCoupon from "../models/WlCoupon";
import WlTenantSubscription from "../models/WlTenantSubscription";
import WlMonthlyBillingRun from "../models/WlMonthlyBillingRun";
import WlBillingInvoice from "../models/WlBillingInvoice";
import WlWalletCommission from "../models/WlWalletCommission";
import {
  appendPhase5AuditLog,
  assertPhase5Permission,
  getPhase5RolePermissions,
  listPhase5AuditLogs,
  updatePhase5RolePermissions
} from "../services/Phase5Services/Phase5PermissionsAndAuditService";
import {
  getWlDashboardMetrics,
  issueInvoiceNfse,
  listCatalogProducts,
  listPlansWithQuotas,
  listPriceTables,
  reconcileExternalInvoice,
  runBillingCollectionCadence,
  runMonthlyBillingForTenant,
  runMonthlyBillingTurnAllTenants,
  saveCatalogProduct,
  savePlanQuota,
  savePriceTable
} from "../services/Phase5Services/WlBillingService";
import {
  createTransaction,
  getCashFlowSummary,
  issueOperationalNfse,
  listBankAccounts,
  listCategories,
  listTransactions,
  reconcileBankStatement,
  saveBankAccount,
  saveCategory,
  settleTransaction
} from "../services/Phase5Services/TenantFinanceService";

function resolveWlOwnerId(req: Request): number {
  const { companyId, super: isSuper } = req.user;
  if (isSuper && req.query.ownerCompanyId) return Number(req.query.ownerCompanyId);
  return companyId;
}

// ========================= BILLING WL =========================

export const wlDashboard = async (req: Request, res: Response): Promise<Response> => {
  const ownerCompanyId = resolveWlOwnerId(req);
  await assertPhase5Permission(req.user.companyId, req.user, "viewBilling");
  const data = await getWlDashboardMetrics(ownerCompanyId);
  return res.json(data);
};

export const wlCatalogList = async (req: Request, res: Response): Promise<Response> => {
  const ownerCompanyId = resolveWlOwnerId(req);
  await assertPhase5Permission(req.user.companyId, req.user, "viewBilling");
  const [products, priceTables, plansQuotas] = await Promise.all([
    listCatalogProducts(ownerCompanyId),
    listPriceTables(ownerCompanyId),
    listPlansWithQuotas(ownerCompanyId)
  ]);
  return res.json({ products, priceTables, plansQuotas });
};

export const wlProductSave = async (req: Request, res: Response): Promise<Response> => {
  const ownerCompanyId = resolveWlOwnerId(req);
  const userId = Number(req.user.id);
  await assertPhase5Permission(req.user.companyId, req.user, "manageCatalogPricing");
  const saved = await saveCatalogProduct({
    ownerCompanyId,
    userId,
    id: req.params.id ? Number(req.params.id) : undefined,
    data: req.body || {}
  });
  return res.json(saved);
};

export const wlPriceTableSave = async (req: Request, res: Response): Promise<Response> => {
  const ownerCompanyId = resolveWlOwnerId(req);
  const userId = Number(req.user.id);
  await assertPhase5Permission(req.user.companyId, req.user, "manageCatalogPricing");
  const saved = await savePriceTable({
    ownerCompanyId,
    userId,
    id: req.params.id ? Number(req.params.id) : undefined,
    data: req.body || {}
  });
  return res.json(saved);
};

export const wlPlanQuotaSave = async (req: Request, res: Response): Promise<Response> => {
  const ownerCompanyId = resolveWlOwnerId(req);
  const userId = Number(req.user.id);
  await assertPhase5Permission(req.user.companyId, req.user, "manageCatalogPricing");
  const saved = await savePlanQuota({
    ownerCompanyId,
    userId,
    planId: Number(req.params.planId),
    data: req.body || {}
  });
  return res.json(saved);
};

export const wlCouponsList = async (req: Request, res: Response): Promise<Response> => {
  const ownerCompanyId = resolveWlOwnerId(req);
  await assertPhase5Permission(req.user.companyId, req.user, "viewBilling");
  const rows = await WlCoupon.findAll({
    where: { companyId: ownerCompanyId },
    order: [["createdAt", "DESC"]]
  });
  return res.json(rows);
};

export const wlCouponSave = async (req: Request, res: Response): Promise<Response> => {
  const ownerCompanyId = resolveWlOwnerId(req);
  const userId = Number(req.user.id);
  await assertPhase5Permission(req.user.companyId, req.user, "manageCatalogPricing");
  const data = req.body || {};
  const code = String(data.code || "").trim().toUpperCase();
  if (!code) throw new AppError("Código do cupom/reajuste é obrigatório.", 400);

  const created = await WlCoupon.create({
    companyId: ownerCompanyId,
    code,
    kind: data.kind || "coupon",
    discountType: data.discountType || "percent",
    value: Number(data.value || 0),
    maxUses: Number(data.maxUses || 100),
    targetCompanyId: data.targetCompanyId ? Number(data.targetCompanyId) : null,
    validUntil: data.validUntil ? new Date(data.validUntil) : null,
    effectiveDate: data.effectiveDate ? new Date(data.effectiveDate) : null,
    isActive: data.isActive !== false
  } as any);

  await appendPhase5AuditLog({
    companyId: ownerCompanyId,
    userId,
    action: "wl_coupon.create",
    entity: "wl_coupons",
    entityId: created.id
  });
  return res.status(201).json(created);
};

export const wlSubscriptionsList = async (req: Request, res: Response): Promise<Response> => {
  const ownerCompanyId = resolveWlOwnerId(req);
  await assertPhase5Permission(req.user.companyId, req.user, "viewBilling");
  const [subs, tenants] = await Promise.all([
    WlTenantSubscription.findAll({
      where: { ownerCompanyId },
      include: [{ model: Company, as: "targetCompany", attributes: ["id", "name", "email", "status"] }],
      order: [["id", "ASC"]]
    }),
    Company.findAll({ attributes: ["id", "name", "email", "planId", "status", "trialStatus"] })
  ]);
  return res.json({ subscriptions: subs, tenants });
};

export const wlSubscriptionSave = async (req: Request, res: Response): Promise<Response> => {
  const ownerCompanyId = resolveWlOwnerId(req);
  const userId = Number(req.user.id);
  await assertPhase5Permission(req.user.companyId, req.user, "manageSubscriptions");
  const data = req.body || {};
  const targetCompanyId = Number(data.targetCompanyId);
  if (!targetCompanyId) throw new AppError("Selecione um tenant/cliente.", 400);

  let row = await WlTenantSubscription.findOne({
    where: { ownerCompanyId, targetCompanyId }
  });
  const payload = {
    ownerCompanyId,
    targetCompanyId,
    planId: data.planId ? Number(data.planId) : row?.planId || null,
    priceTableId: data.priceTableId ? Number(data.priceTableId) : null,
    couponId: data.couponId ? Number(data.couponId) : null,
    status: data.status || "active",
    billingDay: Math.min(28, Math.max(1, Number(data.billingDay || 10))),
    trialEndsAt: data.trialEndsAt ? new Date(data.trialEndsAt) : null,
    canceledAt: data.status === "canceled" ? new Date() : null,
    cancelReason: data.cancelReason || null,
    paymentMethod: data.paymentMethod || "pix",
    creditBalance: data.creditBalance !== undefined ? Number(data.creditBalance) : row?.creditBalance || 0,
    affiliateCode: data.affiliateCode || null,
    commissionPct: Number(data.commissionPct || 0),
    splitAccountConfig: data.splitAccountConfig || {}
  };

  if (row) {
    await row.update(payload);
  } else {
    row = await WlTenantSubscription.create(payload as any);
  }

  await appendPhase5AuditLog({
    companyId: ownerCompanyId,
    userId,
    action: "wl_subscription.save",
    entity: "wl_tenant_subscriptions",
    entityId: row.id,
    details: { targetCompanyId, status: row.status }
  });
  return res.json(row);
};

export const wlMonthlyBillingList = async (req: Request, res: Response): Promise<Response> => {
  const ownerCompanyId = resolveWlOwnerId(req);
  await assertPhase5Permission(req.user.companyId, req.user, "viewBilling");
  const [runs, invoices] = await Promise.all([
    WlMonthlyBillingRun.findAll({
      where: { ownerCompanyId },
      include: [{ model: Company, as: "targetCompany", attributes: ["id", "name"] }],
      order: [["calculatedAt", "DESC"]],
      limit: 100
    }),
    WlBillingInvoice.findAll({
      where: { ownerCompanyId },
      include: [{ model: Company, as: "targetCompany", attributes: ["id", "name"] }],
      order: [["dueDate", "DESC"]],
      limit: 150
    })
  ]);
  return res.json({ runs, invoices });
};

export const wlMonthlyBillingRun = async (req: Request, res: Response): Promise<Response> => {
  const ownerCompanyId = resolveWlOwnerId(req);
  const userId = Number(req.user.id);
  await assertPhase5Permission(req.user.companyId, req.user, "runMonthlyBilling");
  const periodMonth = String(req.body?.periodMonth || new Date().toISOString().slice(0, 7));

  if (req.body?.targetCompanyId) {
    const resSingle = await runMonthlyBillingForTenant({
      ownerCompanyId,
      targetCompanyId: Number(req.body.targetCompanyId),
      periodMonth,
      userId
    });
    return res.json({ periodMonth, results: [resSingle] });
  }

  const results = await runMonthlyBillingTurnAllTenants({
    ownerCompanyId,
    periodMonth,
    userId
  });
  return res.json({ periodMonth, results });
};

export const wlInvoiceReconcileExternal = async (req: Request, res: Response): Promise<Response> => {
  const ownerCompanyId = resolveWlOwnerId(req);
  const userId = Number(req.user.id);
  await assertPhase5Permission(req.user.companyId, req.user, "reconcileInvoices");
  const updated = await reconcileExternalInvoice({
    ownerCompanyId,
    invoiceId: Number(req.params.id),
    userId,
    paidAmount: req.body?.paidAmount !== undefined ? Number(req.body.paidAmount) : undefined,
    note: String(req.body?.note || "Pagamento externo confirmado — baixa manual")
  });
  return res.json(updated);
};

export const wlInvoiceIssueNfse = async (req: Request, res: Response): Promise<Response> => {
  const ownerCompanyId = resolveWlOwnerId(req);
  const userId = Number(req.user.id);
  await assertPhase5Permission(req.user.companyId, req.user, "issueNfse");
  const updated = await issueInvoiceNfse({
    ownerCompanyId,
    invoiceId: Number(req.params.id),
    userId
  });
  return res.json(updated);
};

export const wlRunCadenceNow = async (req: Request, res: Response): Promise<Response> => {
  const ownerCompanyId = resolveWlOwnerId(req);
  await assertPhase5Permission(req.user.companyId, req.user, "runMonthlyBilling");
  const result = await runBillingCollectionCadence(ownerCompanyId);
  return res.json(result);
};

export const wlWalletCommissionsList = async (req: Request, res: Response): Promise<Response> => {
  const ownerCompanyId = resolveWlOwnerId(req);
  await assertPhase5Permission(req.user.companyId, req.user, "viewBilling");
  const rows = await WlWalletCommission.findAll({
    where: { ownerCompanyId },
    order: [["createdAt", "DESC"]],
    limit: 150
  });
  return res.json(rows);
};

export const wlWalletEntryCreate = async (req: Request, res: Response): Promise<Response> => {
  const ownerCompanyId = resolveWlOwnerId(req);
  const userId = Number(req.user.id);
  await assertPhase5Permission(req.user.companyId, req.user, "manageWalletCommissions");
  const data = req.body || {};
  const amount = Math.max(0, Number(data.amount || 0));
  const entryType = String(data.entryType || "wallet_credit");

  const entry = await WlWalletCommission.create({
    ownerCompanyId,
    targetCompanyId: data.targetCompanyId ? Number(data.targetCompanyId) : null,
    invoiceId: data.invoiceId ? Number(data.invoiceId) : null,
    entryType,
    affiliateCode: data.affiliateCode || null,
    amount,
    description: data.description || entryType,
    status: "settled",
    settledAt: new Date()
  } as any);

  if (entryType === "wallet_credit" && data.targetCompanyId) {
    const sub = await WlTenantSubscription.findOne({
      where: { ownerCompanyId, targetCompanyId: Number(data.targetCompanyId) }
    });
    if (sub) {
      await sub.update({ creditBalance: Number(sub.creditBalance || 0) + amount });
    }
  }

  await appendPhase5AuditLog({
    companyId: ownerCompanyId,
    userId,
    action: `wl_wallet.${entryType}`,
    entity: "wl_wallet_commissions",
    entityId: entry.id,
    details: { amount, targetCompanyId: data.targetCompanyId }
  });
  return res.status(201).json(entry);
};

// ========================= FINANCEIRO OPERACIONAL DO TENANT =========================

export const finCashFlow = async (req: Request, res: Response): Promise<Response> => {
  const { companyId } = req.user;
  await assertPhase5Permission(companyId, req.user, "viewOperationalFinance");
  const summary = await getCashFlowSummary({
    companyId,
    from: req.query.from ? String(req.query.from) : undefined,
    to: req.query.to ? String(req.query.to) : undefined
  });
  return res.json(summary);
};

export const finCategoriesList = async (req: Request, res: Response): Promise<Response> => {
  const { companyId } = req.user;
  await assertPhase5Permission(companyId, req.user, "viewOperationalFinance");
  return res.json(await listCategories(companyId));
};

export const finCategorySave = async (req: Request, res: Response): Promise<Response> => {
  const { companyId, id } = req.user;
  await assertPhase5Permission(companyId, req.user, "manageOperationalFinance");
  return res.json(
    await saveCategory({ companyId, userId: Number(id), id: req.params.id ? Number(req.params.id) : undefined, data: req.body })
  );
};

export const finBanksList = async (req: Request, res: Response): Promise<Response> => {
  const { companyId } = req.user;
  await assertPhase5Permission(companyId, req.user, "viewOperationalFinance");
  return res.json(await listBankAccounts(companyId));
};

export const finBankSave = async (req: Request, res: Response): Promise<Response> => {
  const { companyId, id } = req.user;
  await assertPhase5Permission(companyId, req.user, "manageOperationalFinance");
  return res.json(
    await saveBankAccount({ companyId, userId: Number(id), id: req.params.id ? Number(req.params.id) : undefined, data: req.body })
  );
};

export const finTransactionsList = async (req: Request, res: Response): Promise<Response> => {
  const { companyId } = req.user;
  await assertPhase5Permission(companyId, req.user, "viewOperationalFinance");
  return res.json(
    await listTransactions({
      companyId,
      type: req.query.type ? String(req.query.type) : undefined,
      status: req.query.status ? String(req.query.status) : undefined
    })
  );
};

export const finTransactionCreate = async (req: Request, res: Response): Promise<Response> => {
  const { companyId, id } = req.user;
  await assertPhase5Permission(companyId, req.user, "manageOperationalFinance");
  return res.status(201).json(await createTransaction({ companyId, userId: Number(id), data: req.body }));
};

export const finTransactionSettle = async (req: Request, res: Response): Promise<Response> => {
  const { companyId, id } = req.user;
  await assertPhase5Permission(companyId, req.user, "manageOperationalFinance");
  return res.json(
    await settleTransaction({
      companyId,
      userId: Number(id),
      transactionId: Number(req.params.id),
      bankAccountId: req.body?.bankAccountId ? Number(req.body.bankAccountId) : undefined,
      paidAmount: req.body?.paidAmount !== undefined ? Number(req.body.paidAmount) : undefined
    })
  );
};

export const finTransactionReconcile = async (req: Request, res: Response): Promise<Response> => {
  const { companyId, id } = req.user;
  await assertPhase5Permission(companyId, req.user, "manageOperationalFinance");
  return res.json(
    await reconcileBankStatement({
      companyId,
      userId: Number(id),
      transactionId: Number(req.params.id),
      bankStatementRef: req.body?.bankStatementRef
    })
  );
};

export const finTransactionNfse = async (req: Request, res: Response): Promise<Response> => {
  const { companyId, id } = req.user;
  await assertPhase5Permission(companyId, req.user, "issueNfse");
  return res.json(
    await issueOperationalNfse({
      companyId,
      userId: Number(id),
      transactionId: Number(req.params.id)
    })
  );
};

export const phase5GovernanceGet = async (req: Request, res: Response): Promise<Response> => {
  const { companyId } = req.user;
  const [permissions, auditLogs] = await Promise.all([
    getPhase5RolePermissions(companyId),
    listPhase5AuditLogs(companyId, 80)
  ]);
  return res.json({ permissions, auditLogs });
};

export const phase5PermissionsSave = async (req: Request, res: Response): Promise<Response> => {
  const { companyId, id } = req.user;
  if (String(req.user.profile || "").toLowerCase() !== "admin" && !(req.user as any).super) {
    throw new AppError("Apenas administradores podem alterar permissões da Fase 5.", 403);
  }
  const next = await updatePhase5RolePermissions(companyId, Number(id), req.body || {});
  return res.json(next);
};
