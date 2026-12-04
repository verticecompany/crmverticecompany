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
 *
 * "Central" é só um mural com os 2 atalhos que de fato já existem em
 * outro lugar do CRM (Calendário e Site institucional) — o resto do
 * conteúdo legado (clientes, financeiro, catálogo, pedidos,
 * planejamentos, tarefas, atividade, roteamento) é texto livre e
 * específico da agência, sem equivalente nos modelos genéricos do CRM,
 * então vive aqui dentro como banco próprio, em abas. "Agentes" é o
 * banco próprio dos sócios para treinar/testar agentes de IA antes de
 * clonar para um cliente. "Memória" é o bloco de notas interno.
 * Só comercialvertice@gmail.com, luiz.fiaux.neves@gmail.com e
 * admin@local.dev acessam esta página — ver constants/verticeStationAccess.js.
 */
const DOC_TABS = [
  { value: "clientes", label: "Clientes", collection: "clientes" },
  { value: "financeiro_clientes", label: "Financeiro", collection: "financeiro_clientes" },
  { value: "pedidos", label: "Pedidos", collection: "pedidos" },
  { value: "planejamentos", label: "Planejamentos", collection: "planejamentos" },
  { value: "catalogo", label: "Catálogo", collection: "catalogo" },
  { value: "roteamento", label: "Roteamento", collection: "roteamento" },
  { value: "tarefas", label: "Tarefas", collection: "tarefas" },
  { value: "atividade", label: "Atividade", collection: "atividade" },
  { value: "memoria", label: "Memória", collection: "memoria" },
];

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
          Central da Vértice Company — projetos, clientes, agentes e gestão da agência.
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
        {DOC_TABS.map((t) => (
          <Tab key={t.value} label={t.label} value={t.value} />
        ))}
      </Tabs>

      <TabPanel value={tab} name="central">
        <HubPanel />
      </TabPanel>
      <TabPanel value={tab} name="agentes">
        <AgentesPanel />
      </TabPanel>
      {DOC_TABS.map((t) => (
        <TabPanel key={t.value} value={tab} name={t.value}>
          <DocCollectionPanel collection={t.collection} title={t.label} />
        </TabPanel>
      ))}
    </Paper>
  );
}
