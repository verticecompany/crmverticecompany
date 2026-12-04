import React from "react";
import { useHistory } from "react-router-dom";
import { Box, Grid, Paper, Typography, Button } from "@material-ui/core";
import { Calendar, Globe } from "lucide-react";

/**
 * Central de atalhos da Estação Vértice: só os 2 itens que de fato já
 * existem em outro lugar (Calendário do CRM e o site institucional) —
 * aqui é só um link direto, sem duplicar nada. Clientes, financeiro,
 * catálogo, pedidos, planejamentos, tarefas, atividade e roteamento têm
 * conteúdo próprio da agência (texto livre, sem equivalente no CRM) e
 * por isso ganharam aba própria aqui dentro da Estação Vértice — ver
 * EstacaoVertice/index.js.
 */
const SHORTCUTS = [
  {
    key: "calendario",
    title: "Calendário",
    description:
      "Agenda do CRM — compromissos e eventos aparecem direto aqui. Para itens que são só da Estação Vértice, cadastre normalmente no Calendário do CRM.",
    icon: Calendar,
    to: "/schedules",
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
        Atalhos para o que já existe fora da Estação Vértice. O restante do
        conteúdo da agência (clientes, financeiro, catálogo, pedidos,
        planejamentos, tarefas, atividade, roteamento, agentes e memória)
        fica nas abas ao lado.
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
              </Paper>
            </Grid>
          );
        })}
      </Grid>
    </Box>
  );
}
