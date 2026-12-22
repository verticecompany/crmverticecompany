import React, { useEffect, useMemo, useState } from "react";
import {
  Box,
  Button,
  Chip,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  Paper,
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableRow,
  TextField,
  Typography
} from "@material-ui/core";
import { toast } from "react-toastify";
import phase4Service from "../../services/phase4Service";

const STATUS_META = {
  scheduled: { label: "Agendado", bg: "#DBEAFE", color: "#1D4ED8" },
  confirmed: { label: "Confirmado", bg: "#DCFCE7", color: "#15803D" },
  completed: { label: "Realizado", bg: "#E0E7FF", color: "#4338CA" },
  canceled: { label: "Cancelado", bg: "#FEE2E2", color: "#B91C1C" },
  no_show: { label: "No-show", bg: "#FEF3C7", color: "#B45309" }
};

export default function CalendarViewTab({ calendars, professionals, services }) {
  const [viewMode, setViewMode] = useState("week");
  const [anchorDate, setAnchorDate] = useState(new Date().toISOString().slice(0, 10));
  const [filterCalendarId, setFilterCalendarId] = useState("");
  const [filterProfessionalId, setFilterProfessionalId] = useState("");
  const [filterStatus, setFilterStatus] = useState("all");
  const [appointments, setAppointments] = useState([]);
  const [openCreate, setOpenCreate] = useState(false);

  const [form, setForm] = useState({
    calendarId: "",
    professionalId: "",
    serviceId: "",
    customerName: "",
    customerPhone: "",
    customerEmail: "",
    date: new Date(Date.now() + 86400000).toISOString().slice(0, 10),
    startAt: "",
    recurrenceRule: "none",
    recurrenceCount: 1,
    notes: ""
  });
  const [slots, setSlots] = useState([]);

  const range = useMemo(() => {
    const base = new Date(`${anchorDate}T00:00:00`);
    const from = new Date(base);
    const to = new Date(base);
    if (viewMode === "day") {
      to.setHours(23, 59, 59, 999);
    } else if (viewMode === "week") {
      const diff = base.getDay();
      from.setDate(base.getDate() - diff);
      to.setTime(from.getTime());
      to.setDate(from.getDate() + 6);
      to.setHours(23, 59, 59, 999);
    } else {
      from.setDate(1);
      to.setMonth(base.getMonth() + 1, 0);
      to.setHours(23, 59, 59, 999);
    }
    return { from: from.toISOString(), to: to.toISOString() };
  }, [anchorDate, viewMode]);

  const loadAppointments = async () => {
    try {
      const rows = await phase4Service.listAppointments({
        from: range.from,
        to: range.to,
        calendarId: filterCalendarId || undefined,
        professionalId: filterProfessionalId || undefined,
        status: filterStatus
      });
      setAppointments(Array.isArray(rows) ? rows : []);
    } catch {
      toast.error("Erro ao carregar agendamentos.");
    }
  };

  useEffect(() => {
    loadAppointments();
  }, [range.from, range.to, filterCalendarId, filterProfessionalId, filterStatus]);

  useEffect(() => {
    if (!openCreate || !form.calendarId || !form.date) return;
    (async () => {
      try {
        const res = await phase4Service.getAvailableSlots({
          calendarId: form.calendarId,
          date: form.date,
          serviceId: form.serviceId || undefined,
          professionalId: form.professionalId || undefined
        });
        setSlots(res.slots || []);
      } catch {
        setSlots([]);
      }
    })();
  }, [openCreate, form.calendarId, form.date, form.serviceId, form.professionalId]);

  const handleOpenCreate = () => {
    setForm((prev) => ({
      ...prev,
      calendarId: prev.calendarId || String(calendars[0]?.id || ""),
      serviceId: prev.serviceId || String(services[0]?.id || ""),
      professionalId: prev.professionalId || String(professionals[0]?.id || ""),
      startAt: ""
    }));
    setOpenCreate(true);
  };

  const handleCreate = async () => {
    try {
      const startAt = form.startAt || `${form.date}T09:00:00`;
      await phase4Service.createAppointment({
        calendarId: Number(form.calendarId),
        professionalId: form.professionalId ? Number(form.professionalId) : null,
        serviceId: form.serviceId ? Number(form.serviceId) : null,
        customerName: form.customerName,
        customerPhone: form.customerPhone,
        customerEmail: form.customerEmail,
        startAt,
        recurrenceRule: form.recurrenceRule,
        recurrenceCount: Number(form.recurrenceCount || 1),
        notes: form.notes
      });
      toast.success("Agendamento criado e sincronizado!");
      setOpenCreate(false);
      loadAppointments();
    } catch (e) {
      toast.error(e?.response?.data?.message || "Erro ao criar agendamento.");
    }
  };

  const handleStatusChange = async (id, status) => {
    try {
      await phase4Service.updateAppointment(id, { status });
      toast.success("Status atualizado.");
      loadAppointments();
    } catch (e) {
      toast.error(e?.response?.data?.message || "Erro ao atualizar status.");
    }
  };

  const handleRunReminders = async () => {
    try {
      const stats = await phase4Service.runRemindersNow();
      toast.success(`Lembretes disparados (24h: ${stats.sent24h}, 2h: ${stats.sent2h}).`);
    } catch {
      toast.error("Erro ao disparar lembretes.");
    }
  };

  return (
    <Box display="grid" style={{ gap: 16 }}>
      <Paper style={{ padding: 14, display: "flex", flexWrap: "wrap", gap: 10, alignItems: "center" }}>
        <Box display="flex" style={{ gap: 6 }}>
          {[
            { id: "day", label: "Dia" },
            { id: "week", label: "Semana" },
            { id: "month", label: "Mês" }
          ].map((v) => (
            <Button
              key={v.id}
              size="small"
              variant={viewMode === v.id ? "contained" : "outlined"}
              color="primary"
              onClick={() => setViewMode(v.id)}
            >
              {v.label}
            </Button>
          ))}
        </Box>

        <TextField
          type="date"
          size="small"
          variant="outlined"
          value={anchorDate}
          onChange={(e) => setAnchorDate(e.target.value)}
        />

        <TextField
          select
          SelectProps={{ native: true }}
          size="small"
          variant="outlined"
          label="Agenda"
          value={filterCalendarId}
          onChange={(e) => setFilterCalendarId(e.target.value)}
        >
          <option value="">Todas as agendas</option>
          {calendars.map((c) => (
            <option key={c.id} value={c.id}>{c.name}</option>
          ))}
        </TextField>

        <TextField
          select
          SelectProps={{ native: true }}
          size="small"
          variant="outlined"
          label="Profissional"
          value={filterProfessionalId}
          onChange={(e) => setFilterProfessionalId(e.target.value)}
        >
          <option value="">Todos</option>
          {professionals.map((p) => (
            <option key={p.id} value={p.id}>{p.name}</option>
          ))}
        </TextField>

        <TextField
          select
          SelectProps={{ native: true }}
          size="small"
          variant="outlined"
          label="Status"
          value={filterStatus}
          onChange={(e) => setFilterStatus(e.target.value)}
        >
          <option value="all">Todos</option>
          {Object.entries(STATUS_META).map(([k, m]) => (
            <option key={k} value={k}>{m.label}</option>
          ))}
        </TextField>

        <Box flex={1} />
        <Button size="small" variant="outlined" onClick={handleRunReminders}>
          Disparar Lembretes
        </Button>
        <Button size="small" variant="contained" color="primary" onClick={handleOpenCreate}>
          Novo Agendamento
        </Button>
      </Paper>

      <Paper style={{ overflowX: "auto" }}>
        <Table size="small">
          <TableHead>
            <TableRow>
              <TableCell>Data/Hora</TableCell>
              <TableCell>Cliente</TableCell>
              <TableCell>Serviço / Agenda</TableCell>
              <TableCell>Profissional</TableCell>
              <TableCell>Status</TableCell>
              <TableCell>Link Cliente / Google</TableCell>
              <TableCell align="right">Ações Rápidas</TableCell>
            </TableRow>
          </TableHead>
          <TableBody>
            {appointments.length === 0 ? (
              <TableRow>
                <TableCell colSpan={7} align="center">
                  <Typography variant="body2" color="textSecondary" style={{ padding: 20 }}>
                    Nenhum agendamento encontrado no período selecionado.
                  </Typography>
                </TableCell>
              </TableRow>
            ) : (
              appointments.map((a) => {
                const st = STATUS_META[a.status] || STATUS_META.scheduled;
                return (
                  <TableRow key={a.id}>
                    <TableCell>
                      <strong>{new Date(a.startAt).toLocaleString("pt-BR", { day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit" })}</strong>
                      {a.recurrenceRule !== "none" && (
                        <Typography variant="caption" display="block" color="textSecondary">
                          Recorrência: {a.recurrenceRule}
                        </Typography>
                      )}
                    </TableCell>
                    <TableCell>
                      {a.customerName}
                      {a.customerPhone && (
                        <Typography variant="caption" display="block" color="textSecondary">
                          {a.customerPhone}
                        </Typography>
                      )}
                    </TableCell>
                    <TableCell>
                      {a.service?.name || "Atendimento"}
                      <Typography variant="caption" display="block" color="textSecondary">
                        {a.calendar?.name}
                      </Typography>
                    </TableCell>
                    <TableCell>{a.professional?.name || "—"}</TableCell>
                    <TableCell>
                      <Chip
                        size="small"
                        label={st.label}
                        style={{ backgroundColor: st.bg, color: st.color, fontWeight: 600 }}
                      />
                    </TableCell>
                    <TableCell>
                      <Box display="flex" flexDirection="column" style={{ gap: 4 }}>
                        <Button
                          size="small"
                          onClick={() => {
                            navigator.clipboard?.writeText(a.publicManageUrl || `${window.location.origin}/agendamento/${a.publicToken}`);
                            toast.info("Link de confirmação/remarcação copiado!");
                          }}
                        >
                          Copiar link cliente
                        </Button>
                        {a.googleEventId ? (
                          <Chip size="small" label="Google Sync OK" variant="outlined" />
                        ) : (
                          <Button
                            size="small"
                            onClick={async () => {
                              const r = await phase4Service.syncAppointmentGoogle(a.id);
                              if (r.synced) {
                                toast.success("Sincronizado ao Google Calendar!");
                                loadAppointments();
                              } else {
                                toast.warning("Google Calendário não conectado nesta empresa.");
                              }
                            }}
                          >
                            Sync Google
                          </Button>
                        )}
                      </Box>
                    </TableCell>
                    <TableCell align="right">
                      <Box display="flex" justifyContent="flex-end" flexWrap="wrap" style={{ gap: 4 }}>
                        <Button size="small" onClick={() => handleStatusChange(a.id, "confirmed")}>Confirmar</Button>
                        <Button size="small" onClick={() => handleStatusChange(a.id, "completed")}>Realizado</Button>
                        <Button size="small" onClick={() => handleStatusChange(a.id, "no_show")}>No-show</Button>
                        <Button size="small" color="secondary" onClick={() => handleStatusChange(a.id, "canceled")}>Cancelar</Button>
                      </Box>
                    </TableCell>
                  </TableRow>
                );
              })
            )}
          </TableBody>
        </Table>
      </Paper>

      <Dialog open={openCreate} onClose={() => setOpenCreate(false)} maxWidth="sm" fullWidth>
        <DialogTitle>Novo Agendamento</DialogTitle>
        <DialogContent style={{ display: "grid", gap: 12, paddingTop: 8 }}>
          <TextField
            select
            SelectProps={{ native: true }}
            label="Agenda / Unidade"
            variant="outlined"
            size="small"
            value={form.calendarId}
            onChange={(e) => setForm({ ...form, calendarId: e.target.value })}
          >
            {calendars.map((c) => (
              <option key={c.id} value={c.id}>{c.name}</option>
            ))}
          </TextField>
          <TextField
            select
            SelectProps={{ native: true }}
            label="Serviço"
            variant="outlined"
            size="small"
            value={form.serviceId}
            onChange={(e) => setForm({ ...form, serviceId: e.target.value })}
          >
            <option value="">Padrão (30 min)</option>
            {services.map((s) => (
              <option key={s.id} value={s.id}>{s.name} ({s.durationMinutes} min)</option>
            ))}
          </TextField>
          <TextField
            select
            SelectProps={{ native: true }}
            label="Profissional"
            variant="outlined"
            size="small"
            value={form.professionalId}
            onChange={(e) => setForm({ ...form, professionalId: e.target.value })}
          >
            <option value="">Automático</option>
            {professionals.map((p) => (
              <option key={p.id} value={p.id}>{p.name}</option>
            ))}
          </TextField>
          <TextField
            type="date"
            label="Data"
            variant="outlined"
            size="small"
            InputLabelProps={{ shrink: true }}
            value={form.date}
            onChange={(e) => setForm({ ...form, date: e.target.value })}
          />
          <Box display="flex" flexWrap="wrap" style={{ gap: 6 }}>
            {slots.map((s) => (
              <Chip
                key={s.startAt}
                label={s.label}
                size="small"
                clickable
                color={form.startAt === s.startAt ? "primary" : "default"}
                onClick={() => setForm({ ...form, startAt: s.startAt })}
              />
            ))}
          </Box>
          <TextField label="Nome do Cliente" size="small" variant="outlined" value={form.customerName} onChange={(e) => setForm({ ...form, customerName: e.target.value })} />
          <TextField label="WhatsApp / Telefone" size="small" variant="outlined" value={form.customerPhone} onChange={(e) => setForm({ ...form, customerPhone: e.target.value })} />
          <TextField label="E-mail" size="small" variant="outlined" value={form.customerEmail} onChange={(e) => setForm({ ...form, customerEmail: e.target.value })} />
          <Box display="flex" style={{ gap: 8 }}>
            <TextField
              select
              SelectProps={{ native: true }}
              label="Recorrência"
              size="small"
              variant="outlined"
              fullWidth
              value={form.recurrenceRule}
              onChange={(e) => setForm({ ...form, recurrenceRule: e.target.value })}
            >
              <option value="none">Sem recorrência</option>
              <option value="weekly">Semanal</option>
              <option value="biweekly">Quinzenal</option>
              <option value="monthly">Mensal</option>
            </TextField>
            {form.recurrenceRule !== "none" && (
              <TextField
                type="number"
                label="Repetições"
                size="small"
                variant="outlined"
                value={form.recurrenceCount}
                onChange={(e) => setForm({ ...form, recurrenceCount: e.target.value })}
              />
            )}
          </Box>
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setOpenCreate(false)}>Cancelar</Button>
          <Button variant="contained" color="primary" onClick={handleCreate} disabled={!form.customerName || !form.calendarId}>
            Agendar
          </Button>
        </DialogActions>
      </Dialog>
    </Box>
  );
}
