import React from "react";
import { Box, Typography, Chip } from "@material-ui/core";
import { Clock, User } from "lucide-react";
import { formatDate, ExpandableText } from "./stationUtils";

const ESTADO_COLOR = {
  feito: "#10B981",
  concluido: "#10B981",
  concluído: "#10B981",
  aprovado: "#10B981",
  pendente: "#F59E0B",
  aguardando: "#F59E0B",
  rejeitado: "#EF4444",
  cancelado: "#EF4444",
};

function estadoColor(estado) {
  const key = String(estado || "").toLowerCase();
  return ESTADO_COLOR[key] || "#6B7280";
}

/** catálogo: serviço/plano oferecido pela agência */
export function CatalogoCard({ data }) {
  return (
    <Box>
      <Typography variant="caption" color="textSecondary" style={{ textTransform: "uppercase" }}>
        {data.grupo}
      </Typography>
      <Typography variant="subtitle2" gutterBottom>
        {data.nome}
      </Typography>
      <Box display="flex" flexWrap="wrap" style={{ gap: 4 }}>
        {(data.planos || []).map((p) => (
          <Chip key={p} label={p} size="small" />
        ))}
      </Box>
    </Box>
  );
}

/** roteamento: etapa do fluxo interno de trabalho da equipe */
export function RoteamentoCard({ data }) {
  return (
    <Box>
      <Typography variant="subtitle2" gutterBottom>
        {data.pedido}
      </Typography>
      {data.responsavel && (
        <Chip size="small" label={data.responsavel} style={{ marginBottom: 6 }} />
      )}
      {data.apoio?.length > 0 && (
        <Box display="flex" flexWrap="wrap" style={{ gap: 4, marginBottom: 6 }}>
          {data.apoio.map((a) => (
            <Chip key={a} label={a} size="small" variant="outlined" />
          ))}
        </Box>
      )}
      {data.entrega && (
        <Typography variant="body2" color="textSecondary">
          Entrega: {data.entrega}
        </Typography>
      )}
      {data.aprova && (
        <Typography variant="body2" color="textSecondary">
          Aprovação: {data.aprova}
        </Typography>
      )}
    </Box>
  );
}

/** tarefas: tarefa de um agente, ligada a um pedido/cliente */
export function TarefaCard({ data }) {
  return (
    <Box>
      <Box display="flex" justifyContent="space-between" alignItems="flex-start">
        <Typography variant="subtitle2" gutterBottom style={{ flex: 1 }}>
          {data.titulo}
        </Typography>
        {data.estado && (
          <Chip
            size="small"
            label={data.estado}
            style={{ background: estadoColor(data.estado), color: "#fff" }}
          />
        )}
      </Box>
      {data.cliente && (
        <Typography variant="body2" color="textSecondary" gutterBottom>
          Cliente: {data.cliente}
        </Typography>
      )}
      {data.agenteId && <Chip size="small" variant="outlined" label={`agente: ${data.agenteId}`} style={{ marginBottom: 6 }} />}
      {data.entrega && <ExpandableText text={data.entrega} />}
      {data.criadoEm && (
        <Typography variant="caption" color="textSecondary" style={{ display: "block", marginTop: 6 }}>
          criado em {formatDate(data.criadoEm)}
        </Typography>
      )}
    </Box>
  );
}

/** atividade / memória: item de linha do tempo */
export function TimelineItem({ data }) {
  return (
    <Box display="flex" style={{ gap: 8 }}>
      <Clock size={16} style={{ marginTop: 2, flexShrink: 0, color: "#9CA3AF" }} />
      <Box flex={1}>
        <Typography variant="body2">{data.texto}</Typography>
        <Box display="flex" alignItems="center" style={{ gap: 6, marginTop: 4 }}>
          {data.tipo && <Chip size="small" label={data.tipo} variant="outlined" />}
          <Typography variant="caption" color="textSecondary">
            {formatDate(data.em)}
          </Typography>
        </Box>
      </Box>
    </Box>
  );
}
