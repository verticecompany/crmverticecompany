import React, { useEffect, useState } from "react";
import { Box, Tab, Tabs } from "@material-ui/core";
import ActivitiesStyleLayout from "../../components/ActivitiesStyleLayout";
import HealthDashboardTab from "./HealthDashboardTab";
import WarmupTab from "./WarmupTab";
import MetaSmsUsageTab from "./MetaSmsUsageTab";
import MetaCoexCalculatorTab from "./MetaCoexCalculatorTab";
import TemplatesGroupsTab from "./TemplatesGroupsTab";
import HistoryImportTab from "./HistoryImportTab";
import phase4Service from "../../services/phase4Service";

export default function InstanciasPro() {
  const [tab, setTab] = useState(0);
  const [whatsapps, setWhatsapps] = useState([]);

  useEffect(() => {
    phase4Service
      .listWhatsApps()
      .then((res) => setWhatsapps(Array.isArray(res) ? res : []))
      .catch(() => setWhatsapps([]));
  }, []);

  return (
    <ActivitiesStyleLayout
      title="Instâncias Pro"
      subtitle="Saúde do número, aquecimento de chips, consumo Meta/SMS, calculadoras COEX+, templates, grupos e histórico"
    >
      <Box>
        <Tabs
          value={tab}
          onChange={(_, v) => setTab(v)}
          indicatorColor="primary"
          textColor="primary"
          variant="scrollable"
          scrollButtons="auto"
          style={{ marginBottom: 16 }}
        >
          <Tab label="Saúde & Alertas" />
          <Tab label="Aquecimento de Chips" />
          <Tab label="Consumo Meta & SMS" />
          <Tab label="Calculadora Meta & COEX+" />
          <Tab label="Templates Meta & Grupos" />
          <Tab label="Importar Histórico" />
        </Tabs>

        {tab === 0 && <HealthDashboardTab />}
        {tab === 1 && <WarmupTab whatsapps={whatsapps} />}
        {tab === 2 && <MetaSmsUsageTab />}
        {tab === 3 && <MetaCoexCalculatorTab />}
        {tab === 4 && <TemplatesGroupsTab whatsapps={whatsapps} />}
        {tab === 5 && <HistoryImportTab whatsapps={whatsapps} />}
      </Box>
    </ActivitiesStyleLayout>
  );
}
