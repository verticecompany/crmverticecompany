import { geminiGenerateContent } from "../../providers/gemini/runtime/GeminiRuntime";
import { FlowBuilderModel } from "../../models/FlowBuilder";
import Queue from "../../models/Queue";
import Tag from "../../models/Tag";
import LeadPipelineStage from "../../models/LeadPipelineStage";
import CreatePromptService from "../PromptServices/CreatePromptService";
import CreateFlowBuilderService from "../FlowBuilderService/CreateFlowBuilderService";
import FlowUpdateDataService from "../FlowBuilderService/FlowUpdateDataService";
import {
  ArchitectChannelKey,
  resolveArchitectGeminiKey
} from "./AiArchitectAnalyzeService";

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

export async function buildAiArchitectResources(params: {
  companyId: number;
  userId: number;
  name?: string;
  scriptText: string;
  channels: ArchitectChannelKey[];
  answers: Array<{ id?: string; question: string; answer: string }>;
  createAgent?: boolean;
  createFlow?: boolean;
}) {
  const { companyId, userId } = params;
  const channels = Array.isArray(params.channels) && params.channels.length
    ? params.channels
    : (["whatsapp"] as ArchitectChannelKey[]);

  const [queues, stages, tags] = await Promise.all([
    Queue.findAll({ where: { companyId }, attributes: ["id", "name"], limit: 15 }),
    LeadPipelineStage.findAll({
      where: { companyId },
      attributes: ["id", "label"],
      order: [["order", "ASC"]],
      limit: 15
    }).catch(() => []),
    Tag.findAll({ where: { companyId }, attributes: ["id", "name"], limit: 20 }).catch(() => [])
  ]);

  const apiKey = await resolveArchitectGeminiKey(companyId);

  const qaText = (params.answers || [])
    .filter((a) => String(a.answer || "").trim())
    .map((a) => `- ${a.question}: ${a.answer}`)
    .join("\n");

  const buildPrompt = `Você é um Arquiteto Sênior de Agentes de IA e Fluxos Omnichannel.
Com base no roteiro, nos canais e nas respostas de complementação abaixo, gere a especificação completa do Agente e dos passos do Fluxo.

NOME SUGERIDO: ${params.name || "Agente Omnichannel IA"}
CANAIS SELECIONADOS: ${channels.join(", ")}
FILAS DISPONÍVEIS: ${JSON.stringify(queues.map((q) => ({ id: q.id, name: q.name })))}
ETAPAS DO FUNIL: ${JSON.stringify(stages.map((s) => ({ id: s.id, label: s.label })))}
TAGS DISPONÍVEIS: ${JSON.stringify(tags.map((t) => ({ id: t.id, name: t.name })))}

ROTEIRO DO USUÁRIO:
${params.scriptText}

COMPLEMENTAÇÕES DO USUÁRIO:
${qaText || "(Sem complementações adicionais)"}

RETORNE EXCLUSIVAMENTE JSON VÁLIDO NO FORMATO:
{
  "agentName": "Nome claro do agente",
  "flowName": "Nome claro do fluxo",
  "agentPrompt": "Prompt estruturado completo contendo seções [REGRAS WHATSAPP], [REGRAS INSTAGRAM DIRECT], [REGRAS COMENTÁRIOS IG/FB], [REGRAS MESSENGER] (conforme canais escolhidos), critérios de qualificação e regras de funil.",
  "commentTriggerKeyword": "palavra-chave ou vazio se qualquer comentário",
  "publicCommentReply": "Texto curto de resposta pública no comentário (se houver canal de comentários)",
  "welcomeMessage": "Primeira mensagem de saudação do fluxo",
  "captureQuestion": "Pergunta de Input para capturar nome ou necessidade do lead",
  "captureVariable": "necessidade_lead",
  "originTag": "Nome da tag de origem (ex: Instagram Comentário, WhatsApp IA)",
  "targetQueueId": ${queues[0]?.id || "null"}
}`;

  const out = await geminiGenerateContent({
    apiKey,
    model: "gemini-flash-latest",
    messages: [{ role: "user", content: buildPrompt }],
    temperature: 0.3,
    maxOutputTokens: 3072
  });

  const spec = parseJsonSafe<any>(out.text, {});
  const agentName = String(spec.agentName || params.name || "Agente Omnichannel IA").trim();
  const flowName = String(spec.flowName || `${agentName} - Fluxo`).trim();
  const agentPrompt = String(
    spec.agentPrompt ||
      `[COMPORTAMENTO OMNICHANNEL]\n${params.scriptText}\n\n[COMPLEMENTAÇÕES]\n${qaText}`
  ).trim();

  let createdPrompt: any = null;
  if (params.createAgent !== false) {
    const defaultQueueId =
      typeof spec.targetQueueId === "number"
        ? spec.targetQueueId
        : queues[0]?.id || null;

    createdPrompt = await CreatePromptService({
      name: agentName,
      apiKey: "",
      prompt: agentPrompt,
      model: "gemini-flash-latest",
      queueId: defaultQueueId,
      maxMessages: 10,
      companyId,
      temperature: 0.5,
      maxTokens: 1024,
      generalRules: agentPrompt
    });
  }

  let createdFlow: any = null;
  if (params.createFlow !== false) {
    let flowRow = await CreateFlowBuilderService({
      userId,
      name: flowName,
      companyId
    });
    if (typeof flowRow === "string") {
      flowRow = await CreateFlowBuilderService({
        userId,
        name: `${flowName} (${Date.now().toString().slice(-4)})`,
        companyId
      });
    }
    if (typeof flowRow !== "string") {
      const nodes = [
        {
          id: "start-1",
          type: "start",
          position: { x: 80, y: 180 },
          data: { label: "Início do fluxo" }
        },
        {
          id: "tag-1",
          type: "tag",
          position: { x: 320, y: 180 },
          data: {
            tag: spec.originTag || (channels.includes("instagram_comments") ? "Instagram Comentário" : "Atendimento IA")
          }
        },
        {
          id: "msg-1",
          type: "message",
          position: { x: 560, y: 180 },
          data: {
            label: spec.welcomeMessage || "Olá! Seja bem-vindo(a). Como posso ajudar hoje?"
          }
        },
        {
          id: "input-1",
          type: "input",
          position: { x: 820, y: 180 },
          data: {
            question: spec.captureQuestion || "Qual é o seu nome e como podemos ajudar?",
            variableName: spec.captureVariable || "necessidade_lead"
          }
        },
        {
          id: "ai-1",
          type: "gemini",
          position: { x: 1100, y: 180 },
          data: {
            typebotIntegration: {
              name: agentName,
              model: "gemini-flash-latest",
              prompt: agentPrompt
            }
          }
        }
      ];

      const connections = [
        { id: "e-start-tag", source: "start-1", target: "tag-1", type: "buttonedge" },
        { id: "e-tag-msg", source: "tag-1", target: "msg-1", type: "buttonedge" },
        { id: "e-msg-input", source: "msg-1", target: "input-1", type: "buttonedge" },
        { id: "e-input-ai", source: "input-1", target: "ai-1", type: "buttonedge" }
      ];

      await FlowUpdateDataService({
        companyId,
        bodyData: {
          idFlow: flowRow.id,
          nodes: nodes as any,
          connections
        }
      });

      createdFlow = {
        id: flowRow.id,
        name: flowRow.name,
        commentTriggerKeyword: spec.commentTriggerKeyword || "",
        publicCommentReply: spec.publicCommentReply || "",
        nodesCount: nodes.length
      };
    }
  }

  return {
    ok: true,
    prompt: createdPrompt
      ? { id: createdPrompt.id, name: createdPrompt.name, model: createdPrompt.model }
      : null,
    flow: createdFlow,
    spec
  };
}

export async function refineAiArchitectFlow(params: {
  companyId: number;
  flowId?: number;
  nodes?: any[];
  edges?: any[];
  instruction: string;
}) {
  const apiKey = await resolveArchitectGeminiKey(params.companyId);

  let currentNodes = Array.isArray(params.nodes) ? params.nodes : [];
  let currentEdges = Array.isArray(params.edges) ? params.edges : [];

  if (params.flowId && currentNodes.length === 0) {
    const flow = await FlowBuilderModel.findOne({
      where: { id: params.flowId, company_id: params.companyId }
    });
    const flowJson: any = flow?.flow || {};
    currentNodes = Array.isArray(flowJson.nodes) ? flowJson.nodes : [];
    currentEdges = Array.isArray(flowJson.connections) ? flowJson.connections : [];
  }

  const refinePrompt = `Você é um Arquiteto de Fluxos no VBSolution FlowBuilder.
O usuário deseja refinar o fluxo atual com a seguinte instrução:
"${params.instruction}"

FLUXO ATUAL (nodes + edges):
${JSON.stringify({ nodes: currentNodes, edges: currentEdges })}

Regras:
- Preserve os nós e conexões existentes que não precisarem mudar.
- Só use tipos válidos: start, message, input, menu, interval, tag, ticket, gemini, openai, variable.
- Para nós gemini/openai, mantenha os campos dentro de data.typebotIntegration ({ name, model, prompt }).

Retorne EXCLUSIVAMENTE JSON válido:
{
  "summary": "Resumo curto do que foi ajustado",
  "nodes": [...],
  "edges": [...]
}`;

  const out = await geminiGenerateContent({
    apiKey,
    model: "gemini-flash-latest",
    messages: [{ role: "user", content: refinePrompt }],
    temperature: 0.25,
    maxOutputTokens: 4096
  });

  const parsed = parseJsonSafe<{
    summary?: string;
    nodes?: any[];
    edges?: any[];
  }>(out.text, {});

  const nextNodes = Array.isArray(parsed.nodes) && parsed.nodes.length ? parsed.nodes : currentNodes;
  const nextEdges = Array.isArray(parsed.edges) ? parsed.edges : currentEdges;

  if (params.flowId) {
    await FlowUpdateDataService({
      companyId: params.companyId,
      bodyData: {
        idFlow: params.flowId,
        nodes: nextNodes as any,
        connections: nextEdges
      }
    });
  }

  return {
    ok: true,
    summary: parsed.summary || "Fluxo refinado com IA.",
    nodes: nextNodes,
    edges: nextEdges
  };
}
