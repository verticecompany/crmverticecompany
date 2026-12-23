import React, { useState } from "react";
import { Box, Tab, Tabs } from "@material-ui/core";
import ActivitiesStyleLayout from "../../components/ActivitiesStyleLayout";
import DashboardMrrTab from "./DashboardMrrTab";
import CatalogAndPricingTab from "./CatalogAndPricingTab";
import SubscriptionsCouponsTab from "./SubscriptionsCouponsTab";
import MonthlyBillingAndInvoicesTab from "./MonthlyBillingAndInvoicesTab";
import WalletCommissionsSplitTab from "./WalletCommissionsSplitTab";

export default function BillingWL() {
  const [tab, setTab] = useState(0);

  return (
    <ActivitiesStyleLayout
      title="Billing White-Label"
      subtitle="Catálogo, cotas reais por plano, apuração mensal automática, reconciliação externa, comissões e MRR"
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
          <Tab label="Dashboard MRR & Alertas" />
          <Tab label="Catálogo, Preços & Cotas" />
          <Tab label="Assinaturas & Cupons" />
          <Tab label="Apuração & Faturas WL" />
          <Tab label="Carteira, Comissões & Auditoria" />
        </Tabs>

        {tab === 0 && <DashboardMrrTab />}
        {tab === 1 && <CatalogAndPricingTab />}
        {tab === 2 && <SubscriptionsCouponsTab />}
        {tab === 3 && <MonthlyBillingAndInvoicesTab />}
        {tab === 4 && <WalletCommissionsSplitTab />}
      </Box>
    </ActivitiesStyleLayout>
  );
}
