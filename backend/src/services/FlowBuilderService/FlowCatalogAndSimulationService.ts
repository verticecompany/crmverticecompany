import { Op } from "sequelize";
import { FlowBuilderModel } from "../../models/FlowBuilder";
import AppError from "../../errors/AppError";
import { resolveFlowTemplate } from "../WebhookService/flowVariableResolver";

export interface SystemFlowVariable {
  key: string;
  label: string;
  category: string;
  example: string;
}

export const SYSTEM_FLOW_VARIABLES: SystemFlowVariable[] = [
  { key: "contact.name", label: "Nome do Contato", category: "Contato", example: "Maria Silva" },
  { key: "contact.first_name", label: "Primeiro Nome", category: "Contato", example: "Maria" },
  { key: "contact.number", label: "Telefone / WhatsApp", category: "Contato", example: "5511999999999" },
  { key: "contact.email", label: "E-mail do Contato", category: "Contato", example: "maria@empresa.com" },
  { key: "ticket.id", label: "ID do Atendimento", category: "Atendimento", example: "1042" },
  { key: "ticket.status", label: "Status do Ticket", category: "Atendimento", example: "pending" },
  { key: "ticket.lastMessage", label: "Última Mensagem", category: "Atendimento", example: "Quero saber os valores" },
  { key: "department.name", label: "Departamento / Fila Atual", category: "Atendimento", example: "Comercial" },
  { key: "queue.name", label: "Nome da Fila", category: "Atendimento", example: "Espera" },
  { key: "agent.name", label: "Agente / Atendente", category: "Atendimento", example: "Consultor IA" },
  { key: "whatsapp.name", label: "Nome da Conexão / Instância", category: "Canal", example: "Comercial Oficial" },
  { key: "whatsapp.channel", label: "Tipo de Canal", category: "Canal", example: "whatsapp_oficial" },
  { key: "coexistence.phone_replied", label: "Respondido pelo Celular", category: "Canal", example: "true" },
  { key: "crm.pipeline_name", label: "Nome do Funil CRM", category: "CRM", example: "Funil Comercial" },
  { key: "crm.stage_name", label: "Etapa Atual do Lead", category: "CRM", example: "Qualificação" },
  { key: "crm.opportunity_value", label: "Valor da Oportunidade", category: "CRM", example: "1500.00" },
  { key: "date.today", label: "Data Atual (DD/MM/AAAA)", category: "Data & Hora", example: "21/12/2026" },
  { key: "date.time", label: "Hora Atual (HH:MM)", category: "Data & Hora", example: "14:30" },
  { key: "date.weekday", label: "Dia da Semana", category: "Data & Hora", example: "Segunda-feira" },
  { key: "last_input", label: "Última Resposta Capturada", category: "Fluxo", example: "Quero orçamento" }
];

export interface RichFlowTemplate {
  id: string;
  name: string;
  category: string;
  description: string;
  settings: Record<string, any>;
  nodes: any[];
  connections: any[];
}

export const RICH_FLOW_TEMPLATES: RichFlowTemplate[] = [
  {
    id: "qualificacao_chatbot",
    name: "Qualificação Comercial (Chatbot + Botões)",
    category: "Qualificação",
    description:
      "Boas-vindas com menu de botões interativos, captura de dados do lead, criação automática no funil CRM e transferência para fila.",
    settings: {
      triggerType: "all_messages",
      typingIndicator: true,
      inactivityTimeoutEnabled: true,
      inactivityTimeoutMinutes: 15,
      inactivityTimeoutMessage: "Ainda está por aí? Se precisar retomar, é só responder por aqui."
    },
    nodes: [
      { id: "start-1", type: "start", position: { x: 80, y: 180 }, data: { label: "Início do Fluxo" } },
      {
        id: "btn-1",
        type: "button_message",
        position: { x: 320, y: 160 },
        data: {
          label: "Menu Inicial",
          text: "Olá {{contact.name}}! Seja bem-vindo(a). Como podemos ajudar hoje?",
          buttons: [
            { id: "opt_vendas", label: "Quero uma proposta", text: "Quero uma proposta" },
            { id: "opt_suporte", label: "Já sou cliente", text: "Já sou cliente" }
          ]
        }
      },
      {
        id: "q-1",
        type: "question",
        position: { x: 600, y: 100 },
        data: {
          label: "Capturar Necessidade",
          question: "Perfeito! Qual serviço ou produto você está buscando neste momento?",
          variableName: "interesse_lead"
        }
      },
      {
        id: "crm-1",
        type: "crm",
        position: { x: 880, y: 100 },
        data: {
          label: "Criar Lead no Funil",
          action: "create_lead",
          stageName: "Qualificação",
          notes: "Interesse capturado via Chatbot: {{interesse_lead}}"
        }
      },
      {
        id: "tr-1",
        type: "transfer_department",
        position: { x: 1140, y: 100 },
        data: {
          label: "Enviar para Comercial",
          departmentName: "Comercial",
          message: "Obrigado pelas informações! Estou direcionando seu atendimento para nossa equipe."
        }
      },
      {
        id: "tr-2",
        type: "transfer_department",
        position: { x: 600, y: 280 },
        data: {
          label: "Enviar para Suporte",
          departmentName: "Suporte",
          message: "Certo! Encaminhando você para o nosso atendimento ao cliente."
        }
      }
    ],
    connections: [
      { id: "e-1", source: "start-1", target: "btn-1" },
      { id: "e-2", source: "btn-1", sourceHandle: "opt_vendas", target: "q-1", label: "Proposta" },
      { id: "e-3", source: "btn-1", sourceHandle: "opt_suporte", target: "tr-2", label: "Cliente" },
      { id: "e-4", source: "q-1", target: "crm-1" },
      { id: "e-5", source: "crm-1", target: "tr-1" }
    ]
  },
  {
    id: "qualificacao_ia_handoff",
    name: "Qualificação com IA + Handoff CRM",
    category: "Inteligência Artificial",
    description:
      "Classifica a intenção do cliente com IA, roteia automaticamente para agente especialista ou humano e registra oportunidade no CRM.",
    settings: {
      triggerType: "all_messages",
      typingIndicator: true,
      inactivityTimeoutEnabled: true,
      inactivityTimeoutMinutes: 20
    },
    nodes: [
      { id: "start-ia", type: "start", position: { x: 80, y: 180 }, data: { label: "Início" } },
      {
        id: "cls-1",
        type: "ai_classify",
        position: { x: 340, y: 180 },
        data: {
          label: "Classificar Intenção",
          variableName: "intencao_ia",
          categories: ["comercial", "agendamento", "suporte"],
          prompt: "Classifique a intenção do contato entre comercial, agendamento ou suporte."
        }
      },
      {
        id: "handoff-1",
        type: "ai_agent_handoff",
        position: { x: 640, y: 120 },
        data: {
          label: "Ativar Agente IA",
          agentName: "Consultor IA",
          ensureOpportunity: true
        }
      },
      {
        id: "end-1",
        type: "end",
        position: { x: 920, y: 120 },
        data: { label: "Fim do Roteamento" }
      }
    ],
    connections: [
      { id: "eia-1", source: "start-ia", target: "cls-1" },
      { id: "eia-2", source: "cls-1", target: "handoff-1" },
      { id: "eia-3", source: "handoff-1", target: "end-1" }
    ]
  },
  {
    id: "triagem_departamentos",
    name: "Triagem Multi-Departamento (Lista Interativa)",
    category: "Atendimento",
    description:
      "Apresenta uma lista organizada de setores no WhatsApp e encaminha diretamente para a fila escolhida.",
    settings: {
      triggerType: "all_messages",
      typingIndicator: true
    },
    nodes: [
      { id: "start-dep", type: "start", position: { x: 80, y: 180 }, data: { label: "Início" } },
      {
        id: "list-1",
        type: "list_message",
        position: { x: 340, y: 180 },
        data: {
          label: "Lista de Setores",
          title: "Atendimento",
          body: "Olá {{contact.name}}! Selecione abaixo com qual setor deseja falar:",
          buttonText: "Ver setores",
          options: [
            { id: "setor_comercial", title: "Comercial", description: "Novos orçamentos e planos" },
            { id: "setor_financeiro", title: "Financeiro", description: "Boletos, notas e cobranças" },
            { id: "setor_espera", title: "Atendimento Geral", description: "Dúvidas gerais" }
          ]
        }
      },
      {
        id: "tr-com",
        type: "transfer_department",
        position: { x: 660, y: 80 },
        data: { label: "Fila Comercial", departmentName: "Comercial" }
      },
      {
        id: "tr-fin",
        type: "transfer_department",
        position: { x: 660, y: 200 },
        data: { label: "Fila Financeiro", departmentName: "Financeiro" }
      },
      {
        id: "tr-ger",
        type: "transfer_department",
        position: { x: 660, y: 320 },
        data: { label: "Fila Espera", departmentName: "Espera" }
      }
    ],
    connections: [
      { id: "edep-1", source: "start-dep", target: "list-1" },
      { id: "edep-2", source: "list-1", sourceHandle: "setor_comercial", target: "tr-com" },
      { id: "edep-3", source: "list-1", sourceHandle: "setor_financeiro", target: "tr-fin" },
      { id: "edep-4", source: "list-1", sourceHandle: "setor_espera", target: "tr-ger" }
    ]
  },
  {
    id: "pos_atendimento_espera",
    name: "Retorno Pós-Atividade → Fila Espera",
    category: "CRM & Follow-up",
    description:
      "Envia mensagem de acompanhamento após atividade no CRM, verifica resposta e mantém o ticket visível na fila Espera.",
    settings: {
      triggerType: "webhook",
      typingIndicator: true
    },
    nodes: [
      { id: "start-pos", type: "start", position: { x: 80, y: 160 }, data: { label: "Início" } },
      {
        id: "msg-pos",
        type: "message",
        position: { x: 340, y: 160 },
        data: {
          label: "Mensagem de Acompanhamento",
          labelText: "Oi {{contact.name}}, finalizamos a etapa anterior por aqui! Se precisar de algo mais, estou à disposição."
        }
      },
      {
        id: "tr-esp",
        type: "transfer_department",
        position: { x: 640, y: 160 },
        data: { label: "Manter na Espera", departmentName: "Espera" }
      }
    ],
    connections: [
      { id: "epos-1", source: "start-pos", target: "msg-pos" },
      { id: "epos-2", source: "msg-pos", target: "tr-esp" }
    ]
  }
];

export const createRichFlowFromTemplate = async ({
  companyId,
  userId,
  templateId,
  customName
}: {
  companyId: number;
  userId: number;
  templateId: string;
  customName?: string;
}): Promise<FlowBuilderModel> => {
  const tpl = RICH_FLOW_TEMPLATES.find((t) => t.id === templateId);
  if (!tpl) {
    throw new AppError("Template de fluxo não encontrado.", 404);
  }

  let finalName = String(customName || tpl.name).trim();
  const existing = await FlowBuilderModel.findOne({
    where: { company_id: companyId, name: finalName }
  });
  if (existing) {
    finalName = `${finalName} (${Date.now().toString().slice(-4)})`;
  }

  const created = await FlowBuilderModel.create({
    company_id: companyId,
    user_id: userId,
    name: finalName,
    active: true,
    flow: {
      nodes: tpl.nodes,
      connections: tpl.connections,
      settings: {
        ...tpl.settings,
        category: tpl.category,
        description: tpl.description,
        templateId: tpl.id
      },
      executionLogs: []
    }
  });

  return created;
};

export const appendFlowExecutionLog = async (
  companyId: number,
  flowId: number,
  entry: {
    ticketId?: number;
    contactName?: string;
    nodeId?: string;
    nodeType?: string;
    nodeLabel?: string;
    status: "ok" | "error" | "waiting" | "handoff";
    detail?: string;
  }
): Promise<void> => {
  try {
    const flow = await FlowBuilderModel.findOne({
      where: { id: flowId, company_id: companyId }
    });
    if (!flow) return;

    const currentFlow: any =
      typeof flow.flow === "string" ? JSON.parse(flow.flow) : flow.flow || {};
    const prevLogs: any[] = Array.isArray(currentFlow.executionLogs)
      ? currentFlow.executionLogs
      : [];

    const nextLogs = [
      {
        id: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
        timestamp: new Date().toISOString(),
        ...entry
      },
      ...prevLogs
    ].slice(0, 60);

    await flow.update({
      flow: {
        ...currentFlow,
        executionLogs: nextLogs
      }
    });
  } catch {
    // non-fatal audit log
  }
};

export const simulateFlowExecution = async ({
  companyId,
  flowId,
  userMessage = "",
  initialVariables = {},
  startNodeId
}: {
  companyId: number;
  flowId: number;
  userMessage?: string;
  initialVariables?: Record<string, any>;
  startNodeId?: string;
}) => {
  const flow = await FlowBuilderModel.findOne({
    where: { id: flowId, company_id: companyId }
  });
  if (!flow) {
    throw new AppError("Fluxo não encontrado.", 404);
  }

  const flowJson: any =
    typeof flow.flow === "string" ? JSON.parse(flow.flow) : flow.flow || {};
  const nodes: any[] = Array.isArray(flowJson.nodes) ? flowJson.nodes : [];
  const connections: any[] = Array.isArray(flowJson.connections)
    ? flowJson.connections
    : [];

  if (nodes.length === 0) {
    return {
      trace: [],
      outputMessages: [],
      variables: initialVariables,
      ended: true
    };
  }

  const variables: Record<string, any> = {
    "contact.name": "Lead Teste",
    "contact.first_name": "Lead",
    "contact.number": "5511999999999",
    "department.name": "Comercial",
    last_input: userMessage,
    ...initialVariables
  };

  let current =
    (startNodeId && nodes.find((n) => n.id === startNodeId)) ||
    nodes.find((n) => n.type === "start") ||
    nodes[0];

  const trace: any[] = [];
  const outputMessages: string[] = [];
  const visited = new Set<string>();
  let steps = 0;

  while (current && steps < 25) {
    steps += 1;
    const cfg = current.data || {};
    const tplCtx = { extra: variables };
    const resolve = (s: any) =>
      s ? resolveFlowTemplate(String(s), tplCtx) : "";

    trace.push({
      step: steps,
      nodeId: current.id,
      type: current.type,
      label: cfg.label || current.type
    });

    if (current.type === "message") {
      const text = resolve(cfg.labelText || cfg.content || cfg.label || "");
      if (text) outputMessages.push(text);
    } else if (
      current.type === "button_message" ||
      current.type === "list_message" ||
      current.type === "menu"
    ) {
      const text = resolve(cfg.text || cfg.body || cfg.message || cfg.label);
      if (text) outputMessages.push(text);
    } else if (current.type === "question") {
      const q = resolve(cfg.question || cfg.label);
      if (userMessage && cfg.variableName && visited.size === 0) {
        variables[cfg.variableName] = userMessage;
      } else {
        if (q) outputMessages.push(q);
        if (!userMessage) {
          return {
            trace,
            outputMessages,
            variables,
            ended: false,
            waitingForInput: current.id
          };
        }
        if (cfg.variableName) variables[cfg.variableName] = userMessage;
      }
    } else if (
      current.type === "set_variable" ||
      current.type === "variable_set"
    ) {
      const varKey = String(cfg.variableName || cfg.key || "").trim();
      if (varKey) {
        variables[varKey] = resolve(cfg.value ?? "");
      }
    } else if (
      current.type === "transfer_department" ||
      current.type === "transfer_human" ||
      current.type === "end"
    ) {
      const msg = resolve(cfg.message || "");
      if (msg) outputMessages.push(msg);
      return { trace, outputMessages, variables, ended: true };
    }

    visited.add(current.id);

    // Choose next edge
    let outEdges = connections.filter((c) => c.source === current.id);
    if (
      (current.type === "variable_condition" ||
        current.type === "condition" ||
        current.type === "conditionCompare") &&
      outEdges.length > 1
    ) {
      const varVal = String(variables[cfg.variableName || cfg.key || ""] ?? "");
      const targetVal = String(cfg.value ?? cfg.expectedValue ?? "");
      const op = String(cfg.operator || cfg.condition || "equals");
      let matched = false;
      if (op === "equals" || op === "==") matched = varVal.toLowerCase() === targetVal.toLowerCase();
      else if (op === "not_equals" || op === "!=") matched = varVal.toLowerCase() !== targetVal.toLowerCase();
      else if (op === "contains") matched = varVal.toLowerCase().includes(targetVal.toLowerCase());
      else if (op === "is_not_empty") matched = varVal.trim().length > 0;
      else if (op === "is_empty") matched = varVal.trim().length === 0;
      else if (op === "gt") matched = Number(varVal) > Number(targetVal);
      else if (op === "lt") matched = Number(varVal) < Number(targetVal);

      const handleWanted = matched ? "true" : "false";
      const branchEdge = outEdges.find(
        (e) =>
          String(e.sourceHandle || "").toLowerCase() === handleWanted ||
          String(e.sourceHandle || "").toLowerCase() === (matched ? "a" : "b")
      );
      if (branchEdge) outEdges = [branchEdge];
    }

    const nextEdge = outEdges[0];
    if (!nextEdge) break;
    const nextNode = nodes.find((n) => n.id === nextEdge.target);
    if (!nextNode || visited.has(nextNode.id)) break;
    current = nextNode;
  }

  return { trace, outputMessages, variables, ended: true };
};
