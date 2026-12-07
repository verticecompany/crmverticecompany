import LeadPipeline from "../../models/LeadPipeline";
import LeadPipelineStage from "../../models/LeadPipelineStage";
import LeadSale from "../../models/LeadSale";
import Prompt from "../../models/Prompt";
import { geminiGenerateContent } from "../../providers/gemini/runtime/GeminiRuntime";
import { loadGeminiApiKeyForCompany } from "../../providers/gemini/services/GeminiIntegrationService";
import { GEMINI_DEFAULT_MODEL } from "../../providers/gemini/utils/isGeminiModel";
import logger from "../../utils/logger";

export type SdrExtractedLead = {
  nome: string | null;
  telefone: string | null;
  email: string | null;
  data_horario: string | null;
  agendamento_concluido: boolean;
};

export type SdrRespondInput = {
  companyId: number;
  promptId?: number;
  simulateOnly?: boolean;
  model?: string;
  agentName?: string;
  representativeName?: string;
  tone?: string;
  context?: string;
  script?: string;
  schedule?: {
    durationMinutes?: number;
    bookingLink?: string;
    slotsText?: string;
  };
  medias?: Array<{ key: string; title?: string; url?: string }>;
  webhookUrl?: string;
  autoMovePipeline?: boolean;
  messages: Array<{ role: string; content: string }>;
};

export type SdrRespondResult = {
  ok: true;
  model: string;
  currentStage: string;
  paused: boolean;
  segment: string;
  reply: string;
  bubbles: string[];
  extracted: SdrExtractedLead;
  crmLeadId: number | null;
};

export function splitSdrResponseIntoBubbles(replyText: string): string[] {
  const normalized = String(replyText || "").replace(/\r\n/g, "\n").trim();
  if (!normalized) return [];
  return normalized
    .split(/\n{2,}/)
    .map((bubble) =>
      bubble
        .split("\n")
        .map((line) => {
          const t = line.trim();
          if (t === "-") return "\n";
          if (t === "—") return "\n—\n";
          return line;
        })
        .join("\n")
        .replace(/\n{3,}/g, "\n\n")
        .trim()
    )
    .filter(Boolean);
}

function parseJsonFromGeminiText(raw: string): any {
  const cleaned = String(raw || "")
    .trim()
    .replace(/^```json\s*/i, "")
    .replace(/^```\s*/i, "")
    .replace(/```\s*$/i, "")
    .trim();
  try {
    return JSON.parse(cleaned);
  } catch {
    const first = cleaned.indexOf("{");
    const last = cleaned.lastIndexOf("}");
    if (first >= 0 && last > first) {
      try {
        return JSON.parse(cleaned.slice(first, last + 1));
      } catch {
        return null;
      }
    }
    return null;
  }
}

async function upsertScheduledLeadInCrm(params: {
  companyId: number;
  extracted: SdrExtractedLead;
  segment: string;
  agentName: string;
  historySummary: string;
}): Promise<number | null> {
  const { companyId, extracted, segment, agentName, historySummary } = params;
  const pipeline = await LeadPipeline.findOne({
    where: { companyId },
    order: [["id", "ASC"]]
  });

  let targetStatus = "reuniao_agendada";
  if (pipeline) {
    const stages = await LeadPipelineStage.findAll({
      where: { companyId, pipelineId: pipeline.id },
      order: [["order", "ASC"]]
    });
    const matched = stages.find((st) => {
      const lbl = String(st.label || "").toLowerCase();
      const key = String(st.key || "").toLowerCase();
      return (
        lbl.includes("reuni") ||
        lbl.includes("agendad") ||
        lbl.includes("demonstra") ||
        key.includes("reuni") ||
        key.includes("agendad")
      );
    });
    if (matched?.key) targetStatus = matched.key;
  }

  const phoneClean = String(extracted.telefone || "").trim();
  const emailClean = String(extracted.email || "").trim();

  let existing: LeadSale | null = null;
  if (phoneClean) {
    existing = await LeadSale.findOne({ where: { companyId, phone: phoneClean } });
  }
  if (!existing && emailClean) {
    existing = await LeadSale.findOne({ where: { companyId, email: emailClean } });
  }

  const description = [
    `Agendamento SDR IA (${agentName})`,
    `Segmento: ${segment}`,
    `Data/Horário: ${extracted.data_horario || "Não informado"}`,
    `E-mail: ${emailClean || "-"}`,
    "",
    historySummary.slice(0, 1000)
  ].join("\n");

  const tags = [segment || "SDR IA", "Reunião Agendada"].filter(Boolean);

  if (existing) {
    await existing.update({
      name: extracted.nome || existing.name,
      phone: phoneClean || existing.phone,
      email: emailClean || existing.email,
      status: targetStatus,
      tags,
      description
    });
    return existing.id;
  }

  const created = await LeadSale.create({
    companyId,
    pipelineId: pipeline?.id || null,
    name: extracted.nome || "Lead Agendado SDR",
    phone: phoneClean || "",
    email: emailClean || "",
    status: targetStatus,
    origin: `Agente SDR (${agentName})`,
    tags,
    description,
    date: new Date()
  } as any);

  return created.id;
}

export async function runSdrAgentRespond(
  input: SdrRespondInput
): Promise<SdrRespondResult> {
  const apiKey = await loadGeminiApiKeyForCompany(input.companyId);

  let promptRow: Prompt | null = null;
  if (input.promptId) {
    promptRow = await Prompt.findOne({
      where: { id: input.promptId, companyId: input.companyId }
    });
  }

  const agentName = input.agentName || promptRow?.name || "Agente SDR";
  const representativeName = input.representativeName || agentName;
  const tone = input.tone || "Consultivo, objetivo e cordial";
  const context = input.context || promptRow?.prompt || "";
  const script = input.script || "";
  const scheduleText =
    input.schedule?.slotsText ||
    "Segunda a Sexta: 09:00 às 12:00 e 14:00 às 18:00 (15 min)";
  const bookingLink = input.schedule?.bookingLink || "";
  const mediasText = (input.medias || [])
    .map((m) => `#${m.key} (${m.title || m.key}${m.url ? `: ${m.url}` : ""})`)
    .join("\n");

  const systemInstruction = `Você é o agente SDR "${agentName}" (${representativeName}). Tom de voz: ${tone}.

CONTEXTO E REGRAS:
${context}

AGENDA DISPONÍVEL (*horarios_disponiveis):
${scheduleText}
Link de agendamento (*link_agendamento): ${bookingLink || "(enviar após confirmação)"}
REGRA RÍGIDA DE AGENDA: Nunca invente horários fora da lista acima.

MÍDIAS DISPONÍVEIS:
${mediasText || "(nenhuma mídia cadastrada)"}

ROTEIRO POR ETAPAS E BOLHAS:
${script}

FORMATO OBRIGATÓRIO DA RESPOSTA:
Responda EXCLUSIVAMENTE com um JSON válido (sem markdown, sem \`\`\`json) seguindo exatamente este schema:
{
  "currentStage": "nome da etapa atual (ex: # ETAPA 1 — BOAS-VINDAS)",
  "paused": false,
  "segment": "B2B Clínica" | "B2C CPF" | "indefinido",
  "reply": "texto da resposta para o lead. Use \\n\\n para separar bolhas de mensagem e — em linha própria para quebra visual.",
  "extracted": {
    "nome": "string ou null",
    "telefone": "string ou null",
    "email": "string ou null",
    "data_horario": "string ou null",
    "agendamento_concluido": false
  }
}

REGRAS DE PAUSA E EXTRAÇÃO:
- Se a mensagem do lead for vaga (ex: "oi", "olá", "quero ajuda"), defina "paused": true, cumprimente e pergunte o que precisa + se é Clínica/Empresa (B2B) ou Pessoa Física (B2C) antes de avançar para Etapa 2/3.
- Só defina "agendamento_concluido": true quando tiver coletado Nome, Telefone, E-mail e Data/Horário escolhido dentro dos horários disponíveis.`;

  const model = input.model || GEMINI_DEFAULT_MODEL;
  const generated = await geminiGenerateContent({
    apiKey,
    model,
    systemInstruction,
    messages: input.messages,
    maxOutputTokens: 2048,
    temperature: 0.3
  });

  const parsed = parseJsonFromGeminiText(generated.text);
  const reply = String(parsed?.reply || generated.text || "").trim();
  const bubbles = splitSdrResponseIntoBubbles(reply);
  const extracted: SdrExtractedLead = {
    nome: parsed?.extracted?.nome || null,
    telefone: parsed?.extracted?.telefone || null,
    email: parsed?.extracted?.email || null,
    data_horario: parsed?.extracted?.data_horario || null,
    agendamento_concluido: Boolean(parsed?.extracted?.agendamento_concluido)
  };
  const segment = String(parsed?.segment || "indefinido");

  let crmLeadId: number | null = null;
  if (
    !input.simulateOnly &&
    input.autoMovePipeline !== false &&
    extracted.agendamento_concluido
  ) {
    try {
      const historySummary = input.messages
        .slice(-8)
        .map((m) => `${m.role === "user" ? "Lead" : "SDR"}: ${m.content}`)
        .join("\n");
      crmLeadId = await upsertScheduledLeadInCrm({
        companyId: input.companyId,
        extracted,
        segment,
        agentName,
        historySummary
      });
    } catch (err) {
      logger.warn({
        msg: "[SDR-ORCHESTRATOR] erro ao salvar lead agendado no CRM",
        err: String((err as Error)?.message || err)
      });
    }

    if (input.webhookUrl && /^https?:\/\//i.test(input.webhookUrl)) {
      fetch(input.webhookUrl, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          event: "sdr_meeting_scheduled",
          companyId: input.companyId,
          crmLeadId,
          segment,
          extracted
        })
      }).catch(() => {});
    }
  }

  return {
    ok: true,
    model: generated.model,
    currentStage: String(parsed?.currentStage || "Atendimento SDR"),
    paused: Boolean(parsed?.paused),
    segment,
    reply,
    bubbles,
    extracted,
    crmLeadId
  };
}
