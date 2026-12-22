import removeAccents from "remove-accents";
import { FlowBuilderModel } from "../../models/FlowBuilder";
import Tag from "../../models/Tag";
import Queue from "../../models/Queue";
import Prompt from "../../models/Prompt";
import LeadPipeline from "../../models/LeadPipeline";
import LeadPipelineStage from "../../models/LeadPipelineStage";
import AppError from "../../errors/AppError";

interface ImportFlowInput {
  companyId: number;
  userId: number;
  name?: string;
  flowJson: any;
}

const norm = (val: any): string =>
  removeAccents(String(val || "").trim().toLowerCase());

/**
 * Importa e normaliza um JSON de fluxo (formato Vértice ou externo nó/aresta)
 * para o schema nativo do FlowBuilderModel, mapeando Tags, Filas, Funis e Prompts
 * existentes da empresa por nome quando possível.
 */
const ImportExternalFlowService = async ({
  companyId,
  userId,
  name,
  flowJson
}: ImportFlowInput): Promise<{
  flow: FlowBuilderModel;
  summary: {
    nodesCount: number;
    connectionsCount: number;
    mappedQueues: string[];
    mappedTags: string[];
    mappedPipelines: string[];
    mappedAgents: string[];
    warnings: string[];
  };
}> => {
  let parsed = flowJson;
  if (typeof parsed === "string") {
    try {
      parsed = JSON.parse(parsed);
    } catch {
      throw new AppError("JSON do fluxo inválido.", 400);
    }
  }

  if (!parsed || typeof parsed !== "object") {
    throw new AppError("Estrutura do fluxo inválida.", 400);
  }

  const rawNodes: any[] = Array.isArray(parsed?.flow?.nodes)
    ? parsed.flow.nodes
    : Array.isArray(parsed?.nodes)
      ? parsed.nodes
      : [];

  const rawEdges: any[] = Array.isArray(parsed?.flow?.edges)
    ? parsed.flow.edges
    : Array.isArray(parsed?.edges)
      ? parsed.edges
      : Array.isArray(parsed?.connections)
        ? parsed.connections
        : Array.isArray(parsed?.flow?.connections)
          ? parsed.flow.connections
          : [];

  if (rawNodes.length === 0) {
    throw new AppError("O arquivo importado não contém nós de fluxo.", 400);
  }

  const [companyTags, companyQueues, companyPrompts, companyPipelines] =
    await Promise.all([
      Tag.findAll({ where: { companyId } }),
      Queue.findAll({ where: { companyId } }),
      Prompt.findAll({ where: { companyId } }),
      LeadPipeline.findAll({
        where: { companyId },
        include: [{ model: LeadPipelineStage, as: "stages" }]
      })
    ]);

  const mappedQueues = new Set<string>();
  const mappedTags = new Set<string>();
  const mappedPipelines = new Set<string>();
  const mappedAgents = new Set<string>();
  const warnings: string[] = [];

  // Padroniza o ID do nó inicial para "1" (compatível com executores Vértice)
  const startNode = rawNodes.find((n) => n.type === "start");
  const startOriginalId = startNode ? String(startNode.id) : null;
  const remapId = (id: any): string => {
    const str = String(id || "");
    if (startOriginalId && str === startOriginalId) return "1";
    return str;
  };

  const normalizedNodes = rawNodes.map((node) => {
    const id = remapId(node.id);
    const position = node.position || { x: 100, y: 100 };
    const rawData = { ...(node.data || {}) };

    if (node.type === "start") {
      return {
        id: "1",
        type: "start",
        position,
        data: { label: rawData.label || "Início do fluxo" }
      };
    }

    if (node.type === "variable_setter" || node.type === "variable") {
      return {
        id,
        type: "variable",
        position,
        data: {
          ...rawData,
          variableName: rawData.variableName || "",
          variableValue: rawData.variableValue ?? rawData.value ?? ""
        }
      };
    }

    if (node.type === "message") {
      return {
        id,
        type: "message",
        position,
        data: {
          ...rawData,
          label: rawData.label && rawData.label !== "Mensagem"
            ? rawData.label
            : rawData.content || rawData.label || "",
          content: rawData.content || rawData.label || ""
        }
      };
    }

    if (node.type === "action" && rawData.action_type === "add_tag") {
      const tagName = String(rawData.tagName || "").trim();
      const matchedTag = companyTags.find((t) => norm(t.name) === norm(tagName));
      if (matchedTag) {
        mappedTags.add(matchedTag.name);
        return {
          id,
          type: "tag",
          position,
          data: {
            ...rawData,
            tag: { id: matchedTag.id, name: matchedTag.name, color: matchedTag.color }
          }
        };
      }
      if (tagName) {
        warnings.push(`Tag "${tagName}" não existe ainda — será criada em tempo de execução ou mapeada manualmente.`);
      }
      return { id, type: "action", position, data: rawData };
    }

    if (node.type === "transfer_department" || node.type === "ticket") {
      const deptName = String(
        rawData.departmentName || rawData.queue?.name || ""
      ).trim();
      const matchedQueue =
        (rawData.queue?.id
          ? companyQueues.find((q) => q.id === Number(rawData.queue.id))
          : null) ||
        companyQueues.find((q) => norm(q.name) === norm(deptName));

      if (matchedQueue) {
        mappedQueues.add(matchedQueue.name);
        return {
          id,
          type: "ticket",
          position,
          data: {
            ...rawData,
            queue: {
              id: matchedQueue.id,
              name: matchedQueue.name,
              color: matchedQueue.color
            },
            add_to_queue: rawData.add_to_queue !== false,
            transfer_message: rawData.transfer_message || ""
          }
        };
      }
      if (deptName) {
        warnings.push(`Fila/Departamento "${deptName}" não encontrado no CRM Vértice — selecione no nó.`);
      }
      return {
        id,
        type: "transfer_department",
        position,
        data: rawData
      };
    }

    if (node.type === "ai_agent_handoff") {
      const agentName = String(rawData.agent_name || rawData.agentName || "").trim();
      const matchedPrompt =
        (rawData.promptId
          ? companyPrompts.find((p) => p.id === Number(rawData.promptId))
          : null) ||
        companyPrompts.find((p) => norm(p.name) === norm(agentName));
      if (matchedPrompt) {
        mappedAgents.add(matchedPrompt.name);
        rawData.promptId = matchedPrompt.id;
        rawData.agent_name = matchedPrompt.name;
      } else if (agentName) {
        warnings.push(`Agente IA "${agentName}" não encontrado — vincule um agente existente em /prompts.`);
      }
      return { id, type: "ai_agent_handoff", position, data: rawData };
    }

    if (node.type === "crm") {
      const pipeName = String(rawData.pipeline_name || rawData.pipelineName || "").trim();
      const matchedPipe =
        (rawData.pipeline_id && !Number.isNaN(Number(rawData.pipeline_id))
          ? companyPipelines.find((p) => p.id === Number(rawData.pipeline_id))
          : null) ||
        companyPipelines.find((p) => norm(p.name) === norm(pipeName)) ||
        companyPipelines[0];

      if (matchedPipe) {
        mappedPipelines.add(matchedPipe.name);
        rawData.pipeline_id = matchedPipe.id;
        rawData.pipeline_name = matchedPipe.name;

        const stageName = String(rawData.stage_name || rawData.stageName || "").trim();
        const stages = matchedPipe.stages || [];
        const matchedStage =
          stages.find((s) => norm(s.label) === norm(stageName) || norm(s.key) === norm(stageName)) ||
          stages[0];
        if (matchedStage) {
          rawData.stage_id = matchedStage.id;
          rawData.stage_name = matchedStage.label;
        }
      }
      return { id, type: "crm", position, data: rawData };
    }

    return {
      id,
      type: node.type,
      position,
      data: rawData
    };
  });

  const normalizedConnections = rawEdges.map((edge, idx) => {
    const sourceHandle =
      edge.sourceHandle === "source-bottom" ? "a" : edge.sourceHandle || "a";
    const targetHandle =
      edge.targetHandle === "target-top" || edge.targetHandle === "target-left"
        ? undefined
        : edge.targetHandle;

    return {
      id: edge.id || `reactflow__edge-${remapId(edge.source)}-${remapId(edge.target)}-${idx}`,
      source: remapId(edge.source),
      target: remapId(edge.target),
      sourceHandle,
      ...(targetHandle ? { targetHandle } : {}),
      type: "buttonedge"
    };
  });

  let finalName = String(name || parsed?.name || "Fluxo Importado").trim();
  const existingSameName = await FlowBuilderModel.findOne({
    where: { company_id: companyId, name: finalName }
  });
  if (existingSameName) {
    finalName = `${finalName} (${new Date().toISOString().slice(11, 16)})`;
  }

  const created = await FlowBuilderModel.create({
    user_id: userId,
    company_id: companyId,
    name: finalName,
    active: true,
    flow: {
      nodes: normalizedNodes,
      connections: normalizedConnections
    }
  });

  return {
    flow: created,
    summary: {
      nodesCount: normalizedNodes.length,
      connectionsCount: normalizedConnections.length,
      mappedQueues: Array.from(mappedQueues),
      mappedTags: Array.from(mappedTags),
      mappedPipelines: Array.from(mappedPipelines),
      mappedAgents: Array.from(mappedAgents),
      warnings
    }
  };
};

export default ImportExternalFlowService;
