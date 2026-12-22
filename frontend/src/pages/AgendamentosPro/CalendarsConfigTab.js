import React, { useState } from "react";
import {
  Box,
  Button,
  Checkbox,
  Chip,
  FormControlLabel,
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

export default function CalendarsConfigTab({ calendars, onRefresh }) {
  const [form, setForm] = useState({
    name: "",
    unitName: "",
    description: "",
    minNoticeMinutes: 60,
    maxAdvanceDays: 60,
    allowReschedule: true,
    autoConfirm: false
  });

  const handleCreate = async (e) => {
    e.preventDefault();
    if (!form.name.trim()) return;
    try {
      await phase4Service.saveCalendar(form);
      toast.success("Agenda criada com link público de autoagendamento!");
      setForm({
        name: "",
        unitName: "",
        description: "",
        minNoticeMinutes: 60,
        maxAdvanceDays: 60,
        allowReschedule: true,
        autoConfirm: false
      });
      onRefresh();
    } catch (err) {
      toast.error(err?.response?.data?.message || "Erro ao salvar agenda.");
    }
  };

  return (
    <Box display="grid" style={{ gap: 16 }}>
      <Paper style={{ padding: 16 }}>
        <Typography variant="subtitle1" style={{ fontWeight: 700, marginBottom: 10 }}>
          Nova Agenda por Unidade / Equipe
        </Typography>
        <form onSubmit={handleCreate} style={{ display: "grid", gap: 12, gridTemplateColumns: "repeat(auto-fit, minmax(220px, 1fr))" }}>
          <TextField label="Nome da Agenda" size="small" variant="outlined" required value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} />
          <TextField label="Unidade / Filial" size="small" variant="outlined" value={form.unitName} onChange={(e) => setForm({ ...form, unitName: e.target.value })} />
          <TextField label="Antecedência mínima (min)" type="number" size="small" variant="outlined" value={form.minNoticeMinutes} onChange={(e) => setForm({ ...form, minNoticeMinutes: Number(e.target.value) })} />
          <TextField label="Janela máxima (dias)" type="number" size="small" variant="outlined" value={form.maxAdvanceDays} onChange={(e) => setForm({ ...form, maxAdvanceDays: Number(e.target.value) })} />
          <FormControlLabel control={<Checkbox checked={form.allowReschedule} onChange={(e) => setForm({ ...form, allowReschedule: e.target.checked })} />} label="Cliente remarca via link" />
          <FormControlLabel control={<Checkbox checked={form.autoConfirm} onChange={(e) => setForm({ ...form, autoConfirm: e.target.checked })} />} label="Auto-confirmar" />
          <Box display="flex" alignItems="center">
            <Button type="submit" variant="contained" color="primary">Criar Agenda</Button>
          </Box>
        </form>
      </Paper>

      <Paper style={{ overflowX: "auto" }}>
        <Table size="small">
          <TableHead>
            <TableRow>
              <TableCell>Agenda</TableCell>
              <TableCell>Unidade</TableCell>
              <TableCell>Link Público (Autoagendamento)</TableCell>
              <TableCell>Regras</TableCell>
              <TableCell align="right">Ações</TableCell>
            </TableRow>
          </TableHead>
          <TableBody>
            {calendars.map((c) => (
              <TableRow key={c.id}>
                <TableCell><strong>{c.name}</strong></TableCell>
                <TableCell>{c.unitName || "Matriz"}</TableCell>
                <TableCell>
                  <Button
                    size="small"
                    variant="outlined"
                    onClick={() => {
                      const url = c.publicBookingUrl || `${window.location.origin}/agenda/${c.slug}`;
                      navigator.clipboard?.writeText(url);
                      toast.info("Link de autoagendamento copiado!");
                    }}
                  >
                    Copiar /agenda/{c.slug}
                  </Button>
                </TableCell>
                <TableCell>
                  <Chip size="small" label={c.allowReschedule ? "Remarcação ON" : "Sem remarcação"} style={{ marginRight: 4 }} />
                  <Chip size="small" label={`Antec. ${c.minNoticeMinutes}m`} />
                </TableCell>
                <TableCell align="right">
                  <Button
                    size="small"
                    color="secondary"
                    onClick={async () => {
                      await phase4Service.deleteCalendar(c.id);
                      toast.success("Agenda removida.");
                      onRefresh();
                    }}
                  >
                    Excluir
                  </Button>
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </Paper>
    </Box>
  );
}
