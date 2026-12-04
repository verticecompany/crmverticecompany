/**
 * Importação dos dados históricos da Estação Vértice (app antigo
 * grupo-vertice-ecosystem, exportado em 22/11/2026) para dentro do CRM,
 * nas tabelas VerticeStationDocs / VerticeStationAssets.
 *
 * Idempotente: pode ser rodado mais de uma vez sem duplicar —
 * upsert por (collection, docId) nos docs, e os assets são inseridos uma
 * única vez (reconhecidos pelo filename).
 *
 * Uso (dentro de backend/):
 *   npx ts-node -r tsconfig-paths/register src/db/legacy-import/importEstacaoVerticeLegacy.ts
 * ou, se houver um script no package.json:
 *   npm run import:estacao-legacy
 *
 * Não importa a coleção "colaboradores" do export antigo (contém hash de
 * senha do sistema anterior, incompatível com o login deste CRM — os 3
 * acessos da Estação Vértice aqui são controlados por
 * backend/src/helpers/verticeStationAccess.ts, não por essa coleção).
 */
import fs from "fs";
import path from "path";
import "dotenv/config";
import sequelize from "../../database/index";
import VerticeStationDoc from "../../models/VerticeStationDoc";
import VerticeStationAsset from "../../models/VerticeStationAsset";

const LEGACY_DIR = path.resolve(__dirname, "estacao-vertice-legacy");
const DATA_DIR = path.join(LEGACY_DIR, "data");
const ASSETS_DIR = path.join(LEGACY_DIR, "assets");

// Coleções que vão 1:1 para VerticeStationDocs, sem transformação de estrutura.
const DIRECT_COLLECTIONS = [
  "agentes",
  "roteamento",
  "pedidos",
  "tarefas",
  "atividade",
  "memoria",
  "planejamentos",
  "catalogo",
  "clientes"
];

const MIME_BY_EXT: Record<string, string> = {
  ".png": "image/png",
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".webp": "image/webp",
  ".gif": "image/gif",
  ".svg": "image/svg+xml",
  ".pdf": "application/pdf"
};

type JsonValue = string | number | boolean | null | JsonValue[] | { [k: string]: JsonValue };

function remapAssetIds(value: JsonValue, assetMap: Record<string, string>): JsonValue {
  if (typeof value === "string") return assetMap[value] ?? value;
  if (Array.isArray(value)) return value.map(v => remapAssetIds(v, assetMap));
  if (value && typeof value === "object") {
    const out: Record<string, JsonValue> = {};
    for (const [k, v] of Object.entries(value)) out[k] = remapAssetIds(v, assetMap);
    return out;
  }
  return value;
}

async function importAssets(): Promise<Record<string, string>> {
  const map: Record<string, string> = {};
  if (!fs.existsSync(ASSETS_DIR)) return map;

  for (const file of fs.readdirSync(ASSETS_DIR)) {
    const ext = path.extname(file).toLowerCase();
    const mimeType = MIME_BY_EXT[ext];
    if (!mimeType) {
      console.warn(`[import:estacao-legacy] arquivo com extensão desconhecida, ignorado: ${file}`);
      continue;
    }
    const oldId = path.basename(file, ext);
    const buf = fs.readFileSync(path.join(ASSETS_DIR, file));

    const existing = await VerticeStationAsset.findOne({ where: { filename: file } });
    if (existing) {
      map[oldId] = existing.id;
      console.log(`[import:estacao-legacy] asset já importado, reutilizando: ${file} -> ${existing.id}`);
      continue;
    }

    const created = await VerticeStationAsset.create({
      filename: file,
      mimeType,
      sizeBytes: buf.byteLength,
      contentBase64: buf.toString("base64")
    });
    map[oldId] = created.id;
    console.log(`[import:estacao-legacy] asset importado: ${file} (${mimeType}, ${buf.byteLength}B) -> ${created.id}`);
  }
  return map;
}

async function importCollection(collection: string, assetMap: Record<string, string>): Promise<number> {
  const dir = path.join(DATA_DIR, collection);
  if (!fs.existsSync(dir)) return 0;

  let count = 0;
  for (const file of fs.readdirSync(dir).filter(f => f.endsWith(".json"))) {
    const docId = path.basename(file, ".json").slice(0, 140);
    const raw = JSON.parse(fs.readFileSync(path.join(dir, file), "utf8")) as JsonValue;
    const data = remapAssetIds(raw, assetMap) as Record<string, unknown>;
    delete data.id;

    const [doc] = await VerticeStationDoc.findOrCreate({
      where: { collection, docId },
      defaults: { collection, docId, data }
    });
    if (JSON.stringify(doc.data) !== JSON.stringify(data)) {
      doc.data = data;
      await doc.save();
    }
    count++;
  }
  console.log(`[import:estacao-legacy] ${collection}: ${count} documento(s)`);
  return count;
}

// A coleção "financeiro" do export vira "financeiro_clientes" (um doc por cliente).
async function importFinanceiro(assetMap: Record<string, string>): Promise<number> {
  const dir = path.join(DATA_DIR, "financeiro");
  if (!fs.existsSync(dir)) return 0;

  let count = 0;
  for (const file of fs.readdirSync(dir).filter(f => f.endsWith(".json"))) {
    const clienteId = path.basename(file, ".json").slice(0, 140);
    const raw = JSON.parse(fs.readFileSync(path.join(dir, file), "utf8")) as JsonValue;
    const data = remapAssetIds(raw, assetMap) as Record<string, unknown>;
    delete data.id;

    const collection = "financeiro_clientes";
    const [doc] = await VerticeStationDoc.findOrCreate({
      where: { collection, docId: clienteId },
      defaults: { collection, docId: clienteId, data }
    });
    if (JSON.stringify(doc.data) !== JSON.stringify(data)) {
      doc.data = data;
      await doc.save();
    }
    count++;
  }
  console.log(`[import:estacao-legacy] financeiro_clientes: ${count} documento(s)`);
  return count;
}

export async function importEstacaoVerticeLegacyData(): Promise<void> {
  console.log("[import:estacao-legacy] iniciando importação dos dados históricos da Estação Vértice...");

  const assetMap = await importAssets();

  let total = 0;
  for (const collection of DIRECT_COLLECTIONS) {
    total += await importCollection(collection, assetMap);
  }
  total += await importFinanceiro(assetMap);

  console.log(
    `[import:estacao-legacy] concluído: ${total} documento(s) de dados + ${Object.keys(assetMap).length} arquivo(s).`
  );
}

if (require.main === module) {
  importEstacaoVerticeLegacyData()
    .then(async () => {
      await sequelize.close();
      process.exit(0);
    })
    .catch(async err => {
      console.error("[import:estacao-legacy] falha:", err);
      await sequelize.close();
      process.exit(1);
    });
}
