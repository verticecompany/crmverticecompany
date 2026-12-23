import React, { useState } from "react";
import { Box, Tab, Tabs } from "@material-ui/core";
import ActivitiesStyleLayout from "../../components/ActivitiesStyleLayout";
import WebhooksApiMcpTab from "./WebhooksApiMcpTab";
import CustomFieldsRolesDeptsTab from "./CustomFieldsRolesDeptsTab";
import LgpdPrivacyTab from "./LgpdPrivacyTab";
import EmbedSdkAudioImportTab from "./EmbedSdkAudioImportTab";
import HelpCenterRoadmapTab from "./HelpCenterRoadmapTab";

export default function Plataforma() {
  const [tab, setTab] = useState(0);

  return (
    <ActivitiesStyleLayout
      title="Plataforma & Governança"
      subtitle="Webhooks, API/MCP, campos em 3 níveis, papéis com confirmação, departamentos, LGPD, Embed/SDK, áudios e central de ajuda"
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
          <Tab label="Webhooks & API/MCP" />
          <Tab label="Campos, Papéis & Departamentos" />
          <Tab label="LGPD & Privacidade" />
          <Tab label="Embed/SDK, Áudios & Legado" />
          <Tab label="Central de Ajuda & Roadmap" />
        </Tabs>

        {tab === 0 && <WebhooksApiMcpTab />}
        {tab === 1 && <CustomFieldsRolesDeptsTab />}
        {tab === 2 && <LgpdPrivacyTab />}
        {tab === 3 && <EmbedSdkAudioImportTab />}
        {tab === 4 && <HelpCenterRoadmapTab />}
      </Box>
    </ActivitiesStyleLayout>
  );
}
