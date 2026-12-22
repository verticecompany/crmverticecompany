import React, { useEffect, useState } from "react";
import {
  Button,
  Checkbox,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  FormControlLabel,
  TextField
} from "@material-ui/core";
import phase4Service from "../../services/phase4Service";

export default function FlowScheduleProModal({ open, onSave, data, onUpdate, close }) {
  const [calendars, setCalendars] = useState([]);
  const [services, setServices] = useState([]);
  const [professionals, setProfessionals] = useState([]);
  const [form, setForm] = useState({
    mode: "create_appointment",
    calendarId: "",
    serviceId: "",
    professionalId: "",
    dateExpr: "{{data_agendamento}}",
    sendConfirmation: true,
    confirmationMessage:
      "Agendamento confirmado para {{agendamento_data}}. Gerencie ou remarque: {{agendamento_link}}"
  });

  useEffect(() => {
    if (!open) return;
    Promise.all([
      phase4Service.listCalendars().catch(() => []),
      phase4Service.listServices().catch(() => []),
      phase4Service.listProfessionals().catch(() => [])
    ]).then(([c, s, p]) => {
      setCalendars(Array.isArray(c) ? c : []);
      setServices(Array.isArray(s) ? s : []);
      setProfessionals(Array.isArray(p) ? p : []);
    });

    if (open === "edit" && data?.data) {
      setForm({
        mode: data.data.mode || "create_appointment",
        calendarId: String(data.data.calendarId || ""),
        serviceId: String(data.data.serviceId || ""),
        professionalId: String(data.data.professionalId || ""),
        dateExpr: data.data.dateExpr || "{{data_agendamento}}",
        sendConfirmation: data.data.sendConfirmation !== false,
        confirmationMessage:
          data.data.confirmationMessage ||
          "Agendamento confirmado para {{agendamento_data}}. Gerencie ou remarque: {{agendamento_link}}"
      });
    }
  }, [open, data]);

  const handleSave = () => {
    const payload = {
      ...form,
      calendarId: form.calendarId ? Number(form.calendarId) : null,
      serviceId: form.serviceId ? Number(form.serviceId) : null,
      professionalId: form.professionalId ? Number(form.professionalId) : null
    };
    if (open === "edit" && data) {
      onUpdate({ ...data, data: payload });
    } else {
      onSave(payload);
    }
    close(null);
  };

  return (
    <Dialog open={Boolean(open)} onClose={() => close(null)} maxWidth="sm" fullWidth>
      <DialogTitle>Nó Agendamento Pro</DialogTitle>
      <DialogContent style={{ display: "grid", gap: 12, paddingTop: 8 }}>
        <TextField
          select
          SelectProps={{ native: true }}
          label="Ação do Nó"
          size="small"
          variant="outlined"
          value={form.mode}
          onChange={(e) => setForm({ ...form, mode: e.target.value })}
        >
          <option value="create_appointment">Criar Agendamento</option>
          <option value="check_availability">Consultar Disponibilidade</option>
        </TextField>

        <TextField
          select
          SelectProps={{ native: true }}
          label="Agenda / Unidade"
          size="small"
          variant="outlined"
          value={form.calendarId}
          onChange={(e) => setForm({ ...form, calendarId: e.target.value })}
        >
          <option value="">Primeira agenda ativa</option>
          {calendars.map((c) => (
            <option key={c.id} value={c.id}>{c.name}</option>
          ))}
        </TextField>

        <TextField
          select
          SelectProps={{ native: true }}
          label="Serviço"
          size="small"
          variant="outlined"
          value={form.serviceId}
          onChange={(e) => setForm({ ...form, serviceId: e.target.value })}
        >
          <option value="">Padrão</option>
          {services.map((s) => (
            <option key={s.id} value={s.id}>{s.name} ({s.durationMinutes} min)</option>
          ))}
        </TextField>

        <TextField
          select
          SelectProps={{ native: true }}
          label="Profissional"
          size="small"
          variant="outlined"
          value={form.professionalId}
          onChange={(e) => setForm({ ...form, professionalId: e.target.value })}
        >
          <option value="">Automático</option>
          {professionals.map((p) => (
            <option key={p.id} value={p.id}>{p.name}</option>
          ))}
        </TextField>

        <TextField
          label="Expressão / Variável da Data"
          size="small"
          variant="outlined"
          value={form.dateExpr}
          onChange={(e) => setForm({ ...form, dateExpr: e.target.value })}
          helperText="Ex: {{data_agendamento}}, amanha as 10h, 2026-12-28T14:00:00"
        />

        {form.mode === "create_appointment" && (
          <>
            <FormControlLabel
              control={
                <Checkbox
                  checked={form.sendConfirmation}
                  onChange={(e) => setForm({ ...form, sendConfirmation: e.target.checked })}
                />
              }
              label="Enviar confirmação automática com link ao contato"
            />
            <TextField
              label="Mensagem de confirmação"
              size="small"
              variant="outlined"
              multiline
              rows={2}
              value={form.confirmationMessage}
              onChange={(e) => setForm({ ...form, confirmationMessage: e.target.value })}
            />
          </>
        )}
      </DialogContent>
      <DialogActions>
        <Button onClick={() => close(null)}>Cancelar</Button>
        <Button variant="contained" color="primary" onClick={handleSave}>Salvar</Button>
      </DialogActions>
    </Dialog>
  );
}
