import React, { useContext, useState } from "react";
import { makeStyles } from "@material-ui/core/styles";
import { Paper, Tabs, Tab, Box, Typography } from "@material-ui/core";

import TabPanel from "../../components/TabPanel/index.js";
import { AuthContext } from "../../context/Auth/AuthContext";
import { isVerticeStationAllowed } from "../../constants/verticeStationAccess.js";
import ForbiddenPage from "../../components/ForbiddenPage/index.js";
import AgentesPanel from "./AgentesPanel";
import DocCollectionPanel from "./DocCollectionPanel";
import HubPanel from "./HubPanel";

const useStyles = makeStyles((theme) => ({
  root: {
    height: "100vh",
    minHeight: "0 !important",
    overflow: "auto",
    display: "flex",
    flexDirection: "column",
    [theme.breakpoints.down("sm")]: {
      height: "calc(100vh - 56px)",
    },
  },
  header: {
    padding: theme.spacing(2, 2, 0, 2),
  },
}));

/**
 * Estação Vértice — central da Vértice Company dentro do próprio CRM.
 * "Central" é um mural de atalhos para o que já existe no CRM (clientes,
 * financeiro, catálogo, pedidos, planejamentos, tarefas, atividade,
 * calendário, roteamento) — nada duplicado, só um link direto para a
 * página real. "Agentes" é o banco próprio dos sócios para treinar/testar
 * agentes de IA antes de clonar para um cliente. "Memória" é o bloco de
 * notas interno que não existe em nenhuma outra parte do CRM.
 * Só comercialvertice@gmail.com, luiz.fiaux.neves@gmail.com e
 * admin@local.dev acessam esta página — ver constants/verticeStationAccess.js.
 */
export default function EstacaoVertice() {
  const classes = useStyles();
  const { user } = useContext(AuthContext);
  const [tab, setTab] = useState("central");

  if (!isVerticeStationAllowed(user)) {
    return <ForbiddenPage />;
  }

  return (
    <Paper className={classes.root} square>
      <Box className={classes.header}>
        <Typography variant="h6">Estação Vértice</Typography>
        <Typography variant="body2" color="textSecondary">
          Central da Vértice Company — atalhos do CRM, banco de agentes e memória interna.
        </Typography>
      </Box>
      <Tabs
        value={tab}
        onChange={(_e, v) => setTab(v)}
        indicatorColor="primary"
        textColor="primary"
        variant="scrollable"
        scrollButtons="auto"
      >
        <Tab label="Central" value="central" />
        <Tab label="Agentes" value="agentes" />
        <Tab label="Memória" value="memoria" />
      </Tabs>

      <TabPanel value={tab} name="central">
        <HubPanel />
      </TabPanel>
      <TabPanel value={tab} name="agentes">
        <AgentesPanel />
      </TabPanel>
      <TabPanel value={tab} name="memoria">
        <DocCollectionPanel collection="memoria" title="Memória" />
      </TabPanel>
    </Paper>
  );
}
