import crypto from "crypto";
import { Op } from "sequelize";
import AppError from "../../errors/AppError";
import Contact from "../../models/Contact";
import Ticket from "../../models/Ticket";
import LeadSale from "../../models/LeadSale";
import SchedulingAppointment from "../../models/SchedulingAppointment";
import PlatformLgpdRecord from "../../models/PlatformLgpdRecord";
import PlatformEmbedConfig from "../../models/PlatformEmbedConfig";

export async function listLgpdRecords(companyId: number) {
  return PlatformLgpdRecord.findAll({
    where: { companyId },
    order: [["executedAt", "DESC"]],
    limit: 150
  });
}

export async function registerLgpdConsentOrOptOut(params: {
  companyId: number;
  userId?: number | null;
  contactId?: number | null;
  subjectIdentifier: string;
  recordType: "consent" | "opt_out" | "blacklist";
  consentGranted?: boolean;
  channel?: string;
  reason?: string;
}) {
  const ident = String(params.subjectIdentifier || "").trim();
  if (!ident) throw new AppError("Identificador do titular (telefone/e-mail) é obrigatório.", 400);

  return PlatformLgpdRecord.create({
    companyId: params.companyId,
    contactId: params.contactId || null,
    subjectIdentifier: ident,
    recordType: params.recordType,
    consentGranted: params.recordType === "consent" ? params.consentGranted !== false : false,
    channel: params.channel || "whatsapp",
    reason: params.reason || "",
    executedByUserId: params.userId || null,
    executedAt: new Date()
  } as any);
}

export async function isSubjectOptedOutOrBlacklisted(
  companyId: number,
  subjectIdentifier: string
): Promise<boolean> {
  const ident = String(subjectIdentifier || "").trim();
  if (!ident) return false;
  const hit = await PlatformLgpdRecord.findOne({
    where: {
      companyId,
      subjectIdentifier: ident,
      recordType: { [Op.in]: ["opt_out", "blacklist"] }
    },
    order: [["executedAt", "DESC"]]
  });
  return Boolean(hit);
}

export async function exportContactLgpdDossier(params: {
  companyId: number;
  contactId: number;
  userId: number;
}) {
  const contact = await Contact.findOne({
    where: { id: params.contactId, companyId: params.companyId }
  });
  if (!contact) throw new AppError("Contato não encontrado.", 404);

  const [tickets, opportunities, appointments, privacyHistory] = await Promise.all([
    Ticket.findAll({ where: { companyId: params.companyId, contactId: contact.id }, limit: 100 }),
    LeadSale.findAll({ where: { companyId: params.companyId, contactId: contact.id }, limit: 100 }),
    SchedulingAppointment.findAll({ where: { companyId: params.companyId, contactId: contact.id }, limit: 100 }),
    PlatformLgpdRecord.findAll({ where: { companyId: params.companyId, contactId: contact.id } })
  ]);

  const dossier = {
    exportedAt: new Date().toISOString(),
    companyId: params.companyId,
    contact: contact.toJSON(),
    ticketsCount: tickets.length,
    tickets: tickets.map((t: any) => ({ id: t.id, status: t.status, createdAt: t.createdAt })),
    opportunitiesCount: opportunities.length,
    opportunities: opportunities.map((o: any) => ({ id: o.id, name: o.name, value: o.value, status: o.status })),
    appointmentsCount: appointments.length,
    appointments: appointments.map((a: any) => ({ id: a.id, startAt: a.startAt, status: a.status })),
    privacyHistory
  };

  await PlatformLgpdRecord.create({
    companyId: params.companyId,
    contactId: contact.id,
    subjectIdentifier: contact.number || contact.email || String(contact.id),
    recordType: "export_request",
    consentGranted: true,
    reason: "Exportação de dados pessoais LGPD",
    exportedPayload: dossier,
    executedByUserId: params.userId,
    executedAt: new Date()
  } as any);

  return dossier;
}

export async function anonymizeContactLgpd(params: {
  companyId: number;
  contactId: number;
  userId: number;
  reason?: string;
}) {
  const contact = await Contact.findOne({
    where: { id: params.contactId, companyId: params.companyId }
  });
  if (!contact) throw new AppError("Contato não encontrado.", 404);

  const originalNumber = contact.number;
  const anonHash = crypto
    .createHash("sha256")
    .update(`${params.companyId}:${contact.id}:${Date.now()}`)
    .digest("hex")
    .slice(0, 12);

  await contact.update({
    name: `Titular Anonimizado (${anonHash})`,
    number: `anon_${anonHash}`,
    email: `anon_${anonHash}@redacted.lgpd`
  });

  const record = await PlatformLgpdRecord.create({
    companyId: params.companyId,
    contactId: contact.id,
    subjectIdentifier: originalNumber || `contact:${contact.id}`,
    recordType: "anonymize",
    consentGranted: false,
    reason: params.reason || "Exclusão/Anonimização solicitada pelo titular (LGPD)",
    executedByUserId: params.userId,
    executedAt: new Date()
  } as any);

  return { ok: true, anonHash, record };
}

export async function listEmbedConfigs(companyId: number) {
  return PlatformEmbedConfig.findAll({
    where: { companyId },
    order: [["createdAt", "DESC"]]
  });
}

export async function saveEmbedConfig(params: {
  companyId: number;
  id?: number;
  data: any;
}) {
  const d = params.data || {};
  if (params.id) {
    const row = await PlatformEmbedConfig.findOne({ where: { id: params.id, companyId: params.companyId } });
    if (!row) throw new AppError("Configuração de Embed não encontrada.", 404);
    await row.update(d);
    return row;
  }
  if (!String(d.name || "").trim()) throw new AppError("Nome do widget/embed é obrigatório.", 400);
  const publicKey = `emb_${crypto.randomBytes(12).toString("hex")}`;
  return PlatformEmbedConfig.create({
    companyId: params.companyId,
    name: String(d.name).trim(),
    embedType: d.embedType || "whatsapp_widget",
    publicKey,
    allowedDomains: Array.isArray(d.allowedDomains) ? d.allowedDomains : [],
    scopes: Array.isArray(d.scopes) ? d.scopes : ["widget:chat"],
    whatsappId: d.whatsappId ? Number(d.whatsappId) : null,
    themeColor: d.themeColor || "#2563EB",
    welcomeText: d.welcomeText || "Olá! Como podemos ajudar hoje?",
    isActive: d.isActive !== false
  } as any);
}

export async function verifyAndLogEmbedAccess(params: {
  publicKey: string;
  origin?: string | null;
}) {
  const cfg = await PlatformEmbedConfig.findOne({
    where: { publicKey: params.publicKey, isActive: true }
  });
  if (!cfg) throw new AppError("Widget/Embed não encontrado ou inativo.", 404);

  const originStr = String(params.origin || "").trim();
  const allowed: string[] = Array.isArray(cfg.allowedDomains) ? cfg.allowedDomains : [];
  if (allowed.length > 0 && originStr) {
    let hostname = originStr;
    try {
      hostname = new URL(originStr).hostname;
    } catch {
      hostname = originStr;
    }
    const ok = allowed.some((dom) => hostname === dom || hostname.endsWith(`.${dom}`) || dom === "*");
    if (!ok) {
      throw new AppError(`Domínio não autorizado no Embed SDK: ${hostname}`, 403);
    }
  }

  await cfg.update({
    accessCount: Number(cfg.accessCount || 0) + 1,
    lastAccessedAt: new Date(),
    lastOrigin: originStr || cfg.lastOrigin
  });

  return cfg;
}
