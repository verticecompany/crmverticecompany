import React from "react";
import { useHistory } from "react-router-dom";
import { Box, Grid, Paper, Typography, Button } from "@material-ui/core";
import {
  Calendar,
  Users,
  CircleDollarSign,
  Package,
  ShoppingCart,
  FolderKanban,
  CheckSquare,
  Activity,
  GitBranch,
  Globe,
} from "lucide-react";

/**
 * Central de atalhos da Estação Vértice: cada item que já existe no CRM
 * aponta direto para a página real do CRM (mesmo app, mesma navegação —
 * sem precisar de link externo para o backend no Railway). Só o que não
 * existe no CRM (Agentes e Memória) tem aba própria dentro da Estação Vértice.
 */
const SHORTCUTS = [
  {
    key: "calendario",
    title: "Calendário",
    description: "Agenda e compromissos — já existe no CRM.",
    icon: Calendar,
    to: "/schedules",
  },
  {
    key: "clientes",
    title: "Clientes",
    description: "Leads convertidos / clientes que já estão conosco.",
    icon: Users,
    to: "/leads-convertidos",
    secondary: { label: "Contatos", to: "/contacts" },
  },
  {
    key: "financeiro",
    title: "Financeiro",
    description: "Faturas e assinaturas — página interna já existente.",
    icon: CircleDollarSign,
    to: "/financeiro",
  },
  {
    key: "catalogo",
    title: "Catálogo / Serviços",
    description: "Produtos e serviços cadastrados (Inventário).",
    icon: Package,
    to: "/inventory",
  },
  {
    key: "pedidos",
    title: "Pedidos",
    description: "Leads e vendas em andamento.",
    icon: ShoppingCart,
    to: "/leads-sales",
  },
  {
    key: "planejamentos",
    title: "Planejamentos",
    description: "Projetos em andamento.",
    icon: FolderKanban,
    to: "/projects",
  },
  {
    key: "tarefas",
    title: "Tarefas",
    description: "Lista de tarefas da equipe.",
    icon: CheckSquare,
    to: "/todolist",
  },
  {
    key: "atividade",
    title: "Atividade",
    description: "Linha do tempo de atividades.",
    icon: Activity,
    to: "/activities",
  },
  {
    key: "roteamento",
    title: "Roteamento",
    description: "Filas e distribuição de atendimento.",
    icon: GitBranch,
    to: "/queues",
  },
  {
    key: "site",
    title: "Site institucional",
    description: "grupoverticecompany.com.br",
    icon: Globe,
    href: "https://grupoverticecompany.com.br",
  },
];

export default function HubPanel() {
  const history = useHistory();

  return (
    <Box p={2}>
      <Typography variant="body2" color="textSecondary" paragraph>
        Atalhos para o que já existe no CRM — clique para abrir direto na
        página real (os dados não são duplicados aqui).
      </Typography>
      <Grid container spacing={2}>
        {SHORTCUTS.map((item) => {
          const Icon = item.icon;
          return (
            <Grid item xs={12} sm={6} md={4} key={item.key}>
              <Paper variant="outlined" style={{ padding: 16, height: "100%" }}>
                <Box display="flex" alignItems="center" mb={1}>
                  <Icon size={20} style={{ marginRight: 8 }} />
                  <Typography variant="subtitle1">{item.title}</Typography>
                </Box>
                <Typography variant="body2" color="textSecondary" paragraph>
                  {item.description}
                </Typography>
                <Box display="flex" style={{ gap: 8 }}>
                  <Button
                    size="small"
                    variant="outlined"
                    color="primary"
                    onClick={() =>
                      item.href ? window.open(item.href, "_blank", "noopener") : history.push(item.to)
                    }
                  >
                    Abrir
                  </Button>
                  {item.secondary && (
                    <Button size="small" onClick={() => history.push(item.secondary.to)}>
                      {item.secondary.label}
                    </Button>
                  )}
                </Box>
              </Paper>
            </Grid>
          );
        })}
      </Grid>
    </Box>
  );
}
