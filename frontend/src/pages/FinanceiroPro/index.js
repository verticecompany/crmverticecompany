import React, { useEffect, useState } from "react";
import { Box, Tab, Tabs } from "@material-ui/core";
import ActivitiesStyleLayout from "../../components/ActivitiesStyleLayout";
import CashFlowDashboardTab from "./CashFlowDashboardTab";
import PayablesReceivablesTab from "./PayablesReceivablesTab";
import BanksReconciliationTab from "./BanksReconciliationTab";
import phase5Service from "../../services/phase5Service";

export default function FinanceiroPro() {
  const [tab, setTab] = useState(0);
  const [banks, setBanks] = useState([]);
  const [categories, setCategories] = useState([]);

  const refreshAll = async () => {
    try {
      const [b, c] = await Promise.all([phase5Service.listFinBanks(), phase5Service.listFinCategories()]);
      setBanks(Array.isArray(b) ? b : []);
      setCategories(Array.isArray(c) ? c : []);
    } catch {
      /* ignore */
    }
  };

  useEffect(() => {
    refreshAll();
  }, []);

  return (
    <ActivitiesStyleLayout
      title="Financeiro Operacional"
      subtitle="Contas a pagar e receber, bancos, conciliação, fluxo de caixa realizado x previsto, categorias e NFS-e"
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
          <Tab label="Fluxo de Caixa (Realizado x Previsto)" />
          <Tab label="Contas a Pagar / Receber & NFS-e" />
          <Tab label="Bancos, Conciliação & Categorias" />
        </Tabs>

        {tab === 0 && <CashFlowDashboardTab />}
        {tab === 1 && <PayablesReceivablesTab banks={banks} categories={categories} />}
        {tab === 2 && <BanksReconciliationTab banks={banks} categories={categories} onRefresh={refreshAll} />}
      </Box>
    </ActivitiesStyleLayout>
  );
}
