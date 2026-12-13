import { Part } from "@google/generative-ai";
import Whatsapp from "../../models/Whatsapp";
import Queue from "../../models/Queue";
import Tag from "../../models/Tag";
import LeadPipelineStage from "../../models/LeadPipelineStage";
import { geminiGenerateContent } from "../../providers/gemini/runtime/GeminiRuntime";
import { tryLoadGeminiApiKeyForCompany } from "../../providers/gemini/services/GeminiIntegrationService";
import { getBrainPlatformGeminiKey } from "../AiBrainServices/brainPlatformCredentials";
import AppError from "../../errors/AppError";

export type ArchitectChannelKey =
  | "whatsapp"
  | "instagram_direct"
  | "instagram_comments"
  | "facebook_messenger"
  | "facebook_comments";

export interface ConnectionAuditItem {
  channelKey: ArchitectChannelKey;
  label: string;
  connected: boolean;
  connectionName?: string;
  managePath: string;
  details: string;
}

export interface ArchitectQuestion {
  id: string;
  question: string;
  placeholder: string;
  category: "channel" | "keyword" | "funnel" | "script";
}

export async function resolveArchitectGeminiKey(companyId: number): Promise<string> {
  const companyKey = await tryLoadGeminiApiKeyForCompany(companyId);
  if (companyKey) return companyKey;
  const platformKey = getBrainPlatformGeminiKey();
  if (platformKey) return platformKey;
  throw new AppError(
    "Nenhuma chave Google Gemini configurada. Cadastre em Conexões > Gemini ou no ambiente.",
    422
  );
}

function parseJsonSafe<T>(raw: string, fallback: T): T {
  const text = String(raw || "").trim();
  if (!text) return fallback;
  const cleaned = text
    .replace(/^```json\s*/i, "")
    .replace(/^```\s*/i, "")
    .replace(/```$/i, "")
    .trim();
  try {
    return JSON.parse(cleaned) as T;
  } catch {
    const firstBrace = cleaned.indexOf("{");
    const lastBrace = cleaned.lastIndexOf("}");
    if (firstBrace >= 0 && lastBrace > firstBrace) {
      try {
        return JSON.parse(cleaned.slice(firstBrace, lastBrace + 1)) as T;
      } catch {
        return fallback;
      }
    }
    return fallback;
  }
}

export async function analyzeAiArchitectInput(params: {
  companyId: number;
  scriptText?: string;
  audioBase64?: string;
  audioMimeType?: string;
  channels?: ArchitectChannelKey[];
}) {
  const { companyId } = params;
  const selectedChannels: ArchitectChannelKey[] = Array.isArray(params.channels) && params.channels.length
    ? params.channels
    : ["whatsapp"];

  const [whatsapps, queues, stages, tags] = await Promise.all([
    Whatsapp.findAll({
      where: { companyId },
      attributes: ["id", "name", "channel", "status"]
    }),
    Queue.findAll({
      where: { companyId },
      attributes: ["id", "name"],
      limit: 20
    }),
    LeadPipelineStage.findAll({
      where: { companyId },
      attributes: ["id", "label", "order"],
      order: [["order", "ASC"]],
      limit: 20
    }).catch(() => []),
    Tag.findAll({
      where: { companyId },
      attributes: ["id", "name"],
      limit: 30
    }).catch(() => [])
  ]);

  const waConn = whatsapps.find(
    (w) =>
      (w.channel === "whatsapp" || w.channel === "whatsapp_oficial" || !w.channel) &&
      w.status === "CONNECTED"
  );
  const igConn = whatsapps.find(
    (w) => w.channel === "instagram" && w.status === "CONNECTED"
  );
  const fbConn = whatsapps.find(
    (w) => w.channel === "facebook" && w.status === "CONNECTED"
  );

  const channelAuditMap: Record<ArchitectChannelKey, ConnectionAuditItem> = {
    whatsapp: {
      channelKey: "whatsapp",
      label: "WhatsApp",
      connected: Boolean(waConn),
      connectionName: waConn?.name,
      managePath: "/connections/whatsapp/manage",
      details: waConn
        ? `Conectado (${waConn.name})`
        : "Nenhuma instância WhatsApp conectada"
    },
    instagram_direct: {
      channelKey: "instagram_direct",
      label: "Instagram Direct",
      connected: Boolean(igConn),
      connectionName: igConn?.name,
      managePath: "/connections/instagram/manage",
      details: igConn
        ? `Conectado (${igConn.name})`
        : "Nenhuma conta Instagram conectada"
    },
    instagram_comments: {
      channelKey: "instagram_comments",
      label: "Comentários do Instagram",
      connected: Boolean(igConn),
      connectionName: igConn?.name,
      managePath: "/connections/instagram/manage",
      details: igConn
        ? `Conectado (${igConn.name})`
        : "Conecte uma conta Instagram para responder comentários + DM"
    },
    facebook_messenger: {
      channelKey: "facebook_messenger",
      label: "Facebook Messenger",
      connected: Boolean(fbConn),
      connectionName: fbConn?.name,
      managePath: "/connections/facebook/manage",
      details: fbConn
        ? `Conectado (${fbConn.name})`
        : "Nenhuma Página Facebook conectada"
    },
    facebook_comments: {
      channelKey: "facebook_comments",
      label: "Comentários do Facebook",
      connected: Boolean(fbConn),
      connectionName: fbConn?.name,
      managePath: "/connections/facebook/manage",
      details: fbConn
        ? `Conectado (${fbConn.name})`
        : "Conecte uma Página Facebook para responder comentários + Messenger"
    }
  };

  const connectionAudit = selectedChannels.map((ch) => channelAuditMap[ch]).filter(Boolean);

  const apiKey = await resolveArchitectGeminiKey(companyId);

  const infraSummary = {
    connectedChannels: connectionAudit.filter((c) => c.connected).map((c) => c.label),
    missingChannels: connectionAudit.filter((c) => !c.connected).map((c) => c.label),
    queues: queues.map((q) => ({ id: q.id, name: q.name })),
    pipelineStages: stages.map((s) => ({ id: s.id, label: s.label })),
    tags: tags.map((t) => ({ id: t.id, name: t.name }))
  };

  const promptText = `Você é um Arquiteto Sênior de Agentes de IA e Automações de CRM.
Analise o roteiro abaixo (e/ou o áudio anexado) junto com os canais selecionados e a infraestrutura real da empresa.

CANAIS SELECIONADOS: ${selectedChannels.join(", ")}
INFRAESTRUTURA ATUAL DO CRM:
${JSON.stringify(infraSummary, null, 2)}

ROTEIRO INFORMADO PELO USUÁRIO:
${String(params.scriptText || "").trim() || "(Usuário enviou áudio de voz — transcreva e analise o áudio anexado)"}

TAREFA:
1. Se houver áudio anexado, transcreva-o fielmente em português para o campo "transcribedText". Se não houver áudio, repita o roteiro limpo em "transcribedText".
2. Identifique lacunas críticas no roteiro para os canais escolhidos (ex: palavra-chave gatilho nos comentários, resposta pública vs. privada no Direct/Messenger, etapa do funil/Kanban de destino, mensagem de abertura no WhatsApp, critério de transbordo para humano).
3. Gere entre 2 e 5 perguntas objetivas e práticas para o usuário complementar antes de gerar o Agente e o Fluxo.

RESPONDA EXCLUSIVAMENTE EM JSON VÁLIDO NO FORMATO:
{
  "transcribedText": "texto transcrito ou consolidado",
  "detectedIntent": "resumo em 1 frase do objetivo do agente/fluxo",
  "questions": [
    {
      "id": "q1",
      "question": "Pergunta objetiva?",
      "placeholder": "Ex: Quero, Preço ou qualquer comentário",
      "category": "keyword"
    }
  ]
}`;

  const parts: Part[] = [];
  if (params.audioBase64 && params.audioMimeType) {
    const base64Clean = String(params.audioBase64).replace(/^data:[^;]+;base64,/, "");
    parts.push({
      inlineData: {
        mimeType: params.audioMimeType,
        data: base64Clean
      }
    });
  }
  parts.push({ text: promptText });

  const out = await geminiGenerateContent({
    apiKey,
    model: "gemini-flash-latest",
    messages: [{ role: "user", content: promptText }],
    parts,
    temperature: 0.3,
    maxOutputTokens: 2048
  });

  const parsed = parseJsonSafe<{
    transcribedText?: string;
    detectedIntent?: string;
    questions?: ArchitectQuestion[];
  }>(out.text, {});

  const fallbackQuestions: ArchitectQuestion[] = [
    {
      id: "q_funnel",
      question: "Para qual etapa do funil/fila o lead qualificado deve ser direcionado?",
      placeholder: infraSummary.pipelineStages[0]?.label || "Em Qualificação",
      category: "funnel"
    },
    {
      id: "q_handoff",
      question: "Qual é o critério exato para transferir o atendimento para um humano?",
      placeholder: "Ex: Quando pedir proposta ou informar interesse em agendar",
      category: "script"
    }
  ];

  const questions =
    Array.isArray(parsed.questions) && parsed.questions.length > 0
      ? parsed.questions.slice(0, 5)
      : fallbackQuestions;

  return {
    ok: true,
    transcribedText: parsed.transcribedText || String(params.scriptText || "").trim(),
    detectedIntent: parsed.detectedIntent || "Agente omnichannel de qualificação e atendimento",
    connectionAudit,
    questions,
    infraSummary
  };
}
