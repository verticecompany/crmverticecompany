import React, { useEffect, useState } from "react";
import ActivitiesStyleLayout from "../../components/ActivitiesStyleLayout";
import {
  BarChart2,
  FileText,
  Globe,
  Link2,
  Share2,
  ShieldCheck,
  Zap
} from "lucide-react";
import AppIcon from "../../components/ui/AppIcon";
import captureService from "../../services/captureService";
import CaptureOverviewTab from "./CaptureOverviewTab";
import CaptureFormsTab from "./CaptureFormsTab";
import MetaLeadAdsTab from "./MetaLeadAdsTab";
import MetaCapiTab from "./MetaCapiTab";
import TrackingLinksTab from "./TrackingLinksTab";
import LandingPagesTab from "./LandingPagesTab";
import CaptureGovernanceTab from "./CaptureGovernanceTab";
import { toast } from "react-toastify";

export default function Captacao() {
  const [viewMode, setViewMode] = useState("overview");
  const [searchTerm, setSearchTerm] = useState("");
  const [options, setOptions] = useState({});
  const [overview, setOverview] = useState({});

  const loadMetaAndOverview = async () => {
    try {
      const [opts, ov] = await Promise.all([
        captureService.getOptions(),
        captureService.getOverview()
      ]);
      setOptions(opts || {});
      setOverview(ov || {});
    } catch (err) {
      toast.error(err?.response?.data?.message || "Erro ao carregar dados do módulo Captação.");
    }
  };

  useEffect(() => {
    loadMetaAndOverview();
  }, []);

  const viewModes = [
    { value: "overview", label: "Visão Geral & Tráfego", icon: <AppIcon icon={BarChart2} size={16} /> },
    { value: "forms", label: "Formulários", icon: <AppIcon icon={FileText} size={16} /> },
    { value: "meta-lead-ads", label: "Meta Lead Ads", icon: <AppIcon icon={Share2} size={16} /> },
    { value: "meta-capi", label: "Meta CAPI & Pixel", icon: <AppIcon icon={Zap} size={16} /> },
    { value: "tracking-links", label: "Links UTM", icon: <AppIcon icon={Link2} size={16} /> },
    { value: "landing-pages", label: "Landing Pages", icon: <AppIcon icon={Globe} size={16} /> },
    { value: "governance", label: "Permissões & Logs", icon: <AppIcon icon={ShieldCheck} size={16} /> }
  ];

  return (
    <ActivitiesStyleLayout
      viewModes={viewModes}
      currentViewMode={viewMode}
      onViewModeChange={setViewMode}
      searchValue={searchTerm}
      onSearchChange={setSearchTerm}
      searchPlaceholder="Buscar em Captação..."
      hideDefaultRightFilters
      disableFilterBar={viewMode !== "forms"}
      enableTabsScroll
      fillViewport
    >
      {viewMode === "overview" && (
        <CaptureOverviewTab overview={overview} onRefresh={loadMetaAndOverview} />
      )}
      {viewMode === "forms" && (
        <CaptureFormsTab options={options} searchTerm={searchTerm} onChanged={loadMetaAndOverview} />
      )}
      {viewMode === "meta-lead-ads" && (
        <MetaLeadAdsTab options={options} onChanged={loadMetaAndOverview} />
      )}
      {viewMode === "meta-capi" && (
        <MetaCapiTab onChanged={loadMetaAndOverview} />
      )}
      {viewMode === "tracking-links" && (
        <TrackingLinksTab options={options} onChanged={loadMetaAndOverview} />
      )}
      {viewMode === "landing-pages" && (
        <LandingPagesTab onChanged={loadMetaAndOverview} />
      )}
      {viewMode === "governance" && <CaptureGovernanceTab />}
    </ActivitiesStyleLayout>
  );
}
