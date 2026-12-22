import React, { useState } from "react";
import ActivitiesStyleLayout from "../../components/ActivitiesStyleLayout";
import {
  Activity,
  Columns,
  History,
  ShieldCheck,
  Smile,
  TrendingUp
} from "lucide-react";
import AppIcon from "../../components/ui/AppIcon";
import OperationalPanelTab from "./OperationalPanelTab";
import ConversasKanbanTab from "./ConversasKanbanTab";
import SupervisionSlaTab from "./SupervisionSlaTab";
import SatisfactionSurveysTab from "./SatisfactionSurveysTab";
import HistoryExportTab from "./HistoryExportTab";
import ConversasGovernanceTab from "./ConversasGovernanceTab";

export default function ConversasPro() {
  const [viewMode, setViewMode] = useState("panel");

  const viewModes = [
    { value: "panel", label: "Painel em Tempo Real", icon: <AppIcon icon={Activity} size={16} /> },
    { value: "kanban", label: "Kanban Conversas", icon: <AppIcon icon={Columns} size={16} /> },
    { value: "supervision", label: "Supervisão & SLA", icon: <AppIcon icon={TrendingUp} size={16} /> },
    { value: "surveys", label: "Pesquisas Satisfação", icon: <AppIcon icon={Smile} size={16} /> },
    { value: "history", label: "Histórico & Exportação", icon: <AppIcon icon={History} size={16} /> },
    { value: "governance", label: "Permissões & Logs", icon: <AppIcon icon={ShieldCheck} size={16} /> }
  ];

  return (
    <ActivitiesStyleLayout
      viewModes={viewModes}
      currentViewMode={viewMode}
      onViewModeChange={setViewMode}
      disableFilterBar
      hideDefaultRightFilters
      enableTabsScroll
      fillViewport
    >
      {viewMode === "panel" && <OperationalPanelTab />}
      {viewMode === "kanban" && <ConversasKanbanTab />}
      {viewMode === "supervision" && <SupervisionSlaTab />}
      {viewMode === "surveys" && <SatisfactionSurveysTab />}
      {viewMode === "history" && <HistoryExportTab />}
      {viewMode === "governance" && <ConversasGovernanceTab />}
    </ActivitiesStyleLayout>
  );
}
