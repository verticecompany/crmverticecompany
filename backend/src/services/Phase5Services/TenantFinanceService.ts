import { Op } from "sequelize";
import AppError from "../../errors/AppError";
import FinCategory from "../../models/FinCategory";
import FinBankAccount from "../../models/FinBankAccount";
import FinTransaction from "../../models/FinTransaction";
import { appendPhase5AuditLog } from "./Phase5PermissionsAndAuditService";

export async function listCategories(companyId: number) {
  return FinCategory.findAll({ where: { companyId }, order: [["type", "ASC"], ["name", "ASC"]] });
}

export async function saveCategory(params: {
  companyId: number;
  userId: number | string;
  id?: number;
  data: any;
}) {
  if (params.id) {
    const row = await FinCategory.findOne({ where: { id: params.id, companyId: params.companyId } });
    if (!row) throw new AppError("Categoria financeira não encontrada.", 404);
    await row.update(params.data);
    return row;
  }
  if (!params.data?.name) throw new AppError("Nome da categoria é obrigatório.", 400);
  return FinCategory.create({
    companyId: params.companyId,
    name: String(params.data.name).trim(),
    type: params.data.type === "income" ? "income" : "expense",
    color: params.data.color || "#2563EB"
  } as any);
}

export async function listBankAccounts(companyId: number) {
  return FinBankAccount.findAll({ where: { companyId }, order: [["id", "ASC"]] });
}

export async function saveBankAccount(params: {
  companyId: number;
  userId: number | string;
  id?: number;
  data: any;
}) {
  if (params.id) {
    const row = await FinBankAccount.findOne({ where: { id: params.id, companyId: params.companyId } });
    if (!row) throw new AppError("Conta bancária não encontrada.", 404);
    await row.update(params.data);
    return row;
  }
  if (!params.data?.name) throw new AppError("Nome da conta bancária é obrigatório.", 400);
  const initBal = Number(params.data.initialBalance || 0);
  const created = await FinBankAccount.create({
    companyId: params.companyId,
    name: String(params.data.name).trim(),
    bankName: params.data.bankName || "",
    agency: params.data.agency || "",
    accountNumber: params.data.accountNumber || "",
    initialBalance: initBal,
    currentBalance: initBal
  } as any);

  await appendPhase5AuditLog({
    companyId: params.companyId,
    userId: params.userId,
    action: "finance_bank.create",
    entity: "fin_bank_accounts",
    entityId: created.id
  });
  return created;
}

export async function listTransactions(params: {
  companyId: number;
  type?: string;
  status?: string;
  from?: string;
  to?: string;
}) {
  const where: any = { companyId: params.companyId };
  if (params.type && params.type !== "all") where.type = params.type;
  if (params.status && params.status !== "all") where.status = params.status;
  if (params.from || params.to) {
    where.dueDate = {};
    if (params.from) where.dueDate[Op.gte] = new Date(params.from);
    if (params.to) where.dueDate[Op.lte] = new Date(params.to);
  }
  return FinTransaction.findAll({
    where,
    include: [
      { model: FinBankAccount, as: "bankAccount", attributes: ["id", "name", "bankName"] },
      { model: FinCategory, as: "category", attributes: ["id", "name", "type", "color"] }
    ],
    order: [["dueDate", "ASC"]],
    limit: 500
  });
}

export async function createTransaction(params: {
  companyId: number;
  userId: number | string;
  data: any;
}) {
  const d = params.data || {};
  if (!d.description || !d.dueDate) throw new AppError("Descrição e vencimento são obrigatórios.", 400);
  const amount = Math.max(0, Number(d.amount || 0));
  const created = await FinTransaction.create({
    companyId: params.companyId,
    bankAccountId: d.bankAccountId ? Number(d.bankAccountId) : null,
    categoryId: d.categoryId ? Number(d.categoryId) : null,
    type: d.type === "receivable" ? "receivable" : "payable",
    description: String(d.description).trim(),
    counterpartyName: d.counterpartyName || "",
    counterpartyDocument: d.counterpartyDocument || "",
    dueDate: new Date(d.dueDate),
    amount,
    status: "pending",
    paymentMethod: d.paymentMethod || "pix",
    notes: d.notes || ""
  } as any);

  await appendPhase5AuditLog({
    companyId: params.companyId,
    userId: params.userId,
    action: "finance_tx.create",
    entity: "fin_transactions",
    entityId: created.id,
    details: { type: created.type, amount }
  });
  return created;
}

export async function settleTransaction(params: {
  companyId: number;
  userId: number | string;
  transactionId: number;
  bankAccountId?: number;
  paidAmount?: number;
}) {
  const tx = await FinTransaction.findOne({
    where: { id: params.transactionId, companyId: params.companyId }
  });
  if (!tx) throw new AppError("Lançamento não encontrado.", 404);
  if (tx.status === "paid") throw new AppError("Lançamento já está liquidado.", 400);

  const paidAmount = params.paidAmount !== undefined ? Number(params.paidAmount) : Number(tx.amount || 0);
  const targetBankId = params.bankAccountId || tx.bankAccountId;

  if (targetBankId) {
    const bank = await FinBankAccount.findOne({ where: { id: targetBankId, companyId: params.companyId } });
    if (bank) {
      const delta = tx.type === "receivable" ? paidAmount : -paidAmount;
      await bank.update({ currentBalance: Math.round((Number(bank.currentBalance || 0) + delta) * 100) / 100 });
    }
  }

  await tx.update({
    status: "paid",
    paidAmount,
    paidAt: new Date(),
    bankAccountId: targetBankId || tx.bankAccountId
  });

  await appendPhase5AuditLog({
    companyId: params.companyId,
    userId: params.userId,
    action: "finance_tx.settle",
    entity: "fin_transactions",
    entityId: tx.id,
    details: { paidAmount, bankAccountId: targetBankId }
  });
  return tx;
}

export async function reconcileBankStatement(params: {
  companyId: number;
  userId: number | string;
  transactionId: number;
  bankStatementRef?: string;
}) {
  const tx = await FinTransaction.findOne({
    where: { id: params.transactionId, companyId: params.companyId }
  });
  if (!tx) throw new AppError("Lançamento não encontrado.", 404);
  await tx.update({
    isReconciled: true,
    reconciledAt: new Date(),
    bankStatementRef: params.bankStatementRef || `EXT-${Date.now()}`
  });
  return tx;
}

export async function issueOperationalNfse(params: {
  companyId: number;
  userId: number | string;
  transactionId: number;
}) {
  const tx = await FinTransaction.findOne({
    where: { id: params.transactionId, companyId: params.companyId }
  });
  if (!tx) throw new AppError("Lançamento não encontrado.", 404);
  const nfseNumber = tx.nfseNumber || `NFS-T${params.companyId}-${String(tx.id).padStart(5, "0")}`;
  await tx.update({ nfseNumber, nfseStatus: "issued" });
  return tx;
}

export async function getCashFlowSummary(params: {
  companyId: number;
  from?: string;
  to?: string;
}) {
  const fromDate = params.from ? new Date(params.from) : new Date(Date.now() - 30 * 24 * 60 * 60 * 1000);
  const toDate = params.to ? new Date(params.to) : new Date(Date.now() + 30 * 24 * 60 * 60 * 1000);

  const [txs, banks] = await Promise.all([
    FinTransaction.findAll({
      where: {
        companyId: params.companyId,
        status: { [Op.ne]: "canceled" },
        dueDate: { [Op.gte]: fromDate, [Op.lte]: toDate }
      },
      order: [["dueDate", "ASC"]]
    }),
    FinBankAccount.findAll({ where: { companyId: params.companyId, isActive: true } })
  ]);

  let realizedIn = 0;
  let realizedOut = 0;
  let projectedIn = 0;
  let projectedOut = 0;

  const dailyMap = new Map<string, { date: string; realizedIn: number; realizedOut: number; projectedIn: number; projectedOut: number }>();

  for (const tx of txs) {
    const val = Number(tx.status === "paid" ? tx.paidAmount || tx.amount : tx.amount || 0);
    const dayKey = new Date(tx.dueDate).toISOString().slice(0, 10);
    const row = dailyMap.get(dayKey) || { date: dayKey, realizedIn: 0, realizedOut: 0, projectedIn: 0, projectedOut: 0 };

    if (tx.type === "receivable") {
      projectedIn += val;
      row.projectedIn += val;
      if (tx.status === "paid") {
        realizedIn += val;
        row.realizedIn += val;
      }
    } else {
      projectedOut += val;
      row.projectedOut += val;
      if (tx.status === "paid") {
        realizedOut += val;
        row.realizedOut += val;
      }
    }
    dailyMap.set(dayKey, row);
  }

  const totalBankBalance = banks.reduce((acc, b) => acc + Number(b.currentBalance || 0), 0);

  return {
    totalBankBalance: Math.round(totalBankBalance * 100) / 100,
    realizedIn: Math.round(realizedIn * 100) / 100,
    realizedOut: Math.round(realizedOut * 100) / 100,
    realizedNet: Math.round((realizedIn - realizedOut) * 100) / 100,
    projectedIn: Math.round(projectedIn * 100) / 100,
    projectedOut: Math.round(projectedOut * 100) / 100,
    projectedNet: Math.round((projectedIn - projectedOut) * 100) / 100,
    dailySeries: Array.from(dailyMap.values())
  };
}
