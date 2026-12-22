import React, { useEffect, useState } from "react";
import {
  Box,
  Button,
  Chip,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  FormControlLabel,
  Grid,
  IconButton,
  Paper,
  Switch,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableRow,
  TextField,
  Typography
} from "@material-ui/core";
import { Edit2, Play, Plus, Trash2 } from "lucide-react";
import crmProService from "../../services/crmProService";
import { toast } from "react-toastify";

const EMPTY_REC = {
  name: "",
  active: true,
  inactivityDays: 7,
  tagsCsv: "",
  dailyLimit: 50,
  respectWindow24h: true,
  messageTemplate: "Olá {{nome}}, passando para saber se ainda precisa de ajuda com seu atendimento ({{protocolo}})."
};

export default function RecoveryCampaignsTab() {
  const [campaigns, setCampaigns] = useState([]);
  const [open, setOpen] = useState(false);
  const [form, setForm] = useState(EMPTY_REC);

  const loadAll = async () => {
    try {
      const data = await crmProService.listRecovery();
      setCampaigns(Array.isArray(data) ? data : []);
    } catch (err) {
      toast.error(err?.response?.data?.message || "Erro ao carregar campanhas de recuperação.");
    }
  };

  useEffect(() => {
    loadAll();
  }, []);

  const handleSave = async () => {
    try {
      await crmProService.saveRecovery({
        ...form,
        tagNames: String(form.tagsCsv || "")
          .split(",")
          .map((s) => s.trim())
          .filter(Boolean)
      });
      toast.success("Campanha de recuperação salva!");
      setOpen(false);
      loadAll();
    } catch (err) {
      toast.error(err?.response?.data?.message || "Erro ao salvar campanha.");
    }
  };

  const handleRun = async (id) => {
    try {
      const res = await crmProService.runRecovery(id);
      toast.success(`Executada: ${res.sentCount} enviadas (${res.matchedCount} elegíveis, ${res.skipped24h} bloqueadas fora da janela 24h).`);
      loadAll();
    } catch (err) {
      toast.error(err?.response?.data?.message || "Erro ao executar campanha.");
    }
  };

  return (
    <Box p={2}>
      <Paper variant="outlined" style={{ padding: 16, borderRadius: 12 }}>
        <Box display="flex" justifyContent="space-between" alignItems="center" mb={2} flexWrap="wrap" gridGap={10}>
          <Box>
            <Typography variant="h6" style={{ fontWeight: 700 }}>
              Recuperação de Conversas Paradas
            </Typography>
            <Typography variant="body2" color="textSecondary">
              Reative atendimentos parados há X dias com filtro de etiqueta/departamento, limite diário e proteção janela 24h Meta.
            </Typography>
          </Box>
          <Button variant="contained" color="primary" startIcon={<Plus size={15} />} onClick={() => { setForm(EMPTY_REC); setOpen(true); }}>
            Nova Recuperação
          </Button>
        </Box>

        <TableContainer>
          <Table size="small">
            <TableHead>
              <TableRow>
                <TableCell>Campanha</TableCell>
                <TableCell align="center">Inatividade</TableCell>
                <TableCell align="center">Limite / Dia</TableCell>
                <TableCell align="center">Total Enviadas</TableCell>
                <TableCell>Janela 24h</TableCell>
                <TableCell align="right">Ações</TableCell>
              </TableRow>
            </TableHead>
            <TableBody>
              {campaigns.length === 0 ? (
                <TableRow><TableCell colSpan={6} align="center">Nenhuma campanha configurada.</TableCell></TableRow>
              ) : (
                campaigns.map((c) => (
                  <TableRow key={c.id}>
                    <TableCell style={{ fontWeight: 600 }}>{c.name}</TableCell>
                    <TableCell align="center">{c.inactivityDays} dias</TableCell>
                    <TableCell align="center">{c.sendsToday || 0} / {c.dailyLimit}</TableCell>
                    <TableCell align="center"><Chip size="small" label={c.totalSent || 0} color="primary" /></TableCell>
                    <TableCell>{c.respectWindow24h ? "Respeita 24h" : "Ignora"}</TableCell>
                    <TableCell align="right">
                      <Button size="small" variant="outlined" color="primary" startIcon={<Play size={14} />} onClick={() => handleRun(c.id)} style={{ marginRight: 6 }}>
                        Disparar Agora
                      </Button>
                      <IconButton size="small" onClick={() => { setForm({ ...EMPTY_REC, ...c, tagsCsv: (c.tagNames || []).join(", ") }); setOpen(true); }}>
                        <Edit2 size={15} />
                      </IconButton>
                      <IconButton size="small" onClick={async () => { await crmProService.deleteRecovery(c.id); loadAll(); }}>
                        <Trash2 size={15} />
                      </IconButton>
                    </TableCell>
                  </TableRow>
                ))
              )}
            </TableBody>
          </Table>
        </TableContainer>
      </Paper>

      <Dialog open={open} onClose={() => setOpen(false)} maxWidth="sm" fullWidth>
        <DialogTitle>{form.id ? "Editar Recuperação" : "Nova Campanha de Recuperação"}</DialogTitle>
        <DialogContent dividers>
          <Grid container spacing={2}>
            <Grid item xs={12}>
              <TextField label="Nome *" fullWidth size="small" variant="outlined" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} />
            </Grid>
            <Grid item xs={6}>
              <TextField type="number" label="Parado há quantos dias" fullWidth size="small" variant="outlined" value={form.inactivityDays} onChange={(e) => setForm({ ...form, inactivityDays: Number(e.target.value || 1) })} />
            </Grid>
            <Grid item xs={6}>
              <TextField type="number" label="Limite diário de envios" fullWidth size="small" variant="outlined" value={form.dailyLimit} onChange={(e) => setForm({ ...form, dailyLimit: Number(e.target.value || 10) })} />
            </Grid>
            <Grid item xs={12}>
              <TextField label="Etiquetas (separadas por vírgula, opcional)" fullWidth size="small" variant="outlined" value={form.tagsCsv} onChange={(e) => setForm({ ...form, tagsCsv: e.target.value })} />
            </Grid>
            <Grid item xs={12}>
              <FormControlLabel control={<Switch color="primary" checked={Boolean(form.respectWindow24h)} onChange={(e) => setForm({ ...form, respectWindow24h: e.target.checked })} />} label="Respeitar janela 24h na Meta API Oficial" />
            </Grid>
            <Grid item xs={12}>
              <TextField label="Mensagem (suporta {{nome}}, {{protocolo}})" fullWidth multiline rows={3} size="small" variant="outlined" value={form.messageTemplate} onChange={(e) => setForm({ ...form, messageTemplate: e.target.value })} />
            </Grid>
          </Grid>
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setOpen(false)}>Cancelar</Button>
          <Button variant="contained" color="primary" onClick={handleSave}>Salvar</Button>
        </DialogActions>
      </Dialog>
    </Box>
  );
}
