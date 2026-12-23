import React from "react";
import { useHistory, useLocation, matchPath } from "react-router-dom";
import { Box, Button, Paper, Typography } from "@material-ui/core";

const EXACT_OR_PREFIX_PRIVATE_ROUTES = [
  { path: "/", exact: true },
  { path: "/financeiro", exact: true },
  { path: "/platform-api", exact: true },
  { path: "/financeiro-aberto", exact: true },
  { path: "/companies", exact: true },
  { path: "/birthday-settings", exact: true },
  { path: "/call-historicals", exact: true },
  { path: "/tickets/:ticketId?", exact: true },
  { path: "/connections", exact: false },
  { path: "/quick-messages", exact: true },
  { path: "/todolist", exact: true },
  { path: "/schedules", exact: true },
  { path: "/tags", exact: true },
  { path: "/contacts", exact: true },
  { path: "/contacts/import", exact: true },
  { path: "/wallets", exact: true },
  { path: "/helps", exact: true },
  { path: "/users", exact: true },
  { path: "/api", exact: true },
  { path: "/settings", exact: true },
  { path: "/estacao-vertice", exact: true },
  { path: "/queues", exact: true },
  { path: "/reports", exact: true },
  { path: "/relatorio-vendas", exact: true },
  { path: "/integrations", exact: true },
  { path: "/queue-integration", exact: true },
  { path: "/announcements", exact: true },
  { path: "/chats/:id?", exact: true },
  { path: "/files", exact: true },
  { path: "/moments", exact: true },
  { path: "/Kanban", exact: true },
  { path: "/TagsKanban", exact: true },
  { path: "/prompts", exact: false },
  { path: "/allConnections", exact: true },
  { path: "/phrase-lists", exact: true },
  { path: "/flowbuilders", exact: true },
  { path: "/flowbuilder/:id?", exact: true },
  { path: "/registro-gratis", exact: true },
  { path: "/automacao-interna", exact: true },
  { path: "/brain-ai", exact: true },
  { path: "/activities", exact: true },
  { path: "/whatsapp-dashboard", exact: true },
  { path: "/leads-convertidos", exact: true },
  { path: "/projects", exact: true },
  { path: "/leads-sales", exact: true },
  { path: "/captacao", exact: false },
  { path: "/conversas-pro", exact: false },
  { path: "/crm-pro", exact: false },
  { path: "/agendamentos-pro", exact: false },
  { path: "/instancias-pro", exact: false },
  { path: "/billing-wl", exact: false },
  { path: "/financeiro-pro", exact: false },
  { path: "/plataforma", exact: false },
  { path: "/inventory", exact: true },
  { path: "/arquivos", exact: true },
  { path: "/email", exact: true },
  { path: "/contact-lists", exact: true },
  { path: "/contact-lists/:contactListId/contacts", exact: true },
  { path: "/campaigns", exact: true },
  { path: "/campaign-meta-templates", exact: true },
  { path: "/campaign/:campaignId/report", exact: true },
  { path: "/campaigns-config", exact: true },
];

export default function PrivateNotFoundFallback() {
  const location = useLocation();
  const history = useHistory();
  const pathname = location?.pathname || "/";

  const isKnown = EXACT_OR_PREFIX_PRIVATE_ROUTES.some((route) =>
    Boolean(matchPath(pathname, route))
  );

  if (isKnown) return null;

  return (
    <Box
      display="flex"
      alignItems="center"
      justifyContent="center"
      minHeight="calc(100vh - 120px)"
      p={3}
    >
      <Paper
        elevation={0}
        style={{
          maxWidth: 460,
          width: "100%",
          padding: 32,
          borderRadius: 16,
          textAlign: "center",
          border: "1px solid rgba(15, 23, 42, 0.08)",
        }}
      >
        <Typography variant="h4" style={{ fontWeight: 700, marginBottom: 8 }}>
          404
        </Typography>
        <Typography variant="h6" style={{ fontWeight: 600, marginBottom: 8 }}>
          Página não encontrada
        </Typography>
        <Typography variant="body2" color="textSecondary" style={{ marginBottom: 24 }}>
          O endereço <code>{pathname}</code> não existe ou não está disponível.
        </Typography>
        <Box display="flex" justifyContent="center" style={{ gap: 10, flexWrap: "wrap" }}>
          <Button
            variant="outlined"
            onClick={() => history.push("/")}
            style={{ textTransform: "none" }}
          >
            Ir para o Início
          </Button>
          <Button
            variant="contained"
            color="primary"
            onClick={() => history.push("/tickets")}
            style={{ textTransform: "none" }}
          >
            Ir para Atendimentos
          </Button>
        </Box>
      </Paper>
    </Box>
  );
}
