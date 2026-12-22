import React, { useEffect, useState } from "react";
import { Box, Tab, Tabs } from "@material-ui/core";
import ActivitiesStyleLayout from "../../components/ActivitiesStyleLayout";
import CalendarViewTab from "./CalendarViewTab";
import CalendarsConfigTab from "./CalendarsConfigTab";
import ProfessionalsServicesTab from "./ProfessionalsServicesTab";
import SchedulingReportsTab from "./SchedulingReportsTab";
import phase4Service from "../../services/phase4Service";

export default function AgendamentosPro() {
  const [tab, setTab] = useState(0);
  const [calendars, setCalendars] = useState([]);
  const [professionals, setProfessionals] = useState([]);
  const [services, setServices] = useState([]);

  const refreshAll = async () => {
    try {
      const [cals, profs, srvs] = await Promise.all([
        phase4Service.listCalendars(),
        phase4Service.listProfessionals(),
        phase4Service.listServices()
      ]);
      setCalendars(Array.isArray(cals) ? cals : []);
      setProfessionals(Array.isArray(profs) ? profs : []);
      setServices(Array.isArray(srvs) ? srvs : []);
    } catch {
      /* handled inside tabs */
    }
  };

  useEffect(() => {
    refreshAll();
  }, []);

  return (
    <ActivitiesStyleLayout
      title="Agendamentos Pro"
      subtitle="Agendas por unidade, profissionais, serviços, recorrências, lembretes, Google Calendar e relatórios"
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
          <Tab label="Calendário e Reservas" />
          <Tab label="Agendas e Links Públicos" />
          <Tab label="Profissionais e Serviços" />
          <Tab label="Ocupação, No-Show e Receita" />
        </Tabs>

        {tab === 0 && (
          <CalendarViewTab
            calendars={calendars}
            professionals={professionals}
            services={services}
          />
        )}
        {tab === 1 && <CalendarsConfigTab calendars={calendars} onRefresh={refreshAll} />}
        {tab === 2 && (
          <ProfessionalsServicesTab
            calendars={calendars}
            professionals={professionals}
            services={services}
            onRefresh={refreshAll}
          />
        )}
        {tab === 3 && <SchedulingReportsTab />}
      </Box>
    </ActivitiesStyleLayout>
  );
}
