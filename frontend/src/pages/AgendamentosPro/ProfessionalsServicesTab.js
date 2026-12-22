import React, { useState } from "react";
import {
  Box,
  Button,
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

export default function ProfessionalsServicesTab({ calendars, professionals, services, onRefresh }) {
  const [profForm, setProfForm] = useState({ calendarId: "", name: "", specialty: "", phone: "", email: "" });
  const [srvForm, setSrvForm] = useState({
    calendarId: "",
    name: "",
    durationMinutes: 45,
    bufferBeforeMinutes: 0,
    bufferAfterMinutes: 15,
    price: 0
  });

  const handleSaveProf = async (e) => {
    e.preventDefault();
    try {
      await phase4Service.saveProfessional({
        ...profForm,
        calendarId: profForm.calendarId ? Number(profForm.calendarId) : calendars[0]?.id || null
      });
      toast.success("Profissional cadastrado!");
      setProfForm({ calendarId: "", name: "", specialty: "", phone: "", email: "" });
      onRefresh();
    } catch (err) {
      toast.error(err?.response?.data?.message || "Erro ao salvar profissional.");
    }
  };

  const handleSaveSrv = async (e) => {
    e.preventDefault();
    try {
      await phase4Service.saveService({
        ...srvForm,
        calendarId: srvForm.calendarId ? Number(srvForm.calendarId) : calendars[0]?.id || null
      });
      toast.success("Serviço cadastrado!");
      setSrvForm({ calendarId: "", name: "", durationMinutes: 45, bufferBeforeMinutes: 0, bufferAfterMinutes: 15, price: 0 });
      onRefresh();
    } catch (err) {
      toast.error(err?.response?.data?.message || "Erro ao salvar serviço.");
    }
  };

  return (
    <Box display="grid" style={{ gap: 16 }}>
      <Paper style={{ padding: 16 }}>
        <Typography variant="subtitle1" style={{ fontWeight: 700, marginBottom: 10 }}>
          Profissionais / Especialistas
        </Typography>
        <form onSubmit={handleSaveProf} style={{ display: "grid", gap: 10, gridTemplateColumns: "repeat(auto-fit, minmax(180px, 1fr))", marginBottom: 14 }}>
          <TextField select SelectProps={{ native: true }} size="small" variant="outlined" label="Agenda" value={profForm.calendarId} onChange={(e) => setProfForm({ ...profForm, calendarId: e.target.value })}>
            <option value="">Padrão</option>
            {calendars.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
          </TextField>
          <TextField label="Nome" size="small" variant="outlined" required value={profForm.name} onChange={(e) => setProfForm({ ...profForm, name: e.target.value })} />
          <TextField label="Especialidade" size="small" variant="outlined" value={profForm.specialty} onChange={(e) => setProfForm({ ...profForm, specialty: e.target.value })} />
          <TextField label="WhatsApp" size="small" variant="outlined" value={profForm.phone} onChange={(e) => setProfForm({ ...profForm, phone: e.target.value })} />
          <Button type="submit" variant="contained" color="primary">Adicionar</Button>
        </form>
        <Table size="small">
          <TableHead><TableRow><TableCell>Nome</TableCell><TableCell>Especialidade</TableCell><TableCell>Contato</TableCell><TableCell align="right">Ação</TableCell></TableRow></TableHead>
          <TableBody>
            {professionals.map((p) => (
              <TableRow key={p.id}>
                <TableCell>{p.name}</TableCell>
                <TableCell>{p.specialty || "—"}</TableCell>
                <TableCell>{p.phone || p.email || "—"}</TableCell>
                <TableCell align="right">
                  <Button size="small" color="secondary" onClick={async () => { await phase4Service.deleteProfessional(p.id); onRefresh(); }}>Excluir</Button>
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </Paper>

      <Paper style={{ padding: 16 }}>
        <Typography variant="subtitle1" style={{ fontWeight: 700, marginBottom: 10 }}>
          Serviços (Duração, Buffer e Preço)
        </Typography>
        <form onSubmit={handleSaveSrv} style={{ display: "grid", gap: 10, gridTemplateColumns: "repeat(auto-fit, minmax(160px, 1fr))", marginBottom: 14 }}>
          <TextField select SelectProps={{ native: true }} size="small" variant="outlined" label="Agenda" value={srvForm.calendarId} onChange={(e) => setSrvForm({ ...srvForm, calendarId: e.target.value })}>
            <option value="">Padrão</option>
            {calendars.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
          </TextField>
          <TextField label="Nome do Serviço" size="small" variant="outlined" required value={srvForm.name} onChange={(e) => setSrvForm({ ...srvForm, name: e.target.value })} />
          <TextField label="Duração (min)" type="number" size="small" variant="outlined" value={srvForm.durationMinutes} onChange={(e) => setSrvForm({ ...srvForm, durationMinutes: Number(e.target.value) })} />
          <TextField label="Buffer Pós (min)" type="number" size="small" variant="outlined" value={srvForm.bufferAfterMinutes} onChange={(e) => setSrvForm({ ...srvForm, bufferAfterMinutes: Number(e.target.value) })} />
          <TextField label="Preço (R$)" type="number" size="small" variant="outlined" value={srvForm.price} onChange={(e) => setSrvForm({ ...srvForm, price: Number(e.target.value) })} />
          <Button type="submit" variant="contained" color="primary">Adicionar</Button>
        </form>
        <Table size="small">
          <TableHead><TableRow><TableCell>Serviço</TableCell><TableCell>Duração</TableCell><TableCell>Buffer</TableCell><TableCell>Preço</TableCell><TableCell align="right">Ação</TableCell></TableRow></TableHead>
          <TableBody>
            {services.map((s) => (
              <TableRow key={s.id}>
                <TableCell>{s.name}</TableCell>
                <TableCell>{s.durationMinutes} min</TableCell>
                <TableCell>{s.bufferBeforeMinutes}m / {s.bufferAfterMinutes}m</TableCell>
                <TableCell>R$ {Number(s.price || 0).toFixed(2)}</TableCell>
                <TableCell align="right">
                  <Button size="small" color="secondary" onClick={async () => { await phase4Service.deleteService(s.id); onRefresh(); }}>Excluir</Button>
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </Paper>
    </Box>
  );
}
