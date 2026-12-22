import React, { useEffect, useState } from "react";
import ActivitiesStyleLayout from "../../components/ActivitiesStyleLayout";
import {
  BarChart2,
  Briefcase,
  Database,
  FileSignature,
  RefreshCw,
  Repeat,
  ShieldCheck,
  Zap
} from "lucide-react";
import AppIcon from "../../components/ui/AppIcon";
import crmProService from "../../services/crmProService";
import ProductsCatalogTab from "./ProductsCatalogTab";
import CadencesTab from "./CadencesTab";
import RecoveryCampaignsTab from "./RecoveryCampaignsTab";
import DocumentsProposalsTab from "./DocumentsProposalsTab";
import ForecastReportsTab from "./ForecastReportsTab";
import BaseCleanupTab from "./BaseCleanupTab";
import CrmAutomationsProTab from "./CrmAutomationsProTab";
import CrmGovernanceTab from "./CrmGovernanceTab";
import { toast } from "react-toastify";

export default function CrmPro() {
  const [viewMode, setViewMode] = useState("products");
  const [options, setOptions] = useState({});

  const loadOptions = async () => {
    try {
      const data = await crmProService.getOptions();
      setOptions(data || {});
    } catch (err) {
      toast.error(err?.response?.data?.message || "Erro ao carregar CRM Pro.");
    }
  };

  useEffect(() => {
    loadOptions();
  }, []);

  const viewModes = [
    { value: "products", label: "Produtos & Serviços", icon: <AppIcon icon={Briefcase} size={16} /> },
    { value: "cadences", label: "Cadências", icon: <AppIcon icon={Repeat} size={16} /> },
    { value: "recovery", label: "Recuperação", icon: <AppIcon icon={RefreshCw} size={16} /> },
    { value: "documents", label: "Propostas & Contratos", icon: <AppIcon icon={FileSignature} size={16} /> },
    { value: "forecast", label: "Forecast & Relatórios", icon: <AppIcon icon={BarChart2} size={16} /> },
    { value: "cleanup", label: "Limpeza de Base", icon: <AppIcon icon={Database} size={16} /> },
    { value: "automations", label: "Automações CRM", icon: <AppIcon icon={Zap} size={16} /> },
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
      {viewMode === "products" && <ProductsCatalogTab options={options} onChanged={loadOptions} />}
      {viewMode === "cadences" && <CadencesTab options={options} />}
      {viewMode === "recovery" && <RecoveryCampaignsTab />}
      {viewMode === "documents" && <DocumentsProposalsTab options={options} />}
      {viewMode === "forecast" && <ForecastReportsTab onChanged={loadOptions} />}
      {viewMode === "cleanup" && <BaseCleanupTab />}
      {viewMode === "automations" && <CrmAutomationsProTab options={options} />}
      {viewMode === "governance" && <CrmGovernanceTab />}
    </ActivitiesStyleLayout>
  );
}
