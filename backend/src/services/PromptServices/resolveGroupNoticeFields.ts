/**
 * resolveGroupNoticeFields — item 2 do pedido de 21/12/2026 (ticket 122).
 *
 * Problema observado: o ticket 122 respondeu carro/material/tipo de capa normalmente
 * (confirmado em knownFacts: carro="Volkswagen Up", material="courvin",
 * tipo_capa="igual à original"), mas o aviso "NOVO PEDIDO" saiu com os 5 campos como
 * "não informado". Causa: handleAvisarGrupoWhatsapp só lia os campos que o próprio
 * modelo (LLM) passasse como argumentos da function-call (actionVariables); quando a
 * ação foi disparada por um caminho que não preencheu esses argumentos (ex.: script/
 * intent automático, ou fallback legado durante a instabilidade de cota do Gemini
 * naquela noite), os campos vinham vazios mesmo com o dado já conhecido.
 *
 * Esta função monta o resumo pelo CÓDIGO, em camadas, nunca confiando cegamente só no
 * que o modelo passou na function-call:
 *   1) o que o modelo passou agora na function-call (mais barato, já pronto);
 *   2) knownFacts (memória conversacional já computada pelo orquestrador);
 *   3) extração por chamada a um modelo (JSON estruturado) sobre as últimas mensagens;
 *   4) fallback por regras (regex/palavras-chave) sobre as mesmas últimas mensagens.
 * "não informado" só quando nenhuma camada encontrou o dado.
 */

import { Op } from "sequelize";
import Message from "../../models/Message";
import { readOrderClosedAt } from "../WbotServices/aiHandoffState";
import Prompt from "../../models/Prompt";
import Ticket from "../../models/Ticket";
import logger from "../../utils/logger";
import { createGeminiAgentResponse } from "../../providers/gemini/runtime/GeminiAgentResponseService";
import { resolveGeminiModelId } from "../../providers/gemini/utils/isGeminiModel";

export const SUMMARY_FIELD_KEYS = [
  "carro",
  "lugares_banco",
  "material",
  "tipo_capa",
  "dia_periodo"
] as const;

export type SummaryFieldKey = (typeof SUMMARY_FIELD_KEYS)[number];
export type SummaryFields = Record<SummaryFieldKey, string>;

const FIELD_LABELS: Record<SummaryFieldKey, string> = {
  carro: "Carro (marca e modelo do veículo)",
  lugares_banco: "Quantidade de lugares e/ou tipo e posição do banco",
  material: "Material da capa (ex.: courvin, tecido, couro, impermeável)",
  tipo_capa: "Tipo da capa (ex.: igual ao original, colorida, estampada, lisa)",
  dia_periodo: "Dia e período em que o cliente disse que vai à loja"
};

const EMPTY_FIELDS: SummaryFields = {
  carro: "",
  lugares_banco: "",
  material: "",
  tipo_capa: "",
  dia_periodo: ""
};

function cleanStr(v: unknown, maxLen = 160): string {
  const s = typeof v === "string" ? v.trim() : "";
  return s.slice(0, maxLen);
}

/** Transcrição curta "Cliente: ..." / "Agente: ..." das últimas mensagens do ticket. */
async function buildTranscript(ticketId: number, since: Date | null, maxTurns = 20): Promise<string> {
  try {
    const rows = await Message.findAll({
      where: since ? { ticketId, createdAt: { [Op.gt]: since } } : { ticketId },
      order: [["createdAt", "DESC"]],
      limit: maxTurns
    });
    return rows
      .reverse()
      .map((m: any) => {
        const who = m.fromMe ? "Agente" : "Cliente";
        const body = String(m.body || "").trim().slice(0, 300);
        return body ? `${who}: ${body}` : "";
      })
      .filter(Boolean)
      .join("\n");
  } catch (e) {
    logger.warn(`[GROUP-NOTICE-FIELDS] falha ao montar transcrição ticket=${ticketId}`, e as any);
    return "";
  }
}

function mergeFromKnownFacts(
  result: SummaryFields,
  knownFacts: Record<string, unknown> | null | undefined
): void {
  if (!knownFacts) return;
  const aliases: Record<SummaryFieldKey, string[]> = {
    carro: ["carro", "veiculo", "car"],
    lugares_banco: ["lugares_banco", "lugaresBanco", "lugares", "banco", "seats"],
    material: ["material"],
    tipo_capa: ["tipo_capa", "tipoCapa", "coverType"],
    // "dia" é a chave real que o orquestrador usa hoje (knownFacts não tem "dia_periodo"
    // nem sempre); "preferredTime" cobre casos como "Amanhã mesmo".
    dia_periodo: ["dia_periodo", "diaPeriodo", "dia", "preferredTime", "data"]
  };
  for (const key of SUMMARY_FIELD_KEYS) {
    if (result[key]) continue;
    for (const alias of aliases[key]) {
      const v = cleanStr(knownFacts[alias]);
      if (v) {
        result[key] = v;
        break;
      }
    }
  }
}

function parseJsonLoose(raw: string): Record<string, unknown> | null {
  const trimmed = String(raw || "")
    .trim()
    .replace(/^```(?:json)?/i, "")
    .replace(/```$/, "")
    .trim();
  if (!trimmed) return null;
  try {
    const parsed = JSON.parse(trimmed);
    return parsed && typeof parsed === "object" && !Array.isArray(parsed) ? parsed : null;
  } catch {
    const match = trimmed.match(/\{[\s\S]*\}/);
    if (!match) return null;
    try {
      const parsed = JSON.parse(match[0]);
      return parsed && typeof parsed === "object" && !Array.isArray(parsed) ? parsed : null;
    } catch {
      return null;
    }
  }
}

/** Extração por chamada a um modelo (JSON estruturado), só para os campos que faltam. */
async function extractFieldsViaLlm(
  prompt: Prompt | null | undefined,
  transcript: string,
  missing: SummaryFieldKey[]
): Promise<Partial<SummaryFields> | null> {
  if (!prompt || !transcript.trim() || !missing.length) return null;
  const apiKey = cleanStr((prompt as any)?.apiKey, 400);
  if (!apiKey) return null;

  const model = resolveGeminiModelId(cleanStr((prompt as any)?.model, 80));
  const fieldLines = missing
    .map((key) => `  "${key}": string // ${FIELD_LABELS[key]}; "" se não houver menção clara`)
    .join("\n");
  const system = [
    "Você extrai dados de uma conversa de atendimento de uma loja de capas de banco automotivas.",
    "Leia a conversa (CLIENTE/AGENTE) e devolva SOMENTE um objeto JSON, sem markdown, sem texto fora do JSON, assim:",
    "{",
    fieldLines,
    "}",
    "Regra crítica: use só o que o CLIENTE disse explicitamente nesta conversa. Nunca invente ou deduza um valor que não foi dito."
  ].join("\n");
  const user = `Conversa (mais antiga primeiro):\n${transcript}\n\nDevolva o JSON agora.`;

  try {
    const result = await Promise.race([
      createGeminiAgentResponse({
        apiKey,
        model,
        messages: [
          { role: "system", content: system },
          { role: "user", content: user }
        ],
        maxTokens: 300,
        temperature: 0
      }),
      new Promise<never>((_, reject) =>
        setTimeout(() => reject(new Error("group_notice_extract_timeout")), 12_000)
      )
    ]);
    const parsed = parseJsonLoose(String(result?.content || ""));
    if (!parsed) return null;
    const out: Partial<SummaryFields> = {};
    for (const key of missing) {
      const v = cleanStr(parsed[key]);
      if (v) out[key] = v;
    }
    return out;
  } catch (e) {
    logger.warn(
      `[GROUP-NOTICE-FIELDS] extração via modelo falhou (prompt=${(prompt as any)?.id}): ${
        (e as any)?.message || e
      }`
    );
    return null;
  }
}

const MATERIAL_KEYWORDS: Array<[string, string]> = [
  ["courvin", "Courvin"],
  ["couro ecologico", "Couro ecológico"],
  ["couro ecológico", "Couro ecológico"],
  ["couro", "Couro"],
  ["impermeavel", "Impermeável"],
  ["impermeável", "Impermeável"],
  ["neoprene", "Neoprene"],
  ["nylon", "Nylon"],
  ["tecido", "Tecido"],
  ["veludo", "Veludo"],
  ["suede", "Suede"]
];

const TIPO_CAPA_PATTERNS: Array<[RegExp, string]> = [
  [/igual\s+a[oó]?\s+original/i, "Igual ao original"],
  [/colorid/i, "Colorida"],
  [/estampad/i, "Estampada"],
  [/\blisa\b/i, "Lisa"],
  [/premium/i, "Premium"]
];

const DIA_PATTERNS: Array<[RegExp, string]> = [
  [/\bhoje\s+mesmo\b/i, "hoje"],
  [/\bhoje\b/i, "hoje"],
  [/\bamanh[aã]\s+mesmo\b/i, "amanhã"],
  [/\bamanh[aã]\b/i, "amanhã"],
  [/segunda(?:-feira)?/i, "segunda"],
  [/ter[cç]a(?:-feira)?/i, "terça"],
  [/quarta(?:-feira)?/i, "quarta"],
  [/quinta(?:-feira)?/i, "quinta"],
  [/sexta(?:-feira)?/i, "sexta"],
  [/s[aá]bado/i, "sábado"],
  [/domingo/i, "domingo"]
];

const PERIODO_PATTERNS: Array<[RegExp, string]> = [
  [/manh[aã]/i, "de manhã"],
  [/tarde/i, "à tarde"],
  [/noite/i, "à noite"]
];

const CAR_BRANDS = [
  "volkswagen", "vw", "fiat", "chevrolet", "gm", "ford", "hyundai", "toyota",
  "honda", "renault", "jeep", "nissan", "peugeot", "citroen", "citroën",
  "chery", "caoa", "byd", "mitsubishi", "kia", "mercedes", "bmw", "audi",
  "volvo", "ram", "troller"
];

/** Cliente costuma dizer só o modelo, sem a marca ("Logan 2019", "Corcel 2"). */
const CAR_MODELS =
  /\b(logan|sandero|duster|kwid|gol|voyage|saveiro|polo|virtus|fusca|kombi|uno|palio|siena|strada|toro|argo|mobi|cronos|onix|prisma|corsa|celta|cruze|spin|montana|hb20|creta|corolla|etios|yaris|hilux|civic|fiesta|ecosport|ranger|corcel|chevette|opala|monza|kadett)\b(\s+(19|20)?\d{2}\b|\s+\d\b)?/i;

/** Fallback por regras (regex/palavras-chave) sobre a mesma transcrição, só last resort. */
function regexExtractFields(
  transcript: string,
  missing: SummaryFieldKey[]
): Partial<SummaryFields> {
  const out: Partial<SummaryFields> = {};
  const clientText = transcript
    .split("\n")
    .filter((l) => l.startsWith("Cliente:"))
    .map((l) => l.slice("Cliente:".length).trim())
    .join(" \n ");
  if (!clientText) return out;
  const lower = clientText.toLowerCase();

  if (missing.includes("material")) {
    const hit = MATERIAL_KEYWORDS.find(([kw]) => lower.includes(kw));
    if (hit) out.material = hit[1];
  }
  if (missing.includes("tipo_capa")) {
    const hit = TIPO_CAPA_PATTERNS.find(([re]) => re.test(clientText));
    if (hit) out.tipo_capa = hit[1];
  }
  if (missing.includes("dia_periodo")) {
    const diaHit = DIA_PATTERNS.find(([re]) => re.test(clientText));
    const periodoHit = PERIODO_PATTERNS.find(([re]) => re.test(clientText));
    const parts = [diaHit?.[1], periodoHit?.[1]].filter(Boolean);
    if (parts.length) out.dia_periodo = parts.join(" ");
  }
  if (missing.includes("carro")) {
    for (const brand of CAR_BRANDS) {
      const idx = lower.indexOf(brand);
      if (idx >= 0) {
        const snippet = clientText
          .slice(idx, idx + 40)
          .split(/\s+/)
          .slice(0, 3)
          .join(" ")
          .replace(/[.,!?]+$/, "")
          .trim();
        if (snippet) {
          out.carro = snippet;
          break;
        }
      }
    }
  }
  if (missing.includes("carro") && !out.carro) {
    const model = clientText.match(CAR_MODELS);
    if (model) out.carro = model[0].trim();
  }
  if (missing.includes("lugares_banco")) {
    const m =
      clientText.match(/(\d+\s*lugares?[^.\n]{0,40})/i) ||
      clientText.match(/(banco[^.\n]{0,40})/i);
    if (m) out.lugares_banco = cleanStr(m[1], 120);
  }

  return out;
}

const W = "(?![A-Za-zÀ-ÿ])";
const L = "(?<![A-Za-zÀ-ÿ])";
const TIME_ATOM = new RegExp(
  L +
    "(?:depois de amanh[aã]|hoje|amanh[aã]|(?:segunda|ter[cç]a|quarta|quinta|sexta)(?:-feira)?|s[aá]bado|domingo" +
    "|(?:fim|final) de semana|semana que vem|pr[oó]xima semana|dia \\d{1,2}(?:/\\d{1,2})?|\\d{1,2}/\\d{1,2}" +
    "|(?:(?:de|da|pela|na|[aà]) )?(?:manh[aã](?:zinha)?|tarde|noite)|cedo|meio[- ]dia|(?:depois|antes) do almo[cç]o" +
    "|(?:[aà]s )?\\d{1,2} ?(?:h(?:\\d{2})?|:\\d{2}|horas?|da manh[aã]|da tarde|da noite)|[aà]s \\d{1,2})" +
    W,
  "gi"
);
const TIME_LEAD = new RegExp(
  L +
    "(?:pr[oó]xim[ao]|ess[ae]|nest[ae]|depois d[ae]s?|antes d[ae]s?|a partir d[ae]s?|at[eé](?: [aà]s)?|entre(?: as)?" +
    "|(?:no )?(?:fim|final|come[cç]o|in[ií]cio)(?: d[ae])?|l[aá] pelas|pelas|umas|por volta d[ae]s?) $",
  "i"
);
const TIME_GLUE = new RegExp(
  "^(?:[ ,]|(?:de|da|na|no|ao|pela|[aà]s?|e|ou|at[eé]|bem|mesmo|l[aá]|por volta|pelas|das|umas|depois|antes|que vem)" + W + ")*$",
  "i"
);

/** Devolve só o trecho de dia e horário. "Vou amanhã de manhã, coloca que é teste" vira "amanhã de manhã". */
export function trimDiaPeriodo(value: string): string {
  const affirmed: string[] = [];
  const negated: string[] = [];
  // Frase por frase: "Não sei o tipo ainda. Vou amanhã" não nega o dia.
  for (const sentence of value.split(/[.!?;\n]+/)) {
    const found = daySpans(sentence);
    if (!found.length) continue;
    // Negação no mesmo pedaço do dia ("não posso amanhã, só sexta"): cortar mudaria o sentido.
    const negatesDay = sentence.split(",").some(clause => NEGATION.test(clause) && daySpans(clause).length);
    if (negatesDay) negated.push(sentence.trim());
    else affirmed.push(...found);
  }
  const kept = affirmed.length ? affirmed : negated;
  return kept.length ? kept.join(", ") : value;
}

const NEGATION = /(?<![A-Za-zÀ-ÿ])n[aã]o(?![A-Za-zÀ-ÿ])/i;

function daySpans(value: string): string[] {
  const spans: Array<[number, number]> = [];
  for (const m of Array.from(value.matchAll(TIME_ATOM))) {
    let start = m.index as number;
    const end = start + m[0].length;
    const lead = value.slice(0, start).match(TIME_LEAD);
    if (lead) start -= lead[0].length;
    const last = spans[spans.length - 1];
    if (last && (start <= last[1] || TIME_GLUE.test(value.slice(last[1], start)))) last[1] = end;
    else spans.push([start, end]);
  }
  return spans.map(([a, b]) => value.slice(a, b).trim());
}

const TIPO_CAPA_MENTION = /original|f[aá]brica|colorid|estampad|\blisa\b|premium|estilo|modelo da capa|tipo d[ea] capa|personaliz|esportiv|bordad/i;

/**
 * Descarta campo que o pedido atual não sustenta (herança de pedido anterior do mesmo
 * contato, vinda da function-call ou da memória do agente).
 */
function dropUnsupportedFields(result: SummaryFields, transcript: string, hasPreviousOrder: boolean) {
  if (!transcript) return;
  const lines = transcript.split("\n");
  const tipoSupported = lines.some(
    (line, i) =>
      TIPO_CAPA_MENTION.test(line) &&
      (line.startsWith("Cliente:") ||
        (line.includes("?") && lines.slice(i + 1).some(l => l.startsWith("Cliente:"))))
  );
  if (!tipoSupported) result.tipo_capa = "";
  if (hasPreviousOrder) {
    const clientText = lines.filter(l => l.startsWith("Cliente:")).join("\n");
    if (!clientText.match(TIME_ATOM)) result.dia_periodo = "";
  }
}

export async function resolveGroupNoticeSummaryFields(params: {
  ticket: Ticket;
  prompt?: Prompt | null;
  toolCallFields: Partial<Record<SummaryFieldKey, string>>;
  knownFacts?: Record<string, unknown> | null;
}): Promise<SummaryFields> {
  const result: SummaryFields = { ...EMPTY_FIELDS };

  // 1) o que o modelo já passou na function-call desta vez.
  for (const key of SUMMARY_FIELD_KEYS) {
    const v = cleanStr(params.toolCallFields?.[key]);
    if (v) result[key] = v;
  }

  // 2) knownFacts (memória conversacional já computada pelo orquestrador).
  mergeFromKnownFacts(result, params.knownFacts);

  const since = await readOrderClosedAt(params.ticket.id);
  const transcript = await buildTranscript(params.ticket.id, since, 20);
  dropUnsupportedFields(result, transcript, !!since);

  const missingAfterKnown = SUMMARY_FIELD_KEYS.filter((k) => !result[k]);
  if (!missingAfterKnown.length) {
    result.dia_periodo = trimDiaPeriodo(result.dia_periodo);
    return result;
  }

  // 3) extração por chamada a um modelo (JSON estruturado).
  const llmFields = await extractFieldsViaLlm(params.prompt, transcript, missingAfterKnown);
  if (llmFields) {
    for (const key of missingAfterKnown) {
      const v = llmFields[key];
      if (v) result[key] = v;
    }
  }

  // 4) fallback por regras, só para o que ainda faltar.
  const stillMissing = SUMMARY_FIELD_KEYS.filter((k) => !result[k]);
  if (stillMissing.length && transcript) {
    const regexFields = regexExtractFields(transcript, stillMissing);
    for (const key of stillMissing) {
      const v = regexFields[key];
      if (v) result[key] = v;
    }
  }

  dropUnsupportedFields(result, transcript, !!since);
  result.dia_periodo = trimDiaPeriodo(result.dia_periodo);
  return result;
}
