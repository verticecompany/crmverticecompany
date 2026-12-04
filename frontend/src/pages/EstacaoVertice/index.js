import React, { useContext, useState } from "react";
import { makeStyles } from "@material-ui/core/styles";
import { Paper, Tabs, Tab, Box, Typography } from "@material-ui/core";

import TabPanel from "../../components/TabPanel/index.js";
import { AuthContext } from "../../context/Auth/AuthContext";
import { isVerticeStationAllowed } from "../../constants/verticeStationAccess.js";
import ForbiddenPage from "../../components/ForbiddenPage/index.js";
import AgentesPanel from "./AgentesPanel";
import CentralPanel from "./CentralPanel";
import ClientesPanel from "./ClientesPanel";
import FinanceiroPanel from "./FinanceiroPanel";
import PedidosPanel from "./PedidosPanel";
import PlanejamentosKanban from "./PlanejamentosKanban";
import SmartCollectionPanel from "./SmartCollectionPanel";
import { CatalogoCard, RoteamentoCard, TarefaCard, TimelineItem } from "./CollectionCards";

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
 * "Central" traz um dashboard (pedidos/tarefas/atividade/planejamentos em
 * aberto) e um calendário que mescla os compromissos do Calendário do CRM
 * com compromissos internos da Estação Vértice. Clientes, Financeiro e
 * Pedidos têm telas próprias com cartões formatados (nome do cliente,
 * valores, imagens) em vez de JSON cru. Planejamentos virou um quadro
 * Kanban (como Projetos no CRM). As demais coleções legadas (catálogo,
 * roteamento, tarefas, atividade, memória) são texto livre e específico
 * da agência, sem equivalente nos modelos genéricos do CRM, e usam o
 * cartão genérico/especializado da Estação Vértice. "Agentes" é o banco
 * próprio dos sócios para treinar/testar agentes de IA antes de clonar
 * para um cliente.
 * Só comercialvertice@gmail.com, luiz.fiaux.neves@gmail.com e
 * admin@local.dev acessam esta página — ver constants/verticeStationAccess.js.
 */
const SIMPLE_DOC_TABS = [
  { value: "catalogo", label: "Catálogo", collection: "catalogo", renderCard: (doc) => <CatalogoCard data={doc.data} /> },
  { value: "roteamento", label: "Roteamento", collection: "roteamento", renderCard: (doc) => <RoteamentoCard data={doc.data} /> },
  { value: "tarefas", label: "Tarefas", collection: "tarefas", renderCard: (doc) => <TarefaCard data={doc.data} /> },
  { value: "atividade", label: "Atividade", collection: "atividade", renderCard: (doc) => <TimelineItem data={doc.data} /> },
  { value: "memoria", label: "Memória", collection: "memoria", renderCard: (doc) => <TimelineItem data={doc.data} /> },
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
        <Tab label="Clientes" value="clientes" />
        <Tab label="Financeiro" value="financeiro_clientes" />
        <Tab label="Pedidos" value="pedidos" />
        <Tab label="Planejamentos" value="planejamentos" />
        {SIMPLE_DOC_TABS.map((t) => (
          <Tab key={t.value} label={t.label} value={t.value} />
        ))}
      </Tabs>

      <TabPanel value={tab} name="central">
        <CentralPanel />
      </TabPanel>
      <TabPanel value={tab} name="agentes">
        <AgentesPanel />
      </TabPanel>
      <TabPanel value={tab} name="clientes">
        <ClientesPanel />
      </TabPanel>
      <TabPanel value={tab} name="financeiro_clientes">
        <FinanceiroPanel />
      </TabPanel>
      <TabPanel value={tab} name="pedidos">
        <PedidosPanel />
      </TabPanel>
      <TabPanel value={tab} name="planejamentos">
        <PlanejamentosKanban />
      </TabPanel>
      {SIMPLE_DOC_TABS.map((t) => (
        <TabPanel key={t.value} value={tab} name={t.value}>
          <SmartCollectionPanel collection={t.collection} title={t.label} renderCard={t.renderCard} />
        </TabPanel>
      ))}
    </Paper>
  );
}
