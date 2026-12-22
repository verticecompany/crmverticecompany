import React, { useEffect, useState } from "react";
import {
  Box,
  Button,
  Chip,
  LinearProgress,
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

export default function WarmupTab({ whatsapps }) {
  const [plans, setPlans] = useState([]);
  const [form, setForm] = useState({
    whatsappId: "",
    name: "",
    totalDays: 21,
    startDailyTarget: 15,
    dailyIncrement: 15,
    maxDailyLimit: 300
  });

  const load = async () => {
    try {
      const res = await phase4Service.listWarmupPlans();
      setPlans(Array.isArray(res) ? res : []);
    } catch {
      toast.error("Erro ao carregar planos de aquecimento.");
    }
  };

  useEffect(() => {
    load();
  }, []);

  const handleCreate = async (e) => {
    e.preventDefault();
    try {
      await phase4Service.saveWarmupPlan({
        ...form,
        whatsappId: Number(form.whatsappId || whatsapps[0]?.id)
      });
      toast.success("Plano de aquecimento criado!");
      setForm((prev) => ({ ...prev, name: "" }));
      load();
    } catch (err) {
      toast.error(err?.response?.data?.message || "Erro ao criar plano.");
    }
  };

  return (
    <Box display="grid" style={{ gap: 16 }}>
      <Paper style={{ padding: 16 }}>
        <Typography variant="subtitle1" style={{ fontWeight: 700, marginBottom: 10 }}>
          Novo Plano de Aquecimento de Chip
        </Typography>
        <form onSubmit={handleCreate} style={{ display: "grid", gap: 10, gridTemplateColumns: "repeat(auto-fit, minmax(165px, 1fr))" }}>
          <TextField select SelectProps={{ native: true }} size="small" variant="outlined" label="Instância" value={form.whatsappId} onChange={(e) => setForm({ ...form, whatsappId: e.target.value })}>
            <option value="">Selecionar</option>
            {whatsapps.map((w) => <option key={w.id} value={w.id}>{w.name}</option>)}
          </TextField>
          <TextField label="Nome do Plano" size="small" variant="outlined" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} />
          <TextField label="Dias totais" type="number" size="small" variant="outlined" value={form.totalDays} onChange={(e) => setForm({ ...form, totalDays: Number(e.target.value) })} />
          <TextField label="Meta Dia 1" type="number" size="small" variant="outlined" value={form.startDailyTarget} onChange={(e) => setForm({ ...form, startDailyTarget: Number(e.target.value) })} />
          <TextField label="Incremento/dia" type="number" size="small" variant="outlined" value={form.dailyIncrement} onChange={(e) => setForm({ ...form, dailyIncrement: Number(e.target.value) })} />
          <TextField label="Teto diário" type="number" size="small" variant="outlined" value={form.maxDailyLimit} onChange={(e) => setForm({ ...form, maxDailyLimit: Number(e.target.value) })} />
          <Button type="submit" variant="contained" color="primary">Iniciar Aquecimento</Button>
        </form>
      </Paper>

      <Paper style={{ overflowX: "auto" }}>
        <Table size="small">
          <TableHead>
            <TableRow>
              <TableCell>Plano / Instância</TableCell>
              <TableCell>Dia Atual</TableCell>
              <TableCell>Meta Hoje</TableCell>
              <TableCell>Progresso Diário</TableCell>
              <TableCell>Status</TableCell>
              <TableCell align="right">Ações</TableCell>
            </TableRow>
          </TableHead>
          <TableBody>
            {plans.map((p) => (
              <TableRow key={p.id}>
                <TableCell>
                  <strong>{p.name}</strong>
                  <Typography variant="caption" display="block" color="textSecondary">
                    {p.whatsapp?.name || `ID #${p.whatsappId}`}
                  </Typography>
                </TableCell>
                <TableCell>Dia {p.currentDay} / {p.totalDays}</TableCell>
                <TableCell>{p.sentToday} / {p.targetToday} envios</TableCell>
                <TableCell style={{ minWidth: 160 }}>
                  <LinearProgress variant="determinate" value={Number(p.progressPct || 0)} style={{ height: 8, borderRadius: 4 }} />
                </TableCell>
                <TableCell><Chip size="small" label={p.status} /></TableCell>
                <TableCell align="right">
                  <Button
                    size="small"
                    variant="outlined"
                    onClick={async () => {
                      await phase4Service.recordWarmupCycle(p.id, { sentDelta: 5, receivedDelta: 3 });
                      toast.success("Ciclo (+5 envios / +3 respostas) registrado!");
                      load();
                    }}
                    style={{ marginRight: 6 }}
                  >
                    +Ciclo
                  </Button>
                  <Button
                    size="small"
                    variant="contained"
                    color="primary"
                    onClick={async () => {
                      await phase4Service.recordWarmupCycle(p.id, { advanceDay: true });
                      toast.success("Avançado para o próximo dia de aquecimento!");
                      load();
                    }}
                  >
                    Avançar Dia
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
