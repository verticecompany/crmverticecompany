import React, { memo } from "react";
import {
  AccountTree,
  AltRoute,
  AutoAwesome,
  ContactPage,
  FormatListBulleted,
  HelpOutline,
  LocalOffer,
  SmartButton,
  SmartToy,
  StopCircle,
  SwapHoriz
} from "@mui/icons-material";
import FlowNodeCard from "./FlowNodeCard";

const truncate = (txt, max = 90) => {
  const s = String(txt || "").trim();
  if (!s) return "";
  return s.length > max ? `${s.slice(0, max)}…` : s;
};

export const ButtonMessageNode = memo(({ data = {}, isConnectable, id }) => {
  const buttons = Array.isArray(data.buttons) ? data.buttons : [];
  const handles = buttons.map((b, idx) => ({
    id: `btn-${idx}`,
    label: b.label || b.title || `Botão ${idx + 1}`
  }));

  return (
    <FlowNodeCard
      id={id}
      title="Botões WhatsApp"
      icon={<SmartButton sx={{ fontSize: 16 }} />}
      accentColor="#7C3AED"
      isConnectable={isConnectable}
      handles={handles.length ? handles : [{ id: "a", label: null }]}
    >
      {truncate(data.content) || "Duplo clique para editar os botões"}
    </FlowNodeCard>
  );
});

export const ListMessageNode = memo(({ data = {}, isConnectable, id }) => {
  const options = Array.isArray(data.options) ? data.options : [];
  const handles = options.map((o, idx) => ({
    id: `item-${idx}`,
    label: o.title || o.label || `Opção ${idx + 1}`
  }));

  return (
    <FlowNodeCard
      id={id}
      title="Lista Interativa"
      icon={<FormatListBulleted sx={{ fontSize: 16 }} />}
      accentColor="#7C3AED"
      isConnectable={isConnectable}
      handles={handles.length ? handles : [{ id: "a", label: null }]}
      width={235}
    >
      <div style={{ fontWeight: 600, marginBottom: 2 }}>
        {truncate(data.header, 60) || "Lista de opções"}
      </div>
      {truncate(data.content, 70)}
    </FlowNodeCard>
  );
});

export const CrmNode = memo(({ data = {}, isConnectable, id }) => {
  const action = data.crm_action || data.crmAction || "create_opportunity";
  const labelMap = {
    create_opportunity: "Criar oportunidade",
    move_stage: "Mover etapa",
    update_opportunity: "Atualizar card"
  };

  return (
    <FlowNodeCard
      id={id}
      title="Ação no CRM"
      icon={<AccountTree sx={{ fontSize: 16 }} />}
      accentColor="#0284C7"
      isConnectable={isConnectable}
    >
      <div style={{ fontWeight: 600 }}>{labelMap[action] || action}</div>
      {(data.pipeline_name || data.stage_name || data.title) && (
        <div style={{ color: "#64748B", marginTop: 2 }}>
          {truncate(
            [data.pipeline_name, data.stage_name, data.title]
              .filter(Boolean)
              .join(" • "),
            80
          )}
        </div>
      )}
    </FlowNodeCard>
  );
});

export const UpdateContactNode = memo(({ data = {}, isConnectable, id }) => {
  const mappings = data.mappings;
  const count = Array.isArray(mappings)
    ? mappings.length
    : mappings && typeof mappings === "object"
      ? Object.keys(mappings).length
      : 0;

  return (
    <FlowNodeCard
      id={id}
      title="Atualizar Contato"
      icon={<ContactPage sx={{ fontSize: 16 }} />}
      accentColor="#0D9488"
      isConnectable={isConnectable}
    >
      {count > 0
        ? `${count} campo(s) mapeado(s)`
        : "Duplo clique para mapear campos"}
    </FlowNodeCard>
  );
});

export const AiClassifyNode = memo(({ data = {}, isConnectable, id }) => {
  const intents = Array.isArray(data.intents) ? data.intents : [];
  const handles = [
    ...intents.map((i, idx) => ({
      id: `intent-${i.id || idx}`,
      label: i.label || i.name || `Intenção ${idx + 1}`
    })),
    { id: "fallback", label: "Fallback", color: "#94A3B8" }
  ];

  return (
    <FlowNodeCard
      id={id}
      title="Classificar com IA"
      icon={<AutoAwesome sx={{ fontSize: 16 }} />}
      accentColor="#2563EB"
      isConnectable={isConnectable}
      handles={handles}
    >
      {data.save_to_variable
        ? `Salvar em: {{${data.save_to_variable}}}`
        : "Duplo clique para configurar intenções"}
    </FlowNodeCard>
  );
});

export const AiAgentHandoffNode = memo(({ data = {}, isConnectable, id }) => (
  <FlowNodeCard
    id={id}
    title="Handoff Agente IA"
    icon={<SmartToy sx={{ fontSize: 16 }} />}
    accentColor="#2563EB"
    isConnectable={isConnectable}
    handles={[]}
  >
    <div style={{ fontWeight: 600 }}>
      {data.agent_name || data.agentName || "Selecionar agente IA"}
    </div>
    <div style={{ color: "#64748B", marginTop: 2 }}>
      {data.include_conversation_history !== false
        ? "Mantém histórico da conversa"
        : "Sem histórico prévio"}
    </div>
  </FlowNodeCard>
));

export const SimpleConditionNode = memo(({ data = {}, isConnectable, id }) => (
  <FlowNodeCard
    id={id}
    title="Condição"
    icon={<AltRoute sx={{ fontSize: 16 }} />}
    accentColor="#D97706"
    isConnectable={isConnectable}
    handles={[
      { id: "true", label: "Verdadeiro", color: "#16A34A" },
      { id: "false", label: "Falso", color: "#DC2626" }
    ]}
  >
    {data.variable
      ? `${data.variable} ${data.operator || "=="} ${data.value || ""}`
      : "Duplo clique para definir condição"}
  </FlowNodeCard>
));

export const QuestionNode = memo(({ data = {}, isConnectable, id }) => (
  <FlowNodeCard
    id={id}
    title="Pergunta"
    icon={<HelpOutline sx={{ fontSize: 16 }} />}
    accentColor="#0284C7"
    isConnectable={isConnectable}
  >
    <div>{truncate(data.question, 75) || "Pergunta aberta"}</div>
    {data.variable && (
      <div style={{ color: "#0369A1", marginTop: 2 }}>
        Salvar em: {`{{${data.variable}}}`}
      </div>
    )}
  </FlowNodeCard>
));

export const TransferDepartmentNode = memo(({ data = {}, isConnectable, id }) => (
  <FlowNodeCard
    id={id}
    title="Transferir Fila"
    icon={<SwapHoriz sx={{ fontSize: 16 }} />}
    accentColor="#0891B2"
    isConnectable={isConnectable}
  >
    {data.departmentName || data.queue?.name || "Selecionar fila"}
  </FlowNodeCard>
));

export const TagActionNode = memo(({ data = {}, isConnectable, id }) => (
  <FlowNodeCard
    id={id}
    title="Ação de Tag"
    icon={<LocalOffer sx={{ fontSize: 16 }} />}
    accentColor="#059669"
    isConnectable={isConnectable}
  >
    {data.tagName || data.tag?.name || "Tag"}
  </FlowNodeCard>
));

export const EndNode = memo(({ isConnectable, id }) => (
  <FlowNodeCard
    id={id}
    title="Fim do Fluxo"
    icon={<StopCircle sx={{ fontSize: 16 }} />}
    accentColor="#64748B"
    isConnectable={isConnectable}
    handles={[]}
    width={170}
  />
));
