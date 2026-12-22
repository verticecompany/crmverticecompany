import React, { useEffect, useState } from "react";
import {
  Box,
  Button,
  Card,
  CardContent,
  Checkbox,
  Chip,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  FormControlLabel,
  Grid,
  IconButton,
  MenuItem,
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
import { Edit2, Plus, Trash2 } from "lucide-react";
import conversasProService from "../../services/conversasProService";
import api from "../../services/api";
import { toast } from "react-toastify";

const formatSec = (sec) => {
  const s = Number(sec || 0);
  if (!s) return "0s";
  if (s < 60) return `${s}s`;
  const m = Math.floor(s / 60);
  if (m < 60) return `${m}m`;
  return `${Math.floor(m / 60)}h ${m % 60}m`;
};

const EMPTY_SLA = {
  name: "",
  queueId: "",
  priority: "medium",
  firstResponseMinutes: 15,
  resolutionMinutes: 240,
  businessHoursOnly: true,
  businessHours: { start: "08:00", end: "18:00", days: [1, 2, 3, 4, 5] },
  active: true
};

export default function SupervisionSlaTab() {
  const [supervision, setSupervision] = useState(null);
  const [policies, setPolicies] = useState([]);
  const [queues, setQueues] = useState([]);
  const [journey, setJourney] = useState({ summary: [], logs: [] });
  const [calls, setCalls] = useState([]);
  const [slaModalOpen, setSlaModalOpen] = useState(false);
  const [slaForm, setSlaForm] = useState(EMPTY_SLA);
  const [callModal, setCallModal] = useState(null);
  const [transcriptionInput, setTranscriptionInput] = useState("");

  const loadAll = async () => {
    try {
      const [sup, pol, qRes, jRes, cRes] = await Promise.all([
        conversasProService.getSupervision(),
        conversasProService.listSlaPolicies(),
        api.get("/queue"),
        conversasProService.getJourneyReport(),
        conversasProService.listCalls()
      ]);
      setSupervision(sup || {});
      setPolicies(Array.isArray(pol) ? pol : []);
      setQueues(Array.isArray(qRes?.data) ? qRes.data : []);
      setJourney(jRes || { summary: [], logs: [] });
      setCalls(Array.isArray(cRes) ? cRes : []);
    } catch (err) {
      toast.error(err?.response?.data?.message || "Erro ao carregar dados de supervisão.");
    }
  };

  useEffect(() => {
    loadAll();
  }, []);

  const handleSaveSla = async () => {
    try {
      await conversasProService.saveSlaPolicy({
        ...slaForm,
        queueId: slaForm.queueId || null
      });
      toast.success("Política de SLA salva!");
      setSlaModalOpen(false);
      loadAll();
    } catch (err) {
      toast.error(err?.response?.data?.message || "Erro ao salvar política de SLA.");
    }
  };

  const handleTranscribeCall = async () => {
    if (!callModal) return;
    try {
      await conversasProService.transcribeCall(callModal.id, { transcription: transcriptionInput });
      toast.success("Transcrição de chamada salva!");
      setCallModal(null);
      loadAll();
    } catch {
      toast.error("Erro ao transcrever chamada.");
    }
  };

  const sentiments = supervision?.sentimentCounts || {};

  return (
    <Box p={2} display="flex" flexDirection="column" gridGap={18}>
      {/* Métricas de Supervisão */}
      <Grid container spacing={2}>
        <Grid item xs={6} sm={4} md={2}>
          <Card variant="outlined" style={{ borderRadius: 12 }}>
            <CardContent style={{ padding: 14 }}>
              <Typography variant="caption" color="textSecondary">Média 1ª Resposta</Typography>
              <Typography variant="h5" style={{ fontWeight: 700 }}>{formatSec(supervision?.avgFirstResponseSeconds)}</Typography>
            </CardContent>
          </Card>
        </Grid>
        <Grid item xs={6} sm={4} md={2}>
          <Card variant="outlined" style={{ borderRadius: 12 }}>
            <CardContent style={{ padding: 14 }}>
              <Typography variant="caption" color="textSecondary">Média Resolução</Typography>
              <Typography variant="h5" style={{ fontWeight: 700 }}>{formatSec(supervision?.avgResolutionSeconds)}</Typography>
            </CardContent>
          </Card>
        </Grid>
        <Grid item xs={6} sm={4} md={2}>
          <Card variant="outlined" style={{ borderRadius: 12 }}>
            <CardContent style={{ padding: 14 }}>
              <Typography variant="caption" color="textSecondary">Espera IA → Humano</Typography>
              <Typography variant="h5" style={{ fontWeight: 700 }}>{formatSec(supervision?.avgAiToHumanWaitSeconds)}</Typography>
            </CardContent>
          </Card>
        </Grid>
        <Grid item xs={6} sm={4} md={2}>
          <Card variant="outlined" style={{ borderRadius: 12 }}>
            <CardContent style={{ padding: 14 }}>
              <Typography variant="caption" color="textSecondary">Conformidade SLA</Typography>
              <Typography variant="h5" style={{ fontWeight: 700 }}>{supervision?.slaComplianceRate ?? 100}%</Typography>
            </CardContent>
          </Card>
        </Grid>
        <Grid item xs={12} sm={8} md={4}>
          <Card variant="outlined" style={{ borderRadius: 12 }}>
            <CardContent style={{ padding: 14 }}>
              <Typography variant="caption" color="textSecondary">Sentimento dos Atendimentos (30d)</Typography>
              <Box display="flex" gridGap={8} mt={1}>
                <Chip size="small" color="primary" label={`Positivo: ${sentiments.positive ?? 0}`} />
                <Chip size="small" label={`Neutro: ${sentiments.neutral ?? 0}`} />
                <Chip size="small" color="secondary" label={`Negativo: ${sentiments.negative ?? 0}`} />
              </Box>
            </CardContent>
          </Card>
        </Grid>
      </Grid>

      {/* Políticas de SLA */}
      <Paper variant="outlined" style={{ padding: 16, borderRadius: 12 }}>
        <Box display="flex" justifyContent="space-between" alignItems="center" mb={1.5}>
          <Box>
            <Typography variant="h6" style={{ fontWeight: 700 }}>
              Políticas de SLA (Metas por Departamento, Prioridade e Horário Comercial)
            </Typography>
          </Box>
          <Button
            variant="contained"
            color="primary"
            startIcon={<Plus size={15} />}
            onClick={() => {
              setSlaForm(EMPTY_SLA);
              setSlaModalOpen(true);
            }}
          >
            Nova Política SLA
          </Button>
        </Box>
        <TableContainer>
          <Table size="small">
            <TableHead>
              <TableRow>
                <TableCell>Nome</TableCell>
                <TableCell>Departamento</TableCell>
                <TableCell>Prioridade</TableCell>
                <TableCell align="center">1ª Resposta</TableCell>
                <TableCell align="center">Resolução</TableCell>
                <TableCell>Horário Comercial</TableCell>
                <TableCell align="right">Ações</TableCell>
              </TableRow>
            </TableHead>
            <TableBody>
              {policies.length === 0 ? (
                <TableRow>
                  <TableCell colSpan={7} align="center">Nenhuma política configurada (padrão: 15m / 240m).</TableCell>
                </TableRow>
              ) : (
                policies.map((p) => (
                  <TableRow key={p.id}>
                    <TableCell style={{ fontWeight: 600 }}>{p.name}</TableCell>
                    <TableCell>{p.queue?.name || "Todos os departamentos"}</TableCell>
                    <TableCell><Chip size="small" label={p.priority} /></TableCell>
                    <TableCell align="center">{p.firstResponseMinutes} min</TableCell>
                    <TableCell align="center">{p.resolutionMinutes} min</TableCell>
                    <TableCell>
                      {p.businessHoursOnly
                        ? `${p.businessHours?.start || "08:00"}–${p.businessHours?.end || "18:00"}`
                        : "24/7"}
                    </TableCell>
                    <TableCell align="right">
                      <IconButton
                        size="small"
                        onClick={() => {
                          setSlaForm({ ...EMPTY_SLA, ...p, queueId: p.queueId || "" });
                          setSlaModalOpen(true);
                        }}
                      >
                        <Edit2 size={15} />
                      </IconButton>
                      <IconButton
                        size="small"
                        onClick={async () => {
                          await conversasProService.deleteSlaPolicy(p.id);
                          loadAll();
                        }}
                      >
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

      {/* Jornada dos Atendentes */}
      <Paper variant="outlined" style={{ padding: 16, borderRadius: 12 }}>
        <Typography variant="h6" style={{ fontWeight: 700, marginBottom: 10 }}>
          Jornada dos Atendentes (Últimos 7 dias — minutos por status)
        </Typography>
        <TableContainer>
          <Table size="small">
            <TableHead>
              <TableRow>
                <TableCell>Atendente</TableCell>
                <TableCell align="center">Disponível</TableCell>
                <TableCell align="center">Ausente</TableCell>
                <TableCell align="center">Ocupado</TableCell>
                <TableCell align="center">Reunião</TableCell>
                <TableCell align="center">Pausa</TableCell>
                <TableCell align="center">Offline</TableCell>
              </TableRow>
            </TableHead>
            <TableBody>
              {(journey?.summary || []).length === 0 ? (
                <TableRow>
                  <TableCell colSpan={7} align="center">Nenhuma transição de presença registrada ainda.</TableCell>
                </TableRow>
              ) : (
                journey.summary.map((row) => (
                  <TableRow key={row.userId}>
                    <TableCell style={{ fontWeight: 600 }}>{row.name}</TableCell>
                    <TableCell align="center">{row.availableMinutes}m</TableCell>
                    <TableCell align="center">{row.awayMinutes}m</TableCell>
                    <TableCell align="center">{row.busyMinutes}m</TableCell>
                    <TableCell align="center">{row.meetingMinutes}m</TableCell>
                    <TableCell align="center">{row.pausedMinutes}m</TableCell>
                    <TableCell align="center">{row.offlineMinutes}m</TableCell>
                  </TableRow>
                ))
              )}
            </TableBody>
          </Table>
        </TableContainer>
      </Paper>

      {/* Chamadas de Voz com Gravação & Transcrição */}
      <Paper variant="outlined" style={{ padding: 16, borderRadius: 12 }}>
        <Typography variant="h6" style={{ fontWeight: 700, marginBottom: 10 }}>
          Chamadas de Voz — Gravações & Transcrições ({calls.length})
        </Typography>
        <TableContainer>
          <Table size="small">
            <TableHead>
              <TableRow>
                <TableCell>Data</TableCell>
                <TableCell>Contato / Telefone</TableCell>
                <TableCell>Atendente</TableCell>
                <TableCell>Gravação</TableCell>
                <TableCell>Transcrição</TableCell>
                <TableCell align="right">Ação</TableCell>
              </TableRow>
            </TableHead>
            <TableBody>
              {calls.length === 0 ? (
                <TableRow>
                  <TableCell colSpan={6} align="center">Nenhuma chamada registrada.</TableCell>
                </TableRow>
              ) : (
                calls.map((c) => (
                  <TableRow key={c.id}>
                    <TableCell>{new Date(c.createdAt).toLocaleString("pt-BR")}</TableCell>
                    <TableCell>{c.name || "—"} ({c.phone_to})</TableCell>
                    <TableCell>{c.user?.name || `Usuário #${c.user_id}`}</TableCell>
                    <TableCell>
                      {c.url ? <audio controls src={c.url} style={{ height: 28, maxWidth: 200 }} /> : "Sem gravação"}
                    </TableCell>
                    <TableCell>{c.transcription ? c.transcription.slice(0, 90) : "Pendente"}</TableCell>
                    <TableCell align="right">
                      <Button
                        size="small"
                        variant="outlined"
                        onClick={() => {
                          setCallModal(c);
                          setTranscriptionInput(c.transcription || "");
                        }}
                      >
                        Transcrever
                      </Button>
                    </TableCell>
                  </TableRow>
                ))
              )}
            </TableBody>
          </Table>
        </TableContainer>
      </Paper>

      <Dialog open={slaModalOpen} onClose={() => setSlaModalOpen(false)} maxWidth="sm" fullWidth>
        <DialogTitle>{slaForm.id ? "Editar Política de SLA" : "Nova Política de SLA"}</DialogTitle>
        <DialogContent dividers>
          <Grid container spacing={2}>
            <Grid item xs={12}>
              <TextField
                label="Nome da Política *"
                fullWidth
                size="small"
                variant="outlined"
                value={slaForm.name}
                onChange={(e) => setSlaForm({ ...slaForm, name: e.target.value })}
              />
            </Grid>
            <Grid item xs={12} sm={6}>
              <TextField
                select
                label="Departamento / Fila"
                fullWidth
                size="small"
                variant="outlined"
                value={slaForm.queueId || ""}
                onChange={(e) => setSlaForm({ ...slaForm, queueId: e.target.value })}
              >
                <MenuItem value="">Todos os departamentos</MenuItem>
                {queues.map((q) => (
                  <MenuItem key={q.id} value={q.id}>{q.name}</MenuItem>
                ))}
              </TextField>
            </Grid>
            <Grid item xs={12} sm={6}>
              <TextField
                select
                label="Prioridade"
                fullWidth
                size="small"
                variant="outlined"
                value={slaForm.priority}
                onChange={(e) => setSlaForm({ ...slaForm, priority: e.target.value })}
              >
                <MenuItem value="low">Baixa</MenuItem>
                <MenuItem value="medium">Média</MenuItem>
                <MenuItem value="high">Alta</MenuItem>
                <MenuItem value="urgent">Urgente</MenuItem>
              </TextField>
            </Grid>
            <Grid item xs={12} sm={6}>
              <TextField
                type="number"
                label="Meta 1ª Resposta (minutos)"
                fullWidth
                size="small"
                variant="outlined"
                value={slaForm.firstResponseMinutes}
                onChange={(e) => setSlaForm({ ...slaForm, firstResponseMinutes: Number(e.target.value || 15) })}
              />
            </Grid>
            <Grid item xs={12} sm={6}>
              <TextField
                type="number"
                label="Meta Resolução (minutos)"
                fullWidth
                size="small"
                variant="outlined"
                value={slaForm.resolutionMinutes}
                onChange={(e) => setSlaForm({ ...slaForm, resolutionMinutes: Number(e.target.value || 240) })}
              />
            </Grid>
            <Grid item xs={12} sm={4}>
              <FormControlLabel
                control={
                  <Switch
                    color="primary"
                    checked={Boolean(slaForm.businessHoursOnly)}
                    onChange={(e) => setSlaForm({ ...slaForm, businessHoursOnly: e.target.checked })}
                  />
                }
                label="Apenas horário comercial"
              />
            </Grid>
            <Grid item xs={6} sm={4}>
              <TextField
                type="time"
                label="Início expediente"
                fullWidth
                size="small"
                variant="outlined"
                InputLabelProps={{ shrink: true }}
                value={slaForm.businessHours?.start || "08:00"}
                onChange={(e) =>
                  setSlaForm({
                    ...slaForm,
                    businessHours: { ...(slaForm.businessHours || {}), start: e.target.value }
                  })
                }
              />
            </Grid>
            <Grid item xs={6} sm={4}>
              <TextField
                type="time"
                label="Fim expediente"
                fullWidth
                size="small"
                variant="outlined"
                InputLabelProps={{ shrink: true }}
                value={slaForm.businessHours?.end || "18:00"}
                onChange={(e) =>
                  setSlaForm({
                    ...slaForm,
                    businessHours: { ...(slaForm.businessHours || {}), end: e.target.value }
                  })
                }
              />
            </Grid>
          </Grid>
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setSlaModalOpen(false)}>Cancelar</Button>
          <Button variant="contained" color="primary" onClick={handleSaveSla}>Salvar Política</Button>
        </DialogActions>
      </Dialog>

      <Dialog open={Boolean(callModal)} onClose={() => setCallModal(null)} maxWidth="sm" fullWidth>
        <DialogTitle>Transcrição da Chamada</DialogTitle>
        <DialogContent dividers>
          <TextField
            label="Transcrição"
            fullWidth
            multiline
            rows={5}
            variant="outlined"
            value={transcriptionInput}
            onChange={(e) => setTranscriptionInput(e.target.value)}
            helperText="Edite ou confirme para gerar transcrição/resumo automático da chamada."
          />
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setCallModal(null)}>Cancelar</Button>
          <Button variant="contained" color="primary" onClick={handleTranscribeCall}>Salvar Transcrição</Button>
        </DialogActions>
      </Dialog>
    </Box>
  );
}
