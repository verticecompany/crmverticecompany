import { Request, Response } from "express";
import { v4 as uuidv4 } from "uuid";
import VerticeStationDoc from "../models/VerticeStationDoc";
import VerticeStationAsset from "../models/VerticeStationAsset";
import AppError from "../errors/AppError";

/**
 * Coleções que a Estação Vértice guarda como banco próprio.
 *
 * O conteúdo real dessas coleções (dados legados de
 * grupo-vertice-ecosystem) é texto livre e específico da agência —
 * briefings de IA, histórico de relacionamento, prompts de imagem,
 * roteamento interno de equipe — sem equivalente estrutural nos
 * modelos genéricos do CRM (Contact, Inventory, Projects etc.).
 * Por isso ficam aqui dentro, como conteúdo próprio da Estação Vértice,
 * e não como atalhos para telas nativas do CRM. Só "Calendário" e
 * "Site institucional" de fato duplicam algo que já existe no CRM —
 * esses dois continuam como atalho no HubPanel.js.
 *
 * "agenda_interna" é diferente: guarda compromissos criados direto na
 * Central da Estação Vértice (sem vínculo com um contato do CRM), para
 * aparecerem mesclados com os agendamentos do CRM no calendário central.
 */
export const ALLOWED_COLLECTIONS = [
  "agentes",
  "roteamento",
  "pedidos",
  "tarefas",
  "atividade",
  "memoria",
  "planejamentos",
  "catalogo",
  "clientes",
  "financeiro_clientes",
  "agenda_interna"
];

function ensureCollection(collection: string): void {
  if (!ALLOWED_COLLECTIONS.includes(collection)) {
    throw new AppError("ERR_COLLECTION_NOT_ALLOWED", 400);
  }
}

export async function listCollections(_req: Request, res: Response): Promise<Response> {
  const counts = await Promise.all(
    ALLOWED_COLLECTIONS.map(async collection => ({
      collection,
      count: await VerticeStationDoc.count({ where: { collection } })
    }))
  );
  return res.json(counts);
}

export async function listDocs(req: Request, res: Response): Promise<Response> {
  const { collection } = req.params;
  ensureCollection(collection);
  const docs = await VerticeStationDoc.findAll({
    where: { collection },
    order: [["updatedAt", "DESC"]]
  });
  return res.json(docs);
}

export async function getDoc(req: Request, res: Response): Promise<Response> {
  const { collection, docId } = req.params;
  ensureCollection(collection);
  const doc = await VerticeStationDoc.findOne({ where: { collection, docId } });
  if (!doc) {
    throw new AppError("ERR_DOC_NOT_FOUND", 404);
  }
  return res.json(doc);
}

export async function upsertDoc(req: Request, res: Response): Promise<Response> {
  const { collection } = req.params;
  ensureCollection(collection);
  const docId = String(req.params.docId || req.body?.docId || uuidv4());
  const data = req.body?.data && typeof req.body.data === "object" ? req.body.data : {};

  const [doc] = await VerticeStationDoc.findOrCreate({
    where: { collection, docId },
    defaults: { collection, docId, data }
  });
  if (doc.data !== data) {
    doc.data = data;
    await doc.save();
  }
  return res.json(doc);
}

export async function deleteDoc(req: Request, res: Response): Promise<Response> {
  const { collection, docId } = req.params;
  ensureCollection(collection);
  const doc = await VerticeStationDoc.findOne({ where: { collection, docId } });
  if (!doc) {
    throw new AppError("ERR_DOC_NOT_FOUND", 404);
  }
  await doc.destroy();
  return res.json({ ok: true });
}

export async function listAssets(_req: Request, res: Response): Promise<Response> {
  const assets = await VerticeStationAsset.findAll({
    attributes: ["id", "filename", "mimeType", "sizeBytes", "createdAt"],
    order: [["createdAt", "DESC"]]
  });
  return res.json(assets);
}

export async function uploadAsset(req: Request, res: Response): Promise<Response> {
  const { filename, mimeType, contentBase64 } = req.body || {};
  if (!filename || !mimeType || !contentBase64) {
    throw new AppError("ERR_ASSET_INVALID", 400);
  }
  const sizeBytes = Buffer.byteLength(String(contentBase64), "base64");
  const asset = await VerticeStationAsset.create({
    filename,
    mimeType,
    contentBase64,
    sizeBytes
  } as VerticeStationAsset);
  return res.json({
    id: asset.id,
    filename: asset.filename,
    mimeType: asset.mimeType,
    sizeBytes: asset.sizeBytes
  });
}

export async function getAsset(req: Request, res: Response): Promise<Response | void> {
  const asset = await VerticeStationAsset.findByPk(req.params.id);
  if (!asset) {
    throw new AppError("ERR_ASSET_NOT_FOUND", 404);
  }
  const buffer = Buffer.from(asset.contentBase64, "base64");
  res.setHeader("Content-Type", asset.mimeType);
  res.setHeader("Content-Disposition", `inline; filename="${asset.filename}"`);
  res.send(buffer);
}

export async function deleteAsset(req: Request, res: Response): Promise<Response> {
  const asset = await VerticeStationAsset.findByPk(req.params.id);
  if (!asset) {
    throw new AppError("ERR_ASSET_NOT_FOUND", 404);
  }
  await asset.destroy();
  return res.json({ ok: true });
}
