import { Op } from "sequelize";
import LeadSale from "../../models/LeadSale";
import LeadPipeline from "../../models/LeadPipeline";
import LeadPipelineStage from "../../models/LeadPipelineStage";
import User from "../../models/User";
import Contact from "../../models/Contact";
import Ticket from "../../models/Ticket";
import CrmLossReason from "../../models/CrmLossReason";
import CrmScheduledReport from "../../models/CrmScheduledReport";
import { SendMail } from "../../helpers/SendMail";
import { isLeadSaleWon, loadWonStatusKeysForCompany } from "../../utils/leadSaleWonStatus";
import { normalizePhoneDigits, isLikelyGroupOrInvalidContact } from "../ContactServices/ContactDeduplicationService";

export function computeLeadWinProbability(
  lead: { status?: string; winProbability?: number | null },
  stages: Array<{ key?: string; probability?: number }>
): number {
  if (lead.winProbability != null) return Math.min(100, Math.max(0, Number(lead.winProbability)));
  if (isLeadSaleWon(String(lead.status || ""))) return 100;
  const lowKey = String(lead.status || "").toLowerCase();
  if (lowKey.includes("perd") || lowKey.includes("lost")) return 0;
  const matched = stages.find((s) => String(s.key || "").toLowerCase() === lowKey);
  if (matched && matched.probability != null) return Math.min(100, Math.max(0, Number(matched.probability)));
  return 25;
}

export async function getForecastAndCrmReports(
  companyId: number,
  filters?: { since?: string; until?: string; pipelineId?: number; responsibleId?: number }
) {
  const where: any = { companyId };
  if (filters?.pipelineId) where.pipelineId = Number(filters.pipelineId);
  if (filters?.responsibleId) where.responsibleId = Number(filters.responsibleId);
  if (filters?.since || filters?.until) {
    where.createdAt = {};
    if (filters.since) where.createdAt[Op.gte] = new Date(`${filters.since}T00:00:00`);
    if (filters.until) where.createdAt[Op.lte] = new Date(`${filters.until}T23:59:59`);
  }

  const [leads, pipelines, stages, wonKeys, lossReasons] = await Promise.all([
    LeadSale.findAll({
      where,
      include: [{ model: User, as: "responsible", attributes: ["id", "name", "email"] }],
      order: [["updatedAt", "DESC"]],
      limit: 1000
    }),
    LeadPipeline.findAll({ where: { companyId } }),
    LeadPipelineStage.findAll({ where: { companyId } }).catch(() => [] as any[]),
    loadWonStatusKeysForCompany(companyId, filters?.pipelineId),
    CrmLossReason.findAll({ where: { companyId }, order: [["sortOrder", "ASC"], ["name", "ASC"]] })
  ]);

  let openTotal = 0;
  let weightedForecast = 0;
  let wonTotal = 0;
  let wonCount = 0;
  let lostTotal = 0;
  let lostCount = 0;

  const byStage = new Map<string, { stage: string; count: number; totalValue: number; weightedValue: number }>();
  const byOrigin = new Map<string, { origin: string; total: number; won: number; lost: number; revenue: number }>();
  const bySeller = new Map<string, { responsibleId: number | null; name: string; total: number; won: number; lost: number; revenue: number }>();
  const byLossReason = new Map<string, { reason: string; count: number; lostValue: number }>();

  const rows = leads.map((lead: any) => {
    const val = Number(lead.value || 0);
    const statusStr = String(lead.status || "new");
    const isWon = isLeadSaleWon(statusStr, wonKeys);
    const isLost =
      Boolean(lead.lostAt) ||
      Boolean(lead.lossReason) ||
      statusStr.toLowerCase().includes("perd") ||
      statusStr.toLowerCase().includes("lost");
    const prob = isWon ? 100 : isLost ? 0 : computeLeadWinProbability(lead, stages);
    const weighted = Math.round(val * (prob / 100) * 100) / 100;

    if (isWon) {
      wonTotal += val;
      wonCount += 1;
    } else if (isLost) {
      lostTotal += val;
      lostCount += 1;
      const reason = lead.lossReason || "Não informado";
      const lr = byLossReason.get(reason) || { reason, count: 0, lostValue: 0 };
      lr.count += 1;
      lr.lostValue += val;
      byLossReason.set(reason, lr);
    } else {
      openTotal += val;
      weightedForecast += weighted;
    }

    const stCur = byStage.get(statusStr) || { stage: statusStr, count: 0, totalValue: 0, weightedValue: 0 };
    stCur.count += 1;
    stCur.totalValue += val;
    stCur.weightedValue += weighted;
    byStage.set(statusStr, stCur);

    const origin = lead.origin || "Sem origem";
    const orgCur = byOrigin.get(origin) || { origin, total: 0, won: 0, lost: 0, revenue: 0 };
    orgCur.total += 1;
    if (isWon) {
      orgCur.won += 1;
      orgCur.revenue += val;
    }
    if (isLost) orgCur.lost += 1;
    byOrigin.set(origin, orgCur);

    const sellerName = lead.responsible?.name || "Sem responsável";
    const selKey = String(lead.responsibleId || "none");
    const selCur = bySeller.get(selKey) || {
      responsibleId: lead.responsibleId || null,
      name: sellerName,
      total: 0,
      won: 0,
      lost: 0,
      revenue: 0
    };
    selCur.total += 1;
    if (isWon) {
      selCur.won += 1;
      selCur.revenue += val;
    }
    if (isLost) selCur.lost += 1;
    bySeller.set(selKey, selCur);

    return {
      ...lead.toJSON(),
      isWon,
      isLost,
      winProbability: prob,
      weightedValue: weighted
    };
  });

  return {
    summary: {
      totalLeads: rows.length,
      openTotal,
      weightedForecast: Math.round(weightedForecast * 100) / 100,
      wonCount,
      wonTotal,
      lostCount,
      lostTotal,
      winRate: wonCount + lostCount > 0 ? Math.round((wonCount / (wonCount + lostCount)) * 100) : 0
    },
    pipelines,
    lossReasons,
    byStage: Array.from(byStage.values()),
    byOrigin: Array.from(byOrigin.values()),
    bySeller: Array.from(bySeller.values()),
    byLossReason: Array.from(byLossReason.values()),
    leads: rows
  };
}

export async function sendScheduledReportNow(reportId: number, companyId: number) {
  const report = await CrmScheduledReport.findOne({ where: { id: reportId, companyId } });
  if (!report) throw new Error("Relatório agendado não encontrado.");

  const data = await getForecastAndCrmReports(companyId, report.filters || {});
  const emails = Array.isArray(report.recipientEmails)
    ? report.recipientEmails.map((e) => String(e).trim()).filter((e) => e.includes("@"))
    : [];

  if (emails.length > 0) {
    const html = `
      <h2>${report.name} (${report.reportType})</h2>
      <ul>
        <li><strong>Total de Oportunidades:</strong> ${data.summary.totalLeads}</li>
        <li><strong>Pipeline Aberto:</strong> R$ ${data.summary.openTotal.toFixed(2)}</li>
        <li><strong>Forecast Ponderado:</strong> R$ ${data.summary.weightedForecast.toFixed(2)}</li>
        <li><strong>Vendas Ganhas:</strong> ${data.summary.wonCount} (R$ ${data.summary.wonTotal.toFixed(2)})</li>
        <li><strong>Perdas:</strong> ${data.summary.lostCount} (R$ ${data.summary.lostTotal.toFixed(2)})</li>
        <li><strong>Taxa de Conversão:</strong> ${data.summary.winRate}%</li>
      </ul>
    `;
    for (const to of emails) {
      await SendMail({
        to,
        subject: `Relatório CRM Vértice: ${report.name}`,
        text: `Forecast: R$ ${data.summary.weightedForecast.toFixed(2)} | Vendas: R$ ${data.summary.wonTotal.toFixed(2)}`,
        html
      }).catch(() => {});
    }
  }

  await report.update({ lastSentAt: new Date() });
  return { sentTo: emails.length, summary: data.summary };
}

export async function runDueScheduledReports(): Promise<number> {
  const reports = await CrmScheduledReport.findAll({ where: { active: true } });
  const now = Date.now();
  let count = 0;

  for (const r of reports) {
    const lastMs = r.lastSentAt ? new Date(r.lastSentAt).getTime() : 0;
    const minIntervalMs =
      r.frequency === "daily"
        ? 23 * 3600000
        : r.frequency === "monthly"
        ? 29 * 24 * 3600000
        : 6.5 * 24 * 3600000;
    if (now - lastMs >= minIntervalMs) {
      await sendScheduledReportNow(r.id, r.companyId).catch(() => {});
      count++;
    }
  }
  return count;
}

export async function previewBaseCleanup(companyId: number, inactiveDays = 60) {
  const contacts = await Contact.findAll({
    where: { companyId, active: true },
    order: [["id", "ASC"]],
    limit: 5000
  });

  const duplicates: any[] = [];
  const invalid: any[] = [];
  const inactive: any[] = [];

  const byPhone = new Map<string, number>();
  const byEmail = new Map<string, number>();

  const cutoff = new Date(Date.now() - Math.max(1, Number(inactiveDays || 60)) * 24 * 3600000);
  const recentTicketRows = await Ticket.findAll({
    where: { companyId, updatedAt: { [Op.gte]: cutoff } },
    attributes: ["contactId"]
  });
  const activeContactIds = new Set(recentTicketRows.map((t) => Number(t.contactId)));

  for (const c of contacts) {
    const normPhone = normalizePhoneDigits(c.number);
    const cleanEmail = String(c.email || "").trim().toLowerCase();

    if (isLikelyGroupOrInvalidContact(c)) {
      invalid.push({ id: c.id, name: c.name, number: c.number, email: c.email, reason: "invalid_or_group" });
    }

    if (normPhone.length >= 8) {
      if (byPhone.has(normPhone)) {
        duplicates.push({
          id: c.id,
          name: c.name,
          number: c.number,
          email: c.email,
          duplicateOfId: byPhone.get(normPhone),
          matchBy: "phone"
        });
      } else {
        byPhone.set(normPhone, c.id);
      }
    } else if (cleanEmail && cleanEmail.includes("@")) {
      if (byEmail.has(cleanEmail)) {
        duplicates.push({
          id: c.id,
          name: c.name,
          number: c.number,
          email: c.email,
          duplicateOfId: byEmail.get(cleanEmail),
          matchBy: "email"
        });
      } else {
        byEmail.set(cleanEmail, c.id);
      }
    }

    if (!activeContactIds.has(c.id) && new Date(c.updatedAt) < cutoff) {
      inactive.push({
        id: c.id,
        name: c.name,
        number: c.number,
        email: c.email,
        updatedAt: c.updatedAt
      });
    }
  }

  return {
    totalScanned: contacts.length,
    inactiveDays,
    duplicatesCount: duplicates.length,
    invalidCount: invalid.length,
    inactiveCount: inactive.length,
    duplicates: duplicates.slice(0, 100),
    invalid: invalid.slice(0, 100),
    inactive: inactive.slice(0, 100)
  };
}

export async function executeBaseCleanup(params: {
  companyId: number;
  contactIds: number[];
  mode: "archive" | "delete";
}): Promise<{ affected: number; mode: string }> {
  const ids = Array.isArray(params.contactIds)
    ? params.contactIds.map(Number).filter((id) => id > 0)
    : [];
  if (ids.length === 0) return { affected: 0, mode: params.mode };

  if (params.mode === "delete") {
    const affected = await Contact.destroy({
      where: { companyId: params.companyId, id: { [Op.in]: ids } }
    });
    return { affected, mode: "delete" };
  }

  const [affected] = await Contact.update(
    { active: false } as any,
    { where: { companyId: params.companyId, id: { [Op.in]: ids } } }
  );
  return { affected: Number(affected || 0), mode: "archive" };
}
