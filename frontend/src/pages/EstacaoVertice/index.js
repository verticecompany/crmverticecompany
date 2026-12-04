import React, { useContext, useState } from "react";
import { makeStyles } from "@material-ui/core/styles";
import { Paper, Tabs, Tab, Box, Typography } from "@material-ui/core";

import TabPanel from "../../components/TabPanel/index.js";
import { AuthContext } from "../../context/Auth/AuthContext";
import { isVerticeStationAllowed } from "../../constants/verticeStationAccess.js";
import ForbiddenPage from "../../components/ForbiddenPage/index.js";
import AgentesPanel from "./AgentesPanel";
import DocCollectionPanel from "./DocCollectionPanel";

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

const COLLECTION_TABS = [
  { name: "clientes", label: "Clientes" },
  { name: "financeiro_clientes", label: "Financeiro" },
  { name: "planejamentos", label: "Planejamentos" },
  { name: "catalogo", label: "Catálogo" },
  { name: "roteamento", label: "Roteamento" },
  { name: "pedidos", label: "Projetos/Pedidos" },
  { name: "tarefas", label: "Tarefas" },
  { name: "atividade", label: "Atividade" },
  { name: "memoria", label: "Memória" },
];

/**
 * Estação Vértice — área interna dos sócios dentro do CRM: ponto de
 * partida de projetos, controle, gestão e financeiro da Vértice Company,
 * e banco de agentes de IA para treinar/testar antes de replicar para um
 * cliente específico. Só comercialvertice@gmail.com, luiz.fiaux.neves@gmail.com
 * e admin@local.dev acessam esta página — ver constants/verticeStationAccess.js.
 */
export default function EstacaoVertice() {
  const classes = useStyles();
  const { user } = useContext(AuthContext);
  const [tab, setTab] = useState("agentes");

  if (!isVerticeStationAllowed(user)) {
    return <ForbiddenPage />;
  }

  return (
    <Paper className={classes.root} square>
      <Box className={classes.header}>
        <Typography variant="h6">Estação Vértice</Typography>
        <Typography variant="body2" color="textSecondary">
          Área interna — projetos, agentes e dados de gestão da Vértice Company.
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
        <Tab label="Agentes" value="agentes" />
        {COLLECTION_TABS.map((c) => (
          <Tab key={c.name} label={c.label} value={c.name} />
        ))}
      </Tabs>

      <TabPanel value={tab} name="agentes">
        <AgentesPanel />
      </TabPanel>
      {COLLECTION_TABS.map((c) => (
        <TabPanel key={c.name} value={tab} name={c.name}>
          <DocCollectionPanel collection={c.name} title={c.label} />
        </TabPanel>
      ))}
    </Paper>
  );
}
