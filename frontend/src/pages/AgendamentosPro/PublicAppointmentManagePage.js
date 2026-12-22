import React, { useEffect, useState } from "react";
import { useParams } from "react-router-dom";
import {
  Box,
  Button,
  Chip,
  CircularProgress,
  Paper,
  TextField,
  Typography
} from "@material-ui/core";
import phase4Service from "../../services/phase4Service";

const STATUS_LABEL = {
  scheduled: "Agendado",
  confirmed: "Confirmado",
  completed: "Realizado",
  canceled: "Cancelado",
  no_show: "Não compareceu"
};

export default function PublicAppointmentManagePage() {
  const { token } = useParams();
  const [loading, setLoading] = useState(true);
  const [appt, setAppt] = useState(null);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  const [rescheduleDate, setRescheduleDate] = useState("");
  const [slots, setSlots] = useState([]);
  const [selectedSlot, setSelectedSlot] = useState("");
  const [cancelReason, setCancelReason] = useState("");

  const load = async () => {
    setLoading(true);
    setError("");
    try {
      const data = await phase4Service.publicGetAppointment(token);
      setAppt(data);
      setRescheduleDate(new Date(data.startAt).toISOString().slice(0, 10));
    } catch (e) {
      setError(e?.response?.data?.message || "Agendamento não encontrado.");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
  }, [token]);

  useEffect(() => {
    if (!appt || !rescheduleDate) return;
    (async () => {
      try {
        const res = await phase4Service.publicGetRescheduleSlots(token, rescheduleDate);
        setSlots(res.slots || []);
        setSelectedSlot("");
      } catch {
        setSlots([]);
      }
    })();
  }, [appt, token, rescheduleDate]);

  const handleAction = async (action, extra = {}) => {
    setError("");
    setNotice("");
    try {
      const updated = await phase4Service.publicManageAppointmentAction(token, { action, ...extra });
      setAppt((prev) => ({ ...prev, ...updated }));
      setNotice(
        action === "confirm"
          ? "Presença confirmada com sucesso!"
          : action === "reschedule"
            ? "Horário remarcado com sucesso!"
            : "Agendamento cancelado."
      );
    } catch (e) {
      setError(e?.response?.data?.message || "Falha ao processar solicitação.");
    }
  };

  if (loading) {
    return (
      <Box display="flex" justifyContent="center" alignItems="center" minHeight="100vh">
        <CircularProgress />
      </Box>
    );
  }

  if (!appt) {
    return (
      <Box maxWidth={520} mx="auto" mt={6} p={2}>
        <Paper style={{ padding: 24 }}>
          <Typography variant="h6">Agendamento indisponível</Typography>
          <Typography color="textSecondary">{error}</Typography>
        </Paper>
      </Box>
    );
  }

  const locked = ["canceled", "completed"].includes(appt.status);

  return (
    <Box maxWidth={620} mx="auto" my={5} p={2}>
      <Paper style={{ padding: 28, borderRadius: 12 }}>
        <Box display="flex" justifyContent="space-between" alignItems="center" mb={2}>
          <Typography variant="h5" style={{ fontWeight: 700 }}>
            {appt.calendar?.name || "Seu Agendamento"}
          </Typography>
          <Chip label={STATUS_LABEL[appt.status] || appt.status} color="primary" size="small" />
        </Box>

        <Typography variant="body1"><strong>Cliente:</strong> {appt.customerName}</Typography>
        {appt.service && <Typography variant="body2"><strong>Serviço:</strong> {appt.service.name} ({appt.service.durationMinutes} min)</Typography>}
        {appt.professional && <Typography variant="body2"><strong>Profissional:</strong> {appt.professional.name}</Typography>}
        <Typography variant="body1" style={{ marginTop: 8 }}>
          <strong>Data/Hora:</strong> {new Date(appt.startAt).toLocaleString("pt-BR")}
        </Typography>

        {notice && <Typography style={{ marginTop: 12, color: "#059669", fontWeight: 600 }}>{notice}</Typography>}
        {error && <Typography color="error" style={{ marginTop: 12 }}>{error}</Typography>}

        {!locked && (
          <Box mt={3} display="grid" style={{ gap: 16 }}>
            {appt.status !== "confirmed" && (
              <Button variant="contained" color="primary" onClick={() => handleAction("confirm")}>
                Confirmar minha presença
              </Button>
            )}

            {appt.calendar?.allowReschedule !== false && (
              <Box p={2} border="1px solid #E2E8F0" borderRadius={8}>
                <Typography variant="subtitle2" gutterBottom>Remarcar horário</Typography>
                <TextField
                  type="date"
                  size="small"
                  variant="outlined"
                  value={rescheduleDate}
                  onChange={(e) => setRescheduleDate(e.target.value)}
                  style={{ marginBottom: 10 }}
                />
                <Box display="flex" flexWrap="wrap" style={{ gap: 6, marginBottom: 10 }}>
                  {slots.map((s) => (
                    <Chip
                      key={s.startAt}
                      label={s.label}
                      clickable
                      color={selectedSlot === s.startAt ? "primary" : "default"}
                      onClick={() => setSelectedSlot(s.startAt)}
                    />
                  ))}
                  {slots.length === 0 && (
                    <Typography variant="caption" color="textSecondary">Sem horários livres neste dia.</Typography>
                  )}
                </Box>
                <Button
                  variant="outlined"
                  color="primary"
                  disabled={!selectedSlot}
                  onClick={() => handleAction("reschedule", { startAt: selectedSlot })}
                >
                  Confirmar remarcação
                </Button>
              </Box>
            )}

            <Box p={2} border="1px solid #FEE2E2" borderRadius={8}>
              <Typography variant="subtitle2" gutterBottom>Cancelar agendamento</Typography>
              <TextField
                fullWidth
                size="small"
                variant="outlined"
                placeholder="Motivo do cancelamento (opcional)"
                value={cancelReason}
                onChange={(e) => setCancelReason(e.target.value)}
                style={{ marginBottom: 10 }}
              />
              <Button
                variant="outlined"
                color="secondary"
                onClick={() => handleAction("cancel", { cancelReason })}
              >
                Cancelar agendamento
              </Button>
            </Box>
          </Box>
        )}
      </Paper>
    </Box>
  );
}
