import React, { useCallback, useEffect, useMemo, useState } from "react";
import {
  Box,
  Grid,
  Paper,
  Typography,
  Switch,
  FormControlLabel,
  Button,
  Dialog,
  DialogTitle,
  DialogContent,
  DialogActions,
  TextField,
  IconButton,
  Tooltip,
} from "@material-ui/core";
import { Calendar as BigCalendar, momentLocalizer } from "react-big-calendar";
import moment from "moment";
import "moment/locale/pt-br";
import "react-big-calendar/lib/css/react-big-calendar.css";
import { toast } from "react-toastify";
import {
  Briefcase,
  ClipboardList,
  Activity as ActivityIcon,
  Kanban,
  Plus,
  Trash2,
  X,
} from "lucide-react";
import api from "../../services/api";
import { listDocs, upsertDoc, deleteDoc } from "../../services/verticeStationApi";
import { collectionColor, withAlpha, formatDate } from "./stationUtils";

moment.locale("pt-br");
const localizer = momentLocalizer(moment);

/** Busca até `maxPages` páginas de /schedules (20 por página) pra montar o calendário. */
async function fetchAllSchedules(maxPages = 6) {
  let all = [];
  for (let pageNumber = 1; pageNumber <= maxPages; pageNumber += 1) {
    const { data } = await api.get("/schedules", { params: { pageNumber } });
    all = all.concat(data.schedules || []);
    if (!data.hasMore) break;
  }
  return all;
}

function StatCard({ icon: Icon, label, value, color }) {
  return (
    <Paper
      variant="outlined"
      style={{
        padding: 16,
        height: "100%",
        borderTop: `3px solid ${color}`,
        display: "flex",
        alignItems: "center",
        gap: 12,
      }}
    >
      <Box
        style={{
          width: 40,
          height: 40,
          borderRadius: 10,
          background: withAlpha(color, 0.12),
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          flexShrink: 0,
        }}
      >
        <Icon size={20} color={color} />
      </Box>
      <Box>
        <Typography variant="h5" style={{ fontWeight: 700, lineHeight: 1.1 }}>
          {value}
        </Typography>
        <Typography variant="caption" color="textSecondary">
          {label}
        </Typography>
      </Box>
    </Paper>
  );
}

function isAbertoEstado(estado) {
  const key = String(estado || "").toLowerCase();
  return !["feito", "concluido", "concluído", "aprovado", "cancelado", "rejeitado"].includes(key);
}

export default function CentralPanel() {
  const [schedules, setSchedules] = useState([]);
  const [internalEvents, setInternalEvents] = useState([]);
  const [loadingCalendar, setLoadingCalendar] = useState(true);
  const [syncGoogle, setSyncGoogle] = useState(false);

  const [stats, setStats] = useState({
    pedidosAbertos: 0,
    tarefasAbertas: 0,
    atividadesRecentes: 0,
    planejamentosAtivos: 0,
  });

  const [newEvent, setNewEvent] = useState(null); // {titulo, inicio, fim, notas}
  const [detail, setDetail] = useState(null); // selected calendar event

  const loadCalendar = useCallback(async () => {
    setLoadingCalendar(true);
    try {
      const [sch, interna] = await Promise.all([
        fetchAllSchedules().catch(() => []),
        listDocs("agenda_interna").catch(() => []),
      ]);
      setSchedules(sch);
      setInternalEvents(interna);
    } finally {
      setLoadingCalendar(false);
    }
  }, []);

  const loadStats = useCallback(async () => {
    try {
      const [pedidos, tarefas, atividade, planejamentos] = await Promise.all([
        listDocs("pedidos").catch(() => []),
        listDocs("tarefas").catch(() => []),
        listDocs("atividade").catch(() => []),
        listDocs("planejamentos").catch(() => []),
      ]);
      setStats({
        pedidosAbertos: pedidos.filter((d) => isAbertoEstado(d.data?.estado)).length,
        tarefasAbertas: tarefas.filter((d) => isAbertoEstado(d.data?.estado)).length,
        atividadesRecentes: atividade.length,
        planejamentosAtivos: planejamentos.filter((d) => d.data?.status !== "completed").length,
      });
    } catch {
      // mantém zerado se algo falhar
    }
  }, []);

  useEffect(() => {
    loadCalendar();
    loadStats();
  }, [loadCalendar, loadStats]);

  const calendarEvents = useMemo(() => {
    const fromSchedules = schedules.map((s) => {
      const start = new Date(s.sendAt);
      const end = new Date(start.getTime() + 60 * 60 * 1000);
      return {
        id: `sch-${s.id}`,
        title: s?.contact?.name ? `${s.contact.name}` : s.body?.slice(0, 40) || "Agendamento",
        start,
        end,
        resource: { kind: "crm", raw: s },
      };
    });
    const fromInternal = internalEvents.map((doc) => {
      const d = doc.data || {};
      const start = d.inicio ? new Date(d.inicio) : new Date();
      const end = d.fim ? new Date(d.fim) : new Date(start.getTime() + 60 * 60 * 1000);
      return {
        id: `int-${doc.docId}`,
        title: d.titulo || "Compromisso interno",
        start,
        end,
        resource: { kind: "interna", raw: doc },
      };
    });
    return [...fromSchedules, ...fromInternal];
  }, [schedules, internalEvents]);

  const eventPropGetter = (event) => {
    const isInterna = event.resource?.kind === "interna";
    const bg = isInterna ? collectionColor("planejamentos") : "#2563EB";
    return {
      style: {
        backgroundColor: bg,
        borderRadius: 6,
        border: "none",
        color: "#fff",
      },
    };
  };

  const handleCreateInternal = async () => {
    if (!newEvent?.titulo || !newEvent?.inicio) {
      toast.error("Informe ao menos o título e a data/hora de início.");
      return;
    }
    try {
      const docId =
        (typeof crypto !== "undefined" && crypto.randomUUID && crypto.randomUUID()) ||
        `${Date.now()}-${Math.random().toString(16).slice(2)}`;
      await upsertDoc("agenda_interna", docId, {
        titulo: newEvent.titulo,
        inicio: new Date(newEvent.inicio).toISOString(),
        fim: newEvent.fim ? new Date(newEvent.fim).toISOString() : null,
        notas: newEvent.notas || "",
      });
      toast.success("Compromisso criado.");
      setNewEvent(null);
      loadCalendar();
    } catch (err) {
      toast.error("Não foi possível criar o compromisso.");
    }
  };

  const handleDeleteInternal = async (docId) => {
    try {
      await deleteDoc("agenda_interna", docId);
      toast.success("Excluído.");
      setDetail(null);
      loadCalendar();
    } catch (err) {
      toast.error("Não foi possível excluir.");
    }
  };

  return (
    <Box p={2}>
      <Grid container spacing={2} style={{ marginBottom: 8 }}>
        <Grid item xs={6} sm={3}>
          <StatCard icon={Briefcase} label="Pedidos em aberto" value={stats.pedidosAbertos} color={collectionColor("pedidos")} />
        </Grid>
        <Grid item xs={6} sm={3}>
          <StatCard icon={ClipboardList} label="Tarefas em aberto" value={stats.tarefasAbertas} color={collectionColor("tarefas")} />
        </Grid>
        <Grid item xs={6} sm={3}>
          <StatCard icon={ActivityIcon} label="Atividades registradas" value={stats.atividadesRecentes} color={collectionColor("atividade")} />
        </Grid>
        <Grid item xs={6} sm={3}>
          <StatCard icon={Kanban} label="Planejamentos ativos" value={stats.planejamentosAtivos} color={collectionColor("planejamentos")} />
        </Grid>
      </Grid>

      <Paper variant="outlined" style={{ padding: 16 }}>
        <Box display="flex" justifyContent="space-between" alignItems="center" flexWrap="wrap" style={{ gap: 8, marginBottom: 8 }}>
          <Typography variant="subtitle1" style={{ fontWeight: 600 }}>
            Calendário
          </Typography>
          <Box display="flex" alignItems="center" style={{ gap: 12 }}>
            <Tooltip title="Integração ainda não configurada — deixe marcado para ativar quando a sincronização estiver pronta.">
              <FormControlLabel
                control={<Switch checked={syncGoogle} onChange={(e) => setSyncGoogle(e.target.checked)} color="primary" size="small" />}
                label={<Typography variant="caption">Sincronizar com Google Calendar (em breve)</Typography>}
              />
            </Tooltip>
            <Button
              size="small"
              variant="contained"
              color="primary"
              startIcon={<Plus size={16} />}
              onClick={() => setNewEvent({ titulo: "", inicio: "", fim: "", notas: "" })}
            >
              Novo compromisso
            </Button>
          </Box>
        </Box>
        <Typography variant="caption" color="textSecondary" style={{ display: "block", marginBottom: 12 }}>
          Mostra junto os compromissos marcados no Calendário do CRM e os compromissos criados aqui, só para a Estação Vértice.
        </Typography>
        <div style={{ height: 600 }}>
          <BigCalendar
            localizer={localizer}
            events={calendarEvents}
            startAccessor="start"
            endAccessor="end"
            views={["month", "week", "day", "agenda"]}
            culture="pt-BR"
            eventPropGetter={eventPropGetter}
            onSelectEvent={(event) => setDetail(event)}
            messages={{
              next: "Próximo",
              previous: "Anterior",
              today: "Hoje",
              month: "Mês",
              week: "Semana",
              day: "Dia",
              agenda: "Agenda",
              noEventsInRange: loadingCalendar ? "Carregando…" : "Sem compromissos neste período.",
            }}
          />
        </div>
      </Paper>

      {/* Novo compromisso interno */}
      <Dialog open={!!newEvent} onClose={() => setNewEvent(null)} maxWidth="xs" fullWidth>
        <DialogTitle>Novo compromisso (Estação Vértice)</DialogTitle>
        <DialogContent>
          <TextField
            label="Título"
            fullWidth
            margin="dense"
            value={newEvent?.titulo || ""}
            onChange={(e) => setNewEvent((d) => ({ ...d, titulo: e.target.value }))}
          />
          <TextField
            label="Início"
            type="datetime-local"
            fullWidth
            margin="dense"
            InputLabelProps={{ shrink: true }}
            value={newEvent?.inicio || ""}
            onChange={(e) => setNewEvent((d) => ({ ...d, inicio: e.target.value }))}
          />
          <TextField
            label="Fim (opcional)"
            type="datetime-local"
            fullWidth
            margin="dense"
            InputLabelProps={{ shrink: true }}
            value={newEvent?.fim || ""}
            onChange={(e) => setNewEvent((d) => ({ ...d, fim: e.target.value }))}
          />
          <TextField
            label="Notas"
            fullWidth
            multiline
            minRows={2}
            margin="dense"
            value={newEvent?.notas || ""}
            onChange={(e) => setNewEvent((d) => ({ ...d, notas: e.target.value }))}
          />
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setNewEvent(null)}>Cancelar</Button>
          <Button variant="contained" color="primary" onClick={handleCreateInternal}>
            Criar
          </Button>
        </DialogActions>
      </Dialog>

      {/* Detalhe do evento clicado */}
      <Dialog open={!!detail} onClose={() => setDetail(null)} maxWidth="xs" fullWidth>
        <DialogTitle>
          {detail?.title}
          <IconButton size="small" onClick={() => setDetail(null)} style={{ position: "absolute", right: 8, top: 8 }}>
            <X size={16} />
          </IconButton>
        </DialogTitle>
        <DialogContent>
          {detail && (
            <Box>
              <Typography variant="body2" color="textSecondary" gutterBottom>
                {formatDate(detail.start)} {detail.end ? `— ${formatDate(detail.end)}` : ""}
              </Typography>
              {detail.resource?.kind === "crm" ? (
                <Typography variant="body2" color="textSecondary">
                  Compromisso do Calendário do CRM. Para editar ou excluir, use a tela de Calendário.
                </Typography>
              ) : (
                <>
                  {detail.resource?.raw?.data?.notas && (
                    <Typography variant="body2" style={{ whiteSpace: "pre-wrap", marginBottom: 12 }}>
                      {detail.resource.raw.data.notas}
                    </Typography>
                  )}
                  <Button
                    size="small"
                    color="secondary"
                    startIcon={<Trash2 size={14} />}
                    onClick={() => handleDeleteInternal(detail.resource.raw.docId)}
                  >
                    Excluir compromisso
                  </Button>
                </>
              )}
            </Box>
          )}
        </DialogContent>
      </Dialog>
    </Box>
  );
}
