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

export default function PublicBookingPage() {
  const { slug } = useParams();
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [calendar, setCalendar] = useState(null);
  const [services, setServices] = useState([]);
  const [professionals, setProfessionals] = useState([]);

  const [serviceId, setServiceId] = useState("");
  const [professionalId, setProfessionalId] = useState("");
  const [date, setDate] = useState(new Date(Date.now() + 86400000).toISOString().slice(0, 10));
  const [slots, setSlots] = useState([]);
  const [selectedSlot, setSelectedSlot] = useState("");
  const [customerName, setCustomerName] = useState("");
  const [customerPhone, setCustomerPhone] = useState("");
  const [customerEmail, setCustomerEmail] = useState("");
  const [notes, setNotes] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [bookedResult, setBookedResult] = useState(null);

  useEffect(() => {
    (async () => {
      setLoading(true);
      setError("");
      try {
        const res = await phase4Service.publicGetCalendar(slug);
        setCalendar(res.calendar);
        setServices(res.services || []);
        setProfessionals(res.professionals || []);
        if (res.services?.[0]?.id) setServiceId(String(res.services[0].id));
        if (res.professionals?.[0]?.id) setProfessionalId(String(res.professionals[0].id));
      } catch (e) {
        setError(e?.response?.data?.message || "Agenda não encontrada.");
      } finally {
        setLoading(false);
      }
    })();
  }, [slug]);

  useEffect(() => {
    if (!calendar || !date) return;
    (async () => {
      try {
        const res = await phase4Service.publicGetCalendarSlots(slug, {
          date,
          serviceId: serviceId || undefined,
          professionalId: professionalId || undefined
        });
        setSlots(res.slots || []);
        setSelectedSlot("");
      } catch {
        setSlots([]);
      }
    })();
  }, [calendar, slug, date, serviceId, professionalId]);

  const handleBook = async (e) => {
    e.preventDefault();
    if (!selectedSlot || !customerName.trim()) return;
    setSubmitting(true);
    setError("");
    try {
      const res = await phase4Service.publicCreateBooking(slug, {
        serviceId: serviceId ? Number(serviceId) : null,
        professionalId: professionalId ? Number(professionalId) : null,
        startAt: selectedSlot,
        customerName: customerName.trim(),
        customerPhone: customerPhone.trim(),
        customerEmail: customerEmail.trim(),
        notes
      });
      setBookedResult(res);
    } catch (e2) {
      setError(e2?.response?.data?.message || "Não foi possível confirmar o agendamento.");
    } finally {
      setSubmitting(false);
    }
  };

  if (loading) {
    return (
      <Box display="flex" justifyContent="center" alignItems="center" minHeight="100vh">
        <CircularProgress />
      </Box>
    );
  }

  if (error && !calendar) {
    return (
      <Box maxWidth={520} mx="auto" mt={6} p={2}>
        <Paper style={{ padding: 24 }}>
          <Typography variant="h6">Agenda indisponível</Typography>
          <Typography color="textSecondary" style={{ marginTop: 8 }}>{error}</Typography>
        </Paper>
      </Box>
    );
  }

  if (bookedResult) {
    return (
      <Box maxWidth={560} mx="auto" mt={6} p={2}>
        <Paper style={{ padding: 28, borderRadius: 12 }}>
          <Typography variant="h5" gutterBottom style={{ fontWeight: 700, color: "#059669" }}>
            Agendamento confirmado!
          </Typography>
          <Typography variant="body1" gutterBottom>
            {calendar?.name} — {new Date(bookedResult.appointment?.startAt).toLocaleString("pt-BR")}
          </Typography>
          <Typography variant="body2" color="textSecondary" style={{ marginTop: 8 }}>
            Guarde seu link pessoal para confirmar, remarcar ou cancelar quando precisar:
          </Typography>
          <Box mt={2} p={1.5} bgcolor="#F8FAFC" borderRadius={6} border="1px solid #E2E8F0">
            <a href={`/agendamento/${bookedResult.publicToken}`}>
              {window.location.origin}/agendamento/{bookedResult.publicToken}
            </a>
          </Box>
        </Paper>
      </Box>
    );
  }

  return (
    <Box maxWidth={680} mx="auto" my={4} p={2}>
      <Paper style={{ padding: 28, borderRadius: 12 }}>
        <Typography variant="h5" style={{ fontWeight: 700 }}>{calendar?.name}</Typography>
        {calendar?.unitName && (
          <Typography variant="subtitle2" color="textSecondary">{calendar.unitName}</Typography>
        )}
        {calendar?.description && (
          <Typography variant="body2" style={{ marginTop: 8 }}>{calendar.description}</Typography>
        )}

        <form onSubmit={handleBook} style={{ marginTop: 20, display: "grid", gap: 14 }}>
          {services.length > 0 && (
            <TextField
              select
              SelectProps={{ native: true }}
              label="Serviço"
              variant="outlined"
              size="small"
              value={serviceId}
              onChange={(e) => setServiceId(e.target.value)}
            >
              {services.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.name} ({s.durationMinutes} min{Number(s.price) > 0 ? ` — R$ ${Number(s.price).toFixed(2)}` : ""})
                </option>
              ))}
            </TextField>
          )}

          {professionals.length > 0 && (
            <TextField
              select
              SelectProps={{ native: true }}
              label="Profissional"
              variant="outlined"
              size="small"
              value={professionalId}
              onChange={(e) => setProfessionalId(e.target.value)}
            >
              {professionals.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.name}{p.specialty ? ` (${p.specialty})` : ""}
                </option>
              ))}
            </TextField>
          )}

          <TextField
            type="date"
            label="Data desejada"
            variant="outlined"
            size="small"
            InputLabelProps={{ shrink: true }}
            value={date}
            onChange={(e) => setDate(e.target.value)}
          />

          <Box>
            <Typography variant="subtitle2" gutterBottom>Horários disponíveis</Typography>
            <Box display="flex" flexWrap="wrap" style={{ gap: 8 }}>
              {slots.length === 0 ? (
                <Typography variant="body2" color="textSecondary">
                  Nenhum horário disponível nesta data. Escolha outro dia.
                </Typography>
              ) : (
                slots.map((s) => (
                  <Chip
                    key={s.startAt}
                    label={s.label}
                    clickable
                    color={selectedSlot === s.startAt ? "primary" : "default"}
                    variant={selectedSlot === s.startAt ? "default" : "outlined"}
                    onClick={() => setSelectedSlot(s.startAt)}
                  />
                ))
              )}
            </Box>
          </Box>

          <TextField
            label="Seu nome completo"
            variant="outlined"
            size="small"
            required
            value={customerName}
            onChange={(e) => setCustomerName(e.target.value)}
          />
          <TextField
            label="WhatsApp / Telefone"
            variant="outlined"
            size="small"
            required
            value={customerPhone}
            onChange={(e) => setCustomerPhone(e.target.value)}
          />
          <TextField
            label="E-mail (opcional)"
            variant="outlined"
            size="small"
            value={customerEmail}
            onChange={(e) => setCustomerEmail(e.target.value)}
          />
          <TextField
            label="Observações (opcional)"
            variant="outlined"
            size="small"
            multiline
            rows={2}
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
          />

          {error && <Typography color="error" variant="body2">{error}</Typography>}

          <Button
            type="submit"
            variant="contained"
            color="primary"
            disabled={!selectedSlot || submitting}
          >
            {submitting ? "Confirmando..." : "Confirmar agendamento"}
          </Button>
        </form>
      </Paper>
    </Box>
  );
}
