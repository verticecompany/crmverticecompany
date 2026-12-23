import AppError from "../../errors/AppError";
import Contact from "../../models/Contact";
import LeadSale from "../../models/LeadSale";
import PlatformAudioAsset from "../../models/PlatformAudioAsset";
import PlatformHelpTicket from "../../models/PlatformHelpTicket";
import PlatformKbArticle from "../../models/PlatformKbArticle";

export async function listAudioAssets(companyId: number) {
  return PlatformAudioAsset.findAll({ where: { companyId }, order: [["createdAt", "DESC"]] });
}

export async function saveAudioAsset(params: { companyId: number; data: any }) {
  const d = params.data || {};
  if (!d.title || !d.fileUrl) throw new AppError("Título e URL do áudio são obrigatórios.", 400);
  return PlatformAudioAsset.create({
    companyId: params.companyId,
    title: String(d.title).trim(),
    category: d.category || "geral",
    fileUrl: String(d.fileUrl).trim(),
    durationSeconds: Number(d.durationSeconds || 0),
    transcription: d.transcription || ""
  } as any);
}

export async function deleteAudioAsset(companyId: number, id: number) {
  const row = await PlatformAudioAsset.findOne({ where: { id, companyId } });
  if (!row) throw new AppError("Áudio não encontrado.", 404);
  await row.destroy();
  return { ok: true };
}

export async function importLegacyBatch(params: {
  companyId: number;
  entityType: "contacts" | "opportunities";
  records: any[];
}) {
  const rows = Array.isArray(params.records) ? params.records : [];
  if (rows.length === 0) throw new AppError("Nenhum registro enviado para importação.", 400);

  let imported = 0;
  let skippedDuplicates = 0;

  if (params.entityType === "contacts") {
    for (const r of rows.slice(0, 500)) {
      const number = String(r.number || r.phone || r.telefone || "").replace(/\D/g, "");
      const name = String(r.name || r.nome || number || "Contato Legado").trim();
      if (!number) continue;
      const existing = await Contact.findOne({ where: { companyId: params.companyId, number } });
      if (existing) {
        skippedDuplicates += 1;
        continue;
      }
      await Contact.create({
        companyId: params.companyId,
        name,
        number,
        email: String(r.email || "")
      } as any);
      imported += 1;
    }
  } else {
    for (const r of rows.slice(0, 500)) {
      const name = String(r.name || r.title || r.titulo || "Oportunidade Legado").trim();
      await LeadSale.create({
        companyId: params.companyId,
        name,
        value: Number(r.value || r.valor || 0),
        status: String(r.status || "novo")
      } as any);
      imported += 1;
    }
  }

  return {
    entityType: params.entityType,
    totalReceived: rows.length,
    imported,
    skippedDuplicates
  };
}

export async function listHelpTickets(companyId: number) {
  return PlatformHelpTicket.findAll({
    where: { companyId },
    order: [["createdAt", "DESC"]]
  });
}

export async function createHelpTicket(params: {
  companyId: number;
  userId: number;
  data: any;
}) {
  const d = params.data || {};
  if (!d.subject) throw new AppError("Assunto do chamado é obrigatório.", 400);
  const priority = ["urgent", "high", "normal", "low"].includes(d.priority) ? d.priority : "normal";
  const slaHours = priority === "urgent" ? 2 : priority === "high" ? 4 : priority === "normal" ? 24 : 48;
  const slaDueAt = new Date(Date.now() + slaHours * 60 * 60 * 1000);

  return PlatformHelpTicket.create({
    companyId: params.companyId,
    userId: params.userId,
    subject: String(d.subject).trim(),
    category: d.category || "suporte",
    priority,
    status: "open",
    description: d.description || "",
    slaDueAt
  } as any);
}

export async function resolveHelpTicket(params: {
  companyId: number;
  ticketId: number;
  status: string;
  resolutionNote?: string;
}) {
  const row = await PlatformHelpTicket.findOne({ where: { id: params.ticketId, companyId: params.companyId } });
  if (!row) throw new AppError("Chamado de ajuda não encontrado.", 404);
  await row.update({
    status: params.status || "resolved",
    resolutionNote: params.resolutionNote ?? row.resolutionNote,
    resolvedAt: params.status === "resolved" ? new Date() : row.resolvedAt
  });
  return row;
}

export async function listKbAndRoadmap(companyId: number) {
  const rows = await PlatformKbArticle.findAll({
    order: [["createdAt", "DESC"]]
  });
  const scoped = rows.filter((r) => r.companyId === null || r.companyId === companyId);
  if (scoped.length === 0) {
    return [
      { id: 0, kind: "changelog", title: "Fases 0 a 6 concluídas no Vértice CRM", category: "Plataforma", statusTag: "Lançado", content: "Estabilização, Captação, Conversas Pro, CRM Pro, Agendamentos/Instâncias, Billing WL e Plataforma API/LGPD." },
      { id: 0, kind: "kb", title: "Como conectar API REST e Servidor MCP", category: "Integrações", statusTag: "Guia", content: "Gere um token com escopos em Plataforma -> API & Webhooks e passe Authorization: Bearer <token>." },
      { id: 0, kind: "roadmap", title: "App Mobile Nativo iOS/Android", category: "Produto", statusTag: "Em breve", content: "Notificações push nativas e atendimento móvel em desenvolvimento." }
    ];
  }
  return scoped;
}

export async function saveKbArticle(params: { companyId: number; data: any }) {
  const d = params.data || {};
  if (!d.title || !d.content) throw new AppError("Título e conteúdo são obrigatórios.", 400);
  return PlatformKbArticle.create({
    companyId: params.companyId,
    kind: ["kb", "changelog", "roadmap"].includes(d.kind) ? d.kind : "kb",
    title: String(d.title).trim(),
    category: d.category || "geral",
    content: String(d.content),
    statusTag: d.statusTag || "Publicado"
  } as any);
}
