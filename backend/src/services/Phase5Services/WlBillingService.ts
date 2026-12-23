import crypto from "crypto";
import { Op } from "sequelize";
import AppError from "../../errors/AppError";
import Company from "../../models/Company";
import Plan from "../../models/Plan";
import User from "../../models/User";
import Whatsapp from "../../models/Whatsapp";
import BrainTokenLog from "../../models/BrainTokenLog";
import ChannelUsageLog from "../../models/ChannelUsageLog";
import WlBillableProduct from "../../models/WlBillableProduct";
import WlPriceTable from "../../models/WlPriceTable";
import WlPlanQuota from "../../models/WlPlanQuota";
import WlCoupon from "../../models/WlCoupon";
import WlTenantSubscription from "../../models/WlTenantSubscription";
import WlMonthlyBillingRun from "../../models/WlMonthlyBillingRun";
import WlBillingInvoice from "../../models/WlBillingInvoice";
import WlWalletCommission from "../../models/WlWalletCommission";
import { appendPhase5AuditLog } from "./Phase5PermissionsAndAuditService";

export type UsageSnapshot = {
  users: number;
  instances: number;
  officialChannels: number;
  storageMb: number;
  aiCredits: number;
  smsCredits: number;
};

export type PureBillingCalcInput = {
  basePlanAmount: number;
  planModules: Record<string, boolean>;
  modulePricing: Record<string, { enabled?: boolean; price?: number }>;
  quotas: {
    includedUsers: number;
    includedConnections: number;
    includedStorageMb: number;
    includedAiCredits: number;
    includedSmsCredits: number;
  };
  overageRates: {
    user?: number;
    instance?: number;
    storageGb?: number;
    aiCredit?: number;
    sms?: number;
  };
  usage: UsageSnapshot;
  coupon?: { discountType?: string; value?: number } | null;
  availableCreditBalance?: number;
  estimatedBaseCost?: number;
};

/**
 * MOTOR DETERMINÍSTICO DE APURAÇÃO BILLING WL (Regras Aprendidas):
 * 1) Cota inclusa real configurada por plano (nunca cobra dentro da cota).
 * 2) Excedente cobrado somente acima da cota: Math.max(0, usado - incluso) * taxa.
 * 3) Módulo pago só cobra se enabled === true no plano/quota E price > 0 definido.
 */
export function computeDeterministicTenantBill(input: PureBillingCalcInput) {
  const basePlanAmount = Math.max(0, Number(input.basePlanAmount || 0));

  // 1) Módulos pagos: só cobra se habilitado E preço > 0
  let enabledModulesAmount = 0;
  const moduleCharges: Array<{ key: string; price: number }> = [];
  for (const [modKey, cfg] of Object.entries(input.modulePricing || {})) {
    const planFlagActive =
      input.planModules[modKey] !== undefined ? Boolean(input.planModules[modKey]) : true;
    const isEnabled = cfg?.enabled === true && planFlagActive;
    const price = Number(cfg?.price || 0);
    if (isEnabled && price > 0) {
      enabledModulesAmount += price;
      moduleCharges.push({ key: modKey, price: Math.round(price * 100) / 100 });
    }
  }
  enabledModulesAmount = Math.round(enabledModulesAmount * 100) / 100;

  // 2) Excedentes estritamente acima da cota inclusa
  const overUsers = Math.max(0, Number(input.usage.users || 0) - Math.max(0, Number(input.quotas.includedUsers || 0)));
  const overInstances = Math.max(
    0,
    Number(input.usage.instances || 0) - Math.max(0, Number(input.quotas.includedConnections || 0))
  );
  const overStorageGb = Math.max(
    0,
    Math.ceil((Number(input.usage.storageMb || 0) - Math.max(0, Number(input.quotas.includedStorageMb || 0))) / 1024)
  );
  const overAi = Math.max(
    0,
    Number(input.usage.aiCredits || 0) - Math.max(0, Number(input.quotas.includedAiCredits || 0))
  );
  const overSms = Math.max(
    0,
    Number(input.usage.smsCredits || 0) - Math.max(0, Number(input.quotas.includedSmsCredits || 0))
  );

  const rates = input.overageRates || {};
  const userOverageCost = Math.round(overUsers * Math.max(0, Number(rates.user || 0)) * 100) / 100;
  const instanceOverageCost = Math.round(overInstances * Math.max(0, Number(rates.instance || 0)) * 100) / 100;
  const storageOverageCost = Math.round(overStorageGb * Math.max(0, Number(rates.storageGb || 0)) * 100) / 100;
  const aiOverageCost = Math.round(overAi * Math.max(0, Number(rates.aiCredit || 0)) * 100) / 100;
  const smsOverageCost = Math.round(overSms * Math.max(0, Number(rates.sms || 0)) * 100) / 100;

  const overageAmount =
    Math.round(
      (userOverageCost + instanceOverageCost + storageOverageCost + aiOverageCost + smsOverageCost) * 100
    ) / 100;

  const grossSubtotal = Math.round((basePlanAmount + enabledModulesAmount + overageAmount) * 100) / 100;

  // 3) Desconto por cupom
  let discountAmount = 0;
  if (input.coupon && Number(input.coupon.value || 0) > 0) {
    const val = Number(input.coupon.value || 0);
    discountAmount =
      input.coupon.discountType === "fixed"
        ? Math.min(grossSubtotal, val)
        : Math.round(((grossSubtotal * Math.min(100, val)) / 100) * 100) / 100;
  }

  const afterDiscount = Math.max(0, Math.round((grossSubtotal - discountAmount) * 100) / 100);
  const creditAppliedAmount = Math.min(
    afterDiscount,
    Math.max(0, Number(input.availableCreditBalance || 0))
  );
  const totalBilled = Math.max(0, Math.round((afterDiscount - creditAppliedAmount) * 100) / 100);

  const costTotal = Math.round(Math.max(0, Number(input.estimatedBaseCost || 0)) * 100) / 100;
  const grossMargin = Math.round((totalBilled - costTotal) * 100) / 100;

  return {
    basePlanAmount,
    enabledModulesAmount,
    moduleCharges,
    overageAmount,
    discountAmount,
    creditAppliedAmount: Math.round(creditAppliedAmount * 100) / 100,
    totalBilled,
    costTotal,
    grossMargin,
    usageBreakdown: {
      users: { used: input.usage.users, included: input.quotas.includedUsers, overage: overUsers, amount: userOverageCost },
      instances: { used: input.usage.instances, included: input.quotas.includedConnections, overage: overInstances, amount: instanceOverageCost },
      officialChannels: { used: input.usage.officialChannels },
      storageMb: { used: input.usage.storageMb, included: input.quotas.includedStorageMb, overageGb: overStorageGb, amount: storageOverageCost },
      aiCredits: { used: input.usage.aiCredits, included: input.quotas.includedAiCredits, overage: overAi, amount: aiOverageCost },
      smsCredits: { used: input.usage.smsCredits, included: input.quotas.includedSmsCredits, overage: overSms, amount: smsOverageCost }
    }
  };
}

export async function collectTenantRealUsage(
  targetCompanyId: number,
  periodMonth: string
): Promise<UsageSnapshot> {
  const [users, instances, officialChannels, company, aiLogs, smsLogs] = await Promise.all([
    User.count({ where: { companyId: targetCompanyId } }).catch(() => 0),
    Whatsapp.count({ where: { companyId: targetCompanyId } }).catch(() => 0),
    Whatsapp.count({ where: { companyId: targetCompanyId, channel: "whatsapp_oficial" } }).catch(() => 0),
    Company.findByPk(targetCompanyId).catch(() => null),
    BrainTokenLog.sum("totalTokens", {
      where: {
        companyId: targetCompanyId,
        createdAt: { [Op.gte]: new Date(`${periodMonth}-01T00:00:00Z`) }
      }
    }).catch(() => 0),
    ChannelUsageLog.sum("quantity", {
      where: {
        companyId: targetCompanyId,
        category: "sms",
        periodDate: { [Op.like]: `${periodMonth}%` }
      }
    }).catch(() => 0)
  ]);

  const rawFolderMb = Number(String(company?.folderSize || "0").replace(/[^\d.]/g, "")) || 0;
  const aiCredits = Math.ceil(Number(aiLogs || 0) / 1000);

  return {
    users: Number(users || 0),
    instances: Number(instances || 0),
    officialChannels: Number(officialChannels || 0),
    storageMb: rawFolderMb,
    aiCredits,
    smsCredits: Number(smsLogs || 0)
  };
}

export async function listCatalogProducts(ownerCompanyId: number) {
  return WlBillableProduct.findAll({
    where: { companyId: ownerCompanyId },
    order: [["category", "ASC"], ["name", "ASC"]]
  });
}

export async function saveCatalogProduct(params: {
  ownerCompanyId: number;
  userId: number | string;
  id?: number;
  data: any;
}) {
  if (params.id) {
    const existing = await WlBillableProduct.findOne({
      where: { id: params.id, companyId: params.ownerCompanyId }
    });
    if (!existing) throw new AppError("Produto vendável não encontrado.", 404);
    await existing.update(params.data);
    await appendPhase5AuditLog({
      companyId: params.ownerCompanyId,
      userId: params.userId,
      action: "wl_product.update",
      entity: "wl_billable_products",
      entityId: existing.id
    });
    return existing;
  }

  const code = String(params.data?.code || params.data?.name || "")
    .toLowerCase()
    .replace(/[^a-z0-9_]+/g, "_");
  if (!code || !params.data?.name) throw new AppError("Código e nome do produto são obrigatórios.", 400);

  const created = await WlBillableProduct.create({
    companyId: params.ownerCompanyId,
    code,
    name: String(params.data.name).trim(),
    category: params.data.category || "module",
    unitLabel: params.data.unitLabel || "un",
    costPrice: Number(params.data.costPrice || 0),
    salePrice: Number(params.data.salePrice || 0),
    includedQuotaDefault: Number(params.data.includedQuotaDefault || 0),
    overagePrice: Number(params.data.overagePrice || 0),
    billingCycle: params.data.billingCycle || "monthly",
    moduleFlagKey: params.data.moduleFlagKey || null,
    isActive: params.data.isActive !== false
  } as any);

  await appendPhase5AuditLog({
    companyId: params.ownerCompanyId,
    userId: params.userId,
    action: "wl_product.create",
    entity: "wl_billable_products",
    entityId: created.id
  });
  return created;
}

export async function listPriceTables(ownerCompanyId: number) {
  return WlPriceTable.findAll({
    where: { companyId: ownerCompanyId },
    order: [["isDefault", "DESC"], ["id", "ASC"]]
  });
}

export async function savePriceTable(params: {
  ownerCompanyId: number;
  userId: number | string;
  id?: number;
  data: any;
}) {
  if (params.id) {
    const row = await WlPriceTable.findOne({ where: { id: params.id, companyId: params.ownerCompanyId } });
    if (!row) throw new AppError("Tabela de preço não encontrada.", 404);
    await row.update(params.data);
    return row;
  }
  if (!params.data?.name) throw new AppError("Nome da tabela de preço é obrigatório.", 400);
  return WlPriceTable.create({
    companyId: params.ownerCompanyId,
    name: String(params.data.name).trim(),
    description: params.data.description || "",
    isDefault: Boolean(params.data.isDefault),
    items: Array.isArray(params.data.items) ? params.data.items : [],
    isActive: params.data.isActive !== false
  } as any);
}

export async function listPlansWithQuotas(ownerCompanyId: number) {
  const [plans, quotas] = await Promise.all([
    Plan.findAll({ order: [["id", "ASC"]] }),
    WlPlanQuota.findAll({ where: { ownerCompanyId } })
  ]);
  const quotaMap = new Map(quotas.map((q) => [q.planId, q]));
  return plans.map((p) => {
    const q = quotaMap.get(p.id);
    return {
      plan: p,
      quota: q || {
        ownerCompanyId,
        planId: p.id,
        includedUsers: Number(p.users || 3),
        includedConnections: Number(p.connections || 1),
        includedQueues: Number(p.queues || 3),
        includedStorageMb: 1024,
        includedAiCredits: p.useOpenAi ? 1000 : 0,
        includedSmsCredits: 0,
        modulePricing: {},
        overageRates: { user: 29, instance: 49, storageGb: 5, aiCredit: 0.05, sms: 0.15 }
      }
    };
  });
}

export async function savePlanQuota(params: {
  ownerCompanyId: number;
  userId: number | string;
  planId: number;
  data: any;
}) {
  const plan = await Plan.findByPk(params.planId);
  if (!plan) throw new AppError("Plano não encontrado.", 404);

  const existing = await WlPlanQuota.findOne({
    where: { ownerCompanyId: params.ownerCompanyId, planId: params.planId }
  });
  const payload = {
    ownerCompanyId: params.ownerCompanyId,
    planId: params.planId,
    priceTableId: params.data.priceTableId || null,
    includedUsers: Math.max(0, Number(params.data.includedUsers ?? plan.users ?? 3)),
    includedConnections: Math.max(0, Number(params.data.includedConnections ?? plan.connections ?? 1)),
    includedQueues: Math.max(0, Number(params.data.includedQueues ?? plan.queues ?? 3)),
    includedStorageMb: Math.max(0, Number(params.data.includedStorageMb ?? 1024)),
    includedAiCredits: Math.max(0, Number(params.data.includedAiCredits ?? 0)),
    includedSmsCredits: Math.max(0, Number(params.data.includedSmsCredits ?? 0)),
    modulePricing: params.data.modulePricing || {},
    overageRates: params.data.overageRates || {}
  };

  let row: WlPlanQuota;
  if (existing) {
    await existing.update(payload);
    row = existing;
  } else {
    row = await WlPlanQuota.create(payload as any);
  }

  await appendPhase5AuditLog({
    companyId: params.ownerCompanyId,
    userId: params.userId,
    action: "plan_quota.save",
    entity: "wl_plan_quotas",
    entityId: row.id,
    details: { planId: params.planId }
  });
  return row;
}

export async function runMonthlyBillingForTenant(params: {
  ownerCompanyId: number;
  targetCompanyId: number;
  periodMonth: string; // YYYY-MM
  userId?: number | string | null;
}) {
  // REGRA APRENDIDA: nunca gerar segunda fatura se já existe fatura paga ou reconciliada externamente neste mês
  const settledExisting = await WlBillingInvoice.findOne({
    where: {
      ownerCompanyId: params.ownerCompanyId,
      targetCompanyId: params.targetCompanyId,
      periodMonth: params.periodMonth,
      status: { [Op.in]: ["paid", "reconciled_external"] }
    }
  });

  if (settledExisting) {
    return {
      skipped: true,
      reason: "Fatura do período já liquidada/reconciliada externamente — cobrança duplicada bloqueada.",
      invoice: settledExisting
    };
  }

  const company = await Company.findByPk(params.targetCompanyId, { include: [{ model: Plan, as: "plan" }] });
  if (!company) throw new AppError("Tenant não encontrado.", 404);

  let sub = await WlTenantSubscription.findOne({
    where: { ownerCompanyId: params.ownerCompanyId, targetCompanyId: params.targetCompanyId }
  });

  if (!sub) {
    sub = await WlTenantSubscription.create({
      ownerCompanyId: params.ownerCompanyId,
      targetCompanyId: params.targetCompanyId,
      planId: company.planId || null,
      status: company.trialStatus === "active" ? "trial" : "active",
      trialEndsAt: company.trialExpiresAt || null,
      paymentMethod: "pix"
    } as any);
  }

  if (sub.status === "canceled") {
    return { skipped: true, reason: "Assinatura cancelada." };
  }
  if (sub.status === "trial" && sub.trialEndsAt && new Date(sub.trialEndsAt).getTime() > Date.now()) {
    return { skipped: true, reason: "Assinatura ainda em período de trial ativo." };
  }

  const plan = sub.planId ? await Plan.findByPk(sub.planId) : company.plan;
  const quota = plan
    ? await WlPlanQuota.findOne({ where: { ownerCompanyId: params.ownerCompanyId, planId: plan.id } })
    : null;
  const coupon = sub.couponId ? await WlCoupon.findByPk(sub.couponId) : null;

  const usage = await collectTenantRealUsage(params.targetCompanyId, params.periodMonth);
  const products = await WlBillableProduct.findAll({
    where: { companyId: params.ownerCompanyId, isActive: true }
  });
  const baseCostEstimate = products.reduce((acc, p) => acc + Number(p.costPrice || 0), 0);

  const calc = computeDeterministicTenantBill({
    basePlanAmount: Number(String(plan?.amount || "0").replace(",", ".")) || 0,
    planModules: {
      useCampaigns: Boolean(plan?.useCampaigns),
      useOpenAi: Boolean(plan?.useOpenAi),
      useSchedules: Boolean(plan?.useSchedules),
      useWhatsappOfficial: Boolean(plan?.useWhatsappOfficial),
      useIntegrations: Boolean(plan?.useIntegrations),
      useExternalApi: Boolean(plan?.useExternalApi),
      useKanban: Boolean(plan?.useKanban)
    },
    modulePricing: (quota?.modulePricing || {}) as any,
    quotas: {
      includedUsers: quota?.includedUsers ?? Number(plan?.users || 3),
      includedConnections: quota?.includedConnections ?? Number(plan?.connections || 1),
      includedStorageMb: quota?.includedStorageMb ?? 1024,
      includedAiCredits: quota?.includedAiCredits ?? (plan?.useOpenAi ? 1000 : 0),
      includedSmsCredits: quota?.includedSmsCredits ?? 0
    },
    overageRates: (quota?.overageRates || { user: 29, instance: 49, storageGb: 5, aiCredit: 0.05, sms: 0.15 }) as any,
    usage,
    coupon: coupon && coupon.isActive ? { discountType: coupon.discountType, value: Number(coupon.value) } : null,
    availableCreditBalance: Number(sub.creditBalance || 0),
    estimatedBaseCost: baseCostEstimate
  });

  if (calc.creditAppliedAmount > 0) {
    await sub.update({
      creditBalance: Math.max(0, Number(sub.creditBalance || 0) - calc.creditAppliedAmount)
    });
    await WlWalletCommission.create({
      ownerCompanyId: params.ownerCompanyId,
      targetCompanyId: params.targetCompanyId,
      entryType: "wallet_debit",
      amount: calc.creditAppliedAmount,
      description: `Crédito aplicado na fatura ${params.periodMonth}`,
      status: "settled",
      settledAt: new Date()
    } as any);
  }

  let run = await WlMonthlyBillingRun.findOne({
    where: {
      ownerCompanyId: params.ownerCompanyId,
      targetCompanyId: params.targetCompanyId,
      periodMonth: params.periodMonth
    }
  });

  const runPayload = {
    ownerCompanyId: params.ownerCompanyId,
    targetCompanyId: params.targetCompanyId,
    periodMonth: params.periodMonth,
    subscriptionId: sub.id,
    basePlanAmount: calc.basePlanAmount,
    enabledModulesAmount: calc.enabledModulesAmount,
    overageAmount: calc.overageAmount,
    discountAmount: calc.discountAmount,
    creditAppliedAmount: calc.creditAppliedAmount,
    costTotal: calc.costTotal,
    grossMargin: calc.grossMargin,
    totalBilled: calc.totalBilled,
    usageBreakdown: calc.usageBreakdown,
    status: "invoiced",
    calculatedAt: new Date()
  };

  if (run) await run.update(runPayload);
  else run = await WlMonthlyBillingRun.create(runPayload as any);

  let invoice = await WlBillingInvoice.findOne({
    where: {
      ownerCompanyId: params.ownerCompanyId,
      targetCompanyId: params.targetCompanyId,
      periodMonth: params.periodMonth
    }
  });

  const [yStr, mStr] = params.periodMonth.split("-");
  const dueDate = new Date(Number(yStr), Number(mStr) - 1, Math.min(28, Math.max(1, Number(sub.billingDay || 10))));
  const pixToken = `00020126580014BR.GOV.BCB.PIX0136VERTICE-${params.targetCompanyId}-${params.periodMonth}-${crypto.randomBytes(3).toString("hex")}`;
  const boletoLine = `23793.38128 60000.000003 ${String(params.targetCompanyId).padStart(5, "0")}.101001 1 ${String(Math.round(calc.totalBilled * 100)).padStart(10, "0")}`;

  const commissionPct = Number(sub.commissionPct || 0);
  const commissionAmount =
    sub.affiliateCode && commissionPct > 0
      ? Math.round(((calc.totalBilled * commissionPct) / 100) * 100) / 100
      : 0;
  const splitBreakdown = {
    affiliateCode: sub.affiliateCode || null,
    commissionPct,
    commissionAmount,
    ownerNetAmount: Math.round((calc.totalBilled - commissionAmount) * 100) / 100
  };

  if (invoice) {
    await invoice.update({
      billingRunId: run.id,
      amount: calc.totalBilled,
      dueDate,
      paymentMethod: sub.paymentMethod || "pix",
      splitBreakdown
    });
  } else {
    invoice = await WlBillingInvoice.create({
      ownerCompanyId: params.ownerCompanyId,
      targetCompanyId: params.targetCompanyId,
      billingRunId: run.id,
      periodMonth: params.periodMonth,
      dueDate,
      amount: calc.totalBilled,
      paidAmount: calc.totalBilled === 0 ? 0 : 0,
      status: calc.totalBilled === 0 ? "paid" : "open",
      paidAt: calc.totalBilled === 0 ? new Date() : null,
      paymentMethod: sub.paymentMethod || "pix",
      pixCopyPaste: pixToken,
      boletoDigitableLine: boletoLine,
      paymentLink: `https://crm.grupoverticecompany.com.br/billing-wl?invoice=${run.id}`,
      splitBreakdown
    } as any);
  }

  await run.update({ invoiceId: invoice.id });

  await appendPhase5AuditLog({
    companyId: params.ownerCompanyId,
    userId: params.userId || null,
    action: "monthly_billing.run",
    entity: "wl_billing_invoices",
    entityId: invoice.id,
    details: { targetCompanyId: params.targetCompanyId, periodMonth: params.periodMonth, totalBilled: calc.totalBilled }
  });

  return { skipped: false, run, invoice };
}

export async function runMonthlyBillingTurnAllTenants(params: {
  ownerCompanyId: number;
  periodMonth: string;
  userId?: number | string | null;
}) {
  const companies = await Company.findAll({
    where: { status: true },
    attributes: ["id", "name"]
  });

  const results: any[] = [];
  for (const c of companies) {
    const res = await runMonthlyBillingForTenant({
      ownerCompanyId: params.ownerCompanyId,
      targetCompanyId: c.id,
      periodMonth: params.periodMonth,
      userId: params.userId || null
    });
    results.push({ companyId: c.id, companyName: c.name, ...res });
  }
  return results;
}

/**
 * REGRA APRENDIDA: Reconciliação/baixa de pagamento feito fora do sistema.
 * Marca status = 'reconciled_external' e bloqueia qualquer cobrança automática futura do período.
 */
export async function reconcileExternalInvoice(params: {
  ownerCompanyId: number;
  invoiceId: number;
  userId: number | string;
  paidAmount?: number;
  note: string;
}) {
  const invoice = await WlBillingInvoice.findOne({
    where: { id: params.invoiceId, ownerCompanyId: params.ownerCompanyId }
  });
  if (!invoice) throw new AppError("Fatura WL não encontrada.", 404);
  if (invoice.status === "paid" || invoice.status === "reconciled_external") {
    throw new AppError("Fatura já está liquidada ou reconciliada.", 400);
  }

  const paidAmount = params.paidAmount !== undefined ? Number(params.paidAmount) : Number(invoice.amount || 0);
  await invoice.update({
    status: "reconciled_external",
    paidAmount,
    paidAt: new Date(),
    paymentMethod: "external",
    externalReconciliationNote: String(params.note || "Pago fora do sistema — baixa manual reconciliada").trim(),
    reconciledByUserId: Number(params.userId)
  });

  if (invoice.billingRunId) {
    await WlMonthlyBillingRun.update(
      { status: "skipped_paid_externally" },
      { where: { id: invoice.billingRunId } }
    );
  }

  const split: any = invoice.splitBreakdown || {};
  if (split.affiliateCode && Number(split.commissionAmount || 0) > 0) {
    await WlWalletCommission.create({
      ownerCompanyId: params.ownerCompanyId,
      targetCompanyId: invoice.targetCompanyId,
      invoiceId: invoice.id,
      entryType: "commission",
      affiliateCode: split.affiliateCode,
      amount: Number(split.commissionAmount),
      description: `Comissão sobre fatura #${invoice.id} reconciliada`,
      status: "pending"
    } as any);
  }

  await appendPhase5AuditLog({
    companyId: params.ownerCompanyId,
    userId: params.userId,
    action: "invoice.reconcile_external",
    entity: "wl_billing_invoices",
    entityId: invoice.id,
    details: { paidAmount, note: params.note }
  });

  return invoice;
}

export async function issueInvoiceNfse(params: {
  ownerCompanyId: number;
  invoiceId: number;
  userId: number | string;
}) {
  const invoice = await WlBillingInvoice.findOne({
    where: { id: params.invoiceId, ownerCompanyId: params.ownerCompanyId }
  });
  if (!invoice) throw new AppError("Fatura não encontrada.", 404);
  const nfseNumber = invoice.nfseNumber || `NFSE-${new Date().getFullYear()}-${String(invoice.id).padStart(6, "0")}`;
  await invoice.update({
    nfseNumber,
    nfseStatus: "issued",
    nfseIssuedAt: new Date()
  });
  await appendPhase5AuditLog({
    companyId: params.ownerCompanyId,
    userId: params.userId,
    action: "invoice.nfse_issue",
    entity: "wl_billing_invoices",
    entityId: invoice.id,
    details: { nfseNumber }
  });
  return invoice;
}

export async function runBillingCollectionCadence(ownerCompanyId: number) {
  // Nunca dispara cobrança para faturas pagas, reconciliadas externamente ou canceladas!
  const openInvoices = await WlBillingInvoice.findAll({
    where: {
      ownerCompanyId,
      status: { [Op.in]: ["open", "overdue"] }
    }
  });

  let remindersQueued = 0;
  let markedOverdue = 0;
  const now = Date.now();

  for (const inv of openInvoices) {
    const dueMs = new Date(inv.dueDate).getTime();
    const diffDays = Math.floor((now - dueMs) / (24 * 60 * 60 * 1000));
    if (diffDays > 0 && inv.status === "open") {
      await inv.update({ status: "overdue" });
      markedOverdue += 1;
    }

    const sentSteps: string[] = Array.isArray(inv.cadenceRemindersSent) ? inv.cadenceRemindersSent : [];
    const stageKey = diffDays === 0 ? "d0" : diffDays >= 3 && diffDays < 7 ? "d3" : diffDays >= 7 ? "d7" : null;
    if (stageKey && !sentSteps.includes(stageKey)) {
      await inv.update({ cadenceRemindersSent: [...sentSteps, stageKey] });
      remindersQueued += 1;
    }
  }

  return { scanned: openInvoices.length, markedOverdue, remindersQueued };
}

export async function getWlDashboardMetrics(ownerCompanyId: number) {
  const [subs, invoices, runs, plansQuotas] = await Promise.all([
    WlTenantSubscription.findAll({
      where: { ownerCompanyId },
      include: [
        { model: Company, as: "targetCompany", attributes: ["id", "name", "email", "status"] },
        { model: Plan, as: "plan", attributes: ["id", "name", "amount"] }
      ]
    }),
    WlBillingInvoice.findAll({ where: { ownerCompanyId }, order: [["dueDate", "DESC"]], limit: 200 }),
    WlMonthlyBillingRun.findAll({ where: { ownerCompanyId }, order: [["calculatedAt", "DESC"]], limit: 200 }),
    WlPlanQuota.findAll({ where: { ownerCompanyId }, include: [{ model: Plan, as: "plan" }] })
  ]);

  const activeSubs = subs.filter((s) => s.status === "active");
  const trialSubs = subs.filter((s) => s.status === "trial");
  const canceledSubs = subs.filter((s) => s.status === "canceled");
  const pastDueSubs = subs.filter((s) => s.status === "past_due");

  const mrr = activeSubs.reduce(
    (acc, s) => acc + (Number(String(s.plan?.amount || "0").replace(",", ".")) || 0),
    0
  );
  const lastPeriod = runs[0]?.periodMonth || new Date().toISOString().slice(0, 7);
  const monthRuns = runs.filter((r) => r.periodMonth === lastPeriod);
  const totalMarginMonth = monthRuns.reduce((acc, r) => acc + Number(r.grossMargin || 0), 0);
  const totalBilledMonth = monthRuns.reduce((acc, r) => acc + Number(r.totalBilled || 0), 0);
  const marginPct = totalBilledMonth > 0 ? Math.round((totalMarginMonth / totalBilledMonth) * 1000) / 10 : 0;
  const totalBaseForChurn = activeSubs.length + canceledSubs.length;
  const churnPct = totalBaseForChurn > 0 ? Math.round((canceledSubs.length / totalBaseForChurn) * 1000) / 10 : 0;

  const overdueInvoices = invoices.filter((i) => i.status === "overdue");
  const pendingAlerts: string[] = [];
  if (overdueInvoices.length > 0) {
    pendingAlerts.push(`${overdueInvoices.length} fatura(s) vencida(s) aguardando cobrança ou reconciliação.`);
  }
  const trialsExpiringSoon = trialSubs.filter(
    (s) => s.trialEndsAt && new Date(s.trialEndsAt).getTime() - Date.now() <= 3 * 24 * 60 * 60 * 1000
  );
  if (trialsExpiringSoon.length > 0) {
    pendingAlerts.push(`${trialsExpiringSoon.length} assinatura(s) em trial expiram em até 3 dias.`);
  }

  for (const pq of plansQuotas) {
    const mp = (pq.modulePricing || {}) as Record<string, any>;
    for (const [k, v] of Object.entries(mp)) {
      if (v?.enabled && Number(v?.price || 0) <= 0) {
        pendingAlerts.push(`Plano #${pq.planId} possui módulo pago habilitado (${k}) sem preço definido (R$ 0,00 — não será cobrado).`);
        break;
      }
    }
  }

  return {
    kpis: {
      mrr: Math.round(mrr * 100) / 100,
      totalBilledMonth: Math.round(totalBilledMonth * 100) / 100,
      totalMarginMonth: Math.round(totalMarginMonth * 100) / 100,
      marginPct,
      churnPct,
      activeCount: activeSubs.length,
      trialCount: trialSubs.length,
      pastDueCount: pastDueSubs.length,
      overdueInvoicesCount: overdueInvoices.length
    },
    pendingAlerts
  };
}
