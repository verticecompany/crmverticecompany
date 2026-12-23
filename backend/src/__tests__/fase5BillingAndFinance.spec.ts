jest.mock("../models/Setting", () => ({
  __esModule: true,
  default: {
    findOne: jest.fn(async () => null),
    create: jest.fn(async (d: any) => d)
  }
}));

jest.mock("../models/WlBillingInvoice", () => ({
  __esModule: true,
  default: {
    findOne: jest.fn(),
    findAll: jest.fn(async () => []),
    create: jest.fn()
  }
}));

jest.mock("../models/WlMonthlyBillingRun", () => ({
  __esModule: true,
  default: {
    findOne: jest.fn(),
    findAll: jest.fn(async () => []),
    update: jest.fn(async () => [1]),
    create: jest.fn()
  }
}));

jest.mock("../models/WlWalletCommission", () => ({
  __esModule: true,
  default: {
    create: jest.fn(async (d: any) => ({ id: 1, ...d }))
  }
}));

jest.mock("../models/FinBankAccount", () => ({
  __esModule: true,
  default: {
    findOne: jest.fn(),
    findAll: jest.fn()
  }
}));

jest.mock("../models/FinTransaction", () => ({
  __esModule: true,
  default: {
    findOne: jest.fn(),
    findAll: jest.fn()
  }
}));

import WlBillingInvoice from "../models/WlBillingInvoice";
import FinBankAccount from "../models/FinBankAccount";
import FinTransaction from "../models/FinTransaction";
import {
  computeDeterministicTenantBill,
  reconcileExternalInvoice,
  runBillingCollectionCadence,
  runMonthlyBillingForTenant
} from "../services/Phase5Services/WlBillingService";
import {
  getCashFlowSummary,
  settleTransaction
} from "../services/Phase5Services/TenantFinanceService";
import { assertPhase5Permission } from "../services/Phase5Services/Phase5PermissionsAndAuditService";

describe("Fase 5 — Billing White-Label e Financeiro Operacional", () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  it("cobra apenas excedente acima da cota inclusa e apenas módulos habilitados com preço > 0", () => {
    const resWithinQuota = computeDeterministicTenantBill({
      basePlanAmount: 197,
      planModules: { useCampaigns: true, useOpenAi: true, useIntegrations: false },
      modulePricing: {
        useCampaigns: { enabled: true, price: 50 }, // habilitado e com preço -> cobra 50
        useOpenAi: { enabled: true, price: 0 }, // sem preço definido -> cobra 0
        useIntegrations: { enabled: false, price: 80 } // desabilitado -> cobra 0
      },
      quotas: {
        includedUsers: 5,
        includedConnections: 2,
        includedStorageMb: 2048,
        includedAiCredits: 1000,
        includedSmsCredits: 100
      },
      overageRates: { user: 30, instance: 50, storageGb: 10, aiCredit: 0.1, sms: 0.2 },
      usage: {
        users: 5,
        instances: 2,
        officialChannels: 1,
        storageMb: 1500,
        aiCredits: 900,
        smsCredits: 100
      }
    });

    expect(resWithinQuota.enabledModulesAmount).toBe(50);
    expect(resWithinQuota.overageAmount).toBe(0);
    expect(resWithinQuota.totalBilled).toBe(247);

    const resWithOverage = computeDeterministicTenantBill({
      basePlanAmount: 197,
      planModules: { useCampaigns: true },
      modulePricing: { useCampaigns: { enabled: true, price: 50 } },
      quotas: {
        includedUsers: 5,
        includedConnections: 2,
        includedStorageMb: 2048,
        includedAiCredits: 1000,
        includedSmsCredits: 100
      },
      overageRates: { user: 30, instance: 50, storageGb: 10, aiCredit: 0.1, sms: 0.2 },
      usage: {
        users: 7, // +2 * 30 = 60
        instances: 3, // +1 * 50 = 50
        officialChannels: 1,
        storageMb: 2048,
        aiCredits: 1000,
        smsCredits: 150 // +50 * 0.2 = 10
      },
      coupon: { discountType: "fixed", value: 20 },
      availableCreditBalance: 10,
      estimatedBaseCost: 40
    });

    expect(resWithOverage.overageAmount).toBe(120); // 60 + 50 + 10
    expect(resWithOverage.discountAmount).toBe(20);
    expect(resWithOverage.creditAppliedAmount).toBe(10);
    expect(resWithOverage.totalBilled).toBe(337); // 197 + 50 + 120 - 20 - 10
    expect(resWithOverage.grossMargin).toBe(297);
  });

  it("realiza baixa externa de fatura e bloqueia cobrança automática duplicada na virada de mês e cadência", async () => {
    const mockInvoice: any = {
      id: 42,
      ownerCompanyId: 1,
      targetCompanyId: 7,
      billingRunId: 9,
      periodMonth: "2026-12",
      amount: 297,
      status: "open",
      splitBreakdown: { affiliateCode: "PARTNER1", commissionAmount: 29.7 },
      update: jest.fn(async function (this: any, patch: any) {
        Object.assign(this, patch);
        return this;
      })
    };

    (WlBillingInvoice.findOne as jest.Mock).mockResolvedValueOnce(mockInvoice);

    const reconciled = await reconcileExternalInvoice({
      ownerCompanyId: 1,
      invoiceId: 42,
      userId: 1,
      note: "Pago via TED fora do sistema"
    });

    expect(reconciled.status).toBe("reconciled_external");

    // Na virada do mês seguinte/mesma competência, deve pular sem gerar segunda cobrança
    (WlBillingInvoice.findOne as jest.Mock).mockResolvedValueOnce(reconciled);
    const turnRes = await runMonthlyBillingForTenant({
      ownerCompanyId: 1,
      targetCompanyId: 7,
      periodMonth: "2026-12"
    });

    expect(turnRes.skipped).toBe(true);
    expect(turnRes.reason).toContain("duplicada bloqueada");

    (WlBillingInvoice.findAll as jest.Mock).mockResolvedValueOnce([]);
    const cadenceRes = await runBillingCollectionCadence(1);
    expect(cadenceRes.remindersQueued).toBe(0);
  });

  it("atualiza saldo bancário na baixa operacional e consolida fluxo realizado x previsto", async () => {
    const bank: any = {
      id: 3,
      companyId: 1,
      currentBalance: 1000,
      update: jest.fn(async function (this: any, patch: any) {
        Object.assign(this, patch);
        return this;
      })
    };
    const tx: any = {
      id: 88,
      companyId: 1,
      bankAccountId: 3,
      type: "receivable",
      amount: 500,
      status: "pending",
      update: jest.fn(async function (this: any, patch: any) {
        Object.assign(this, patch);
        return this;
      })
    };

    (FinTransaction.findOne as jest.Mock).mockResolvedValueOnce(tx);
    (FinBankAccount.findOne as jest.Mock).mockResolvedValueOnce(bank);

    const settled = await settleTransaction({
      companyId: 1,
      userId: 1,
      transactionId: 88
    });

    expect(settled.status).toBe("paid");
    expect(bank.currentBalance).toBe(1500);

    (FinTransaction.findAll as jest.Mock).mockResolvedValueOnce([
      { type: "receivable", status: "paid", paidAmount: 500, amount: 500, dueDate: new Date("2026-12-20") },
      { type: "payable", status: "pending", paidAmount: 0, amount: 200, dueDate: new Date("2026-12-22") }
    ]);
    (FinBankAccount.findAll as jest.Mock).mockResolvedValueOnce([{ currentBalance: 1500 }]);

    const cf = await getCashFlowSummary({ companyId: 1 });
    expect(cf.realizedNet).toBe(500);
    expect(cf.projectedNet).toBe(300);
    expect(cf.totalBankBalance).toBe(1500);
  });

  it("restringe execução de faturamento WL e reconciliação por papel de usuário", async () => {
    await expect(
      assertPhase5Permission(1, { id: 9, profile: "user" }, "runMonthlyBilling")
    ).rejects.toMatchObject({ statusCode: 403 });
    await expect(
      assertPhase5Permission(1, { id: 9, profile: "user" }, "reconcileInvoices")
    ).rejects.toMatchObject({ statusCode: 403 });
  });
});
