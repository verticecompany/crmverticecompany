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
import { Edit2, Play, Plus, Trash2, UserPlus } from "lucide-react";
import crmProService from "../../services/crmProService";
import { toast } from "react-toastify";

const EMPTY_CADENCE = {
  name: "",
  active: true,
  pipelineId: "",
  stageKey: "",
  triggerNoReplyHours: 24,
  stopOnReply: true,
  dailyMaxSendsPerLead: 2,
  respectBusinessHours: true,
  steps: [
    { order: 0, delayHours: 4, channel: "whatsapp", subject: "", content: "Olá {{nome}}, conseguiu analisar nossa conversa?" },
    { order: 1, delayHours: 24, channel: "task", subject: "Ligar para {{nome}}", content: "Realizar contato telefônico de follow-up." }
  ]
};

export default function CadencesTab({ options }) {
  const [cadences, setCadences] = useState([]);
  const [enrollments, setEnrollments] = useState([]);
  const [open, setOpen] = useState(false);
  const [form, setForm] = useState(EMPTY_CADENCE);
  const [enrollTarget, setEnrollTarget] = useState(null);
  const [enrollLeadId, setEnrollLeadId] = useState("");

  const loadAll = async () => {
    try {
      const data = await crmProService.listCadences();
      setCadences(Array.isArray(data?.cadences) ? data.cadences : []);
      setEnrollments(Array.isArray(data?.enrollments) ? data.enrollments : []);
    } catch (err) {
      toast.error(err?.response?.data?.message || "Erro ao carregar cadências.");
    }
  };

  useEffect(() => {
    loadAll();
  }, []);

  const handleSave = async () => {
    try {
      await crmProService.saveCadence({
        ...form,
        pipelineId: form.pipelineId || null
      });
      toast.success("Cadência de follow-up salva!");
      setOpen(false);
      loadAll();
    } catch (err) {
      toast.error(err?.response?.data?.message || "Erro ao salvar cadência.");
    }
  };

  const handleRunNow = async () => {
    try {
      const res = await crmProService.runCadencesNow();
      toast.success(`Processadas ${res.processed} inscrições: ${res.executed} enviadas, ${res.stopped} encerradas por resposta.`);
      loadAll();
    } catch {
      toast.error("Erro ao executar etapas pendentes.");
    }
  };

  const addStep = () => {
    setForm((prev) => ({
      ...prev,
      steps: [
        ...prev.steps,
        { order: prev.steps.length, delayHours: 24, channel: "whatsapp", subject: "", content: "" }
      ]
    }));
  };

  return (
    <Box p={2} display="flex" flexDirection="column" gridGap={18}>
      <Paper variant="outlined" style={{ padding: 16, borderRadius: 12 }}>
        <Box display="flex" justifyContent="space-between" alignItems="center" mb={2} flexWrap="wrap" gridGap={10}>
          <Box>
            <Typography variant="h6" style={{ fontWeight: 700 }}>
              Cadências de Follow-up (Multi-etapa com Stop-on-Reply e Anti-Spam)
            </Typography>
            <Typography variant="body2" color="textSecondary">
              Disparo por etapa/tempo sem resposta com passos de WhatsApp, Tarefa, Ligação e E-mail.
            </Typography>
          </Box>
          <Box display="flex" gridGap={8}>
            <Button variant="outlined" startIcon={<Play size={15} />} onClick={handleRunNow}>
              Executar Pendentes
            </Button>
            <Button
              variant="contained"
              color="primary"
              startIcon={<Plus size={15} />}
              onClick={() => {
                setForm(EMPTY_CADENCE);
                setOpen(true);
              }}
            >
              Nova Cadência
            </Button>
          </Box>
        </Box>

        <TableContainer>
          <Table size="small">
            <TableHead>
              <TableRow>
                <TableCell>Nome</TableCell>
                <TableCell>Gatilho (Etapa / Espera)</TableCell>
                <TableCell align="center">Etapas</TableCell>
                <TableCell>Regras Anti-Spam</TableCell>
                <TableCell>Status</TableCell>
                <TableCell align="right">Ações</TableCell>
              </TableRow>
            </TableHead>
            <TableBody>
              {cadences.length === 0 ? (
                <TableRow><TableCell colSpan={6} align="center">Nenhuma cadência criada.</TableCell></TableRow>
              ) : (
                cadences.map((c) => (
                  <TableRow key={c.id}>
                    <TableCell style={{ fontWeight: 600 }}>{c.name}</TableCell>
                    <TableCell>{c.stageKey || "Qualquer etapa"} ({c.triggerNoReplyHours}h)</TableCell>
                    <TableCell align="center">{(c.steps || []).length}</TableCell>
                    <TableCell>
                      Máx {c.dailyMaxSendsPerLead}/dia • {c.stopOnReply ? "Para ao responder" : "Contínua"}
                    </TableCell>
                    <TableCell><Chip size="small" label={c.active ? "Ativa" : "Inativa"} color={c.active ? "primary" : "default"} /></TableCell>
                    <TableCell align="right">
                      <IconButton size="small" title="Inscrever Oportunidade" onClick={() => { setEnrollTarget(c); setEnrollLeadId(options?.leads?.[0]?.id || ""); }}>
                        <UserPlus size={15} />
                      </IconButton>
                      <IconButton size="small" onClick={() => { setForm({ ...EMPTY_CADENCE, ...c, pipelineId: c.pipelineId || "" }); setOpen(true); }}>
                        <Edit2 size={15} />
                      </IconButton>
                      <IconButton size="small" onClick={async () => { await crmProService.deleteCadence(c.id); loadAll(); }}>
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

      <Paper variant="outlined" style={{ padding: 16, borderRadius: 12 }}>
        <Typography variant="h6" style={{ fontWeight: 700, marginBottom: 10 }}>
          Inscrições em Cadência ({enrollments.length})
        </Typography>
        <TableContainer>
          <Table size="small">
            <TableHead>
              <TableRow>
                <TableCell>Cadência</TableCell>
                <TableCell>Oportunidade / Contato</TableCell>
                <TableCell>Etapa Atual</TableCell>
                <TableCell>Status</TableCell>
                <TableCell>Próxima Execução</TableCell>
              </TableRow>
            </TableHead>
            <TableBody>
              {enrollments.map((enr) => (
                <TableRow key={enr.id}>
                  <TableCell>{enr.cadence?.name || `#${enr.cadenceId}`}</TableCell>
                  <TableCell>{enr.leadSale?.name || enr.contact?.name || "—"}</TableCell>
                  <TableCell>Passo #{Number(enr.currentStepIndex) + 1}</TableCell>
                  <TableCell><Chip size="small" label={enr.status} color={enr.status === "active" ? "primary" : "default"} /></TableCell>
                  <TableCell>{enr.nextRunAt ? new Date(enr.nextRunAt).toLocaleString("pt-BR") : enr.stopReason || "—"}</TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </TableContainer>
      </Paper>

      <Dialog open={open} onClose={() => setOpen(false)} maxWidth="md" fullWidth>
        <DialogTitle>{form.id ? "Editar Cadência" : "Nova Cadência de Follow-up"}</DialogTitle>
        <DialogContent dividers>
          <Grid container spacing={2} style={{ marginBottom: 14 }}>
            <Grid item xs={12} sm={6}>
              <TextField label="Nome da Cadência *" fullWidth size="small" variant="outlined" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} />
            </Grid>
            <Grid item xs={12} sm={3}>
              <TextField select label="Pipeline gatilho" fullWidth size="small" variant="outlined" value={form.pipelineId || ""} onChange={(e) => setForm({ ...form, pipelineId: e.target.value })}>
                <MenuItem value="">Qualquer pipeline</MenuItem>
                {(options?.pipelines || []).map((p) => (
                  <MenuItem key={p.id} value={p.id}>{p.name}</MenuItem>
                ))}
              </TextField>
            </Grid>
            <Grid item xs={12} sm={3}>
              <TextField label="Etapa gatilho (opcional)" fullWidth size="small" variant="outlined" value={form.stageKey || ""} onChange={(e) => setForm({ ...form, stageKey: e.target.value })} />
            </Grid>
            <Grid item xs={6} sm={3}>
              <TextField type="number" label="Limite diário/lead" fullWidth size="small" variant="outlined" value={form.dailyMaxSendsPerLead} onChange={(e) => setForm({ ...form, dailyMaxSendsPerLead: Number(e.target.value || 1) })} />
            </Grid>
            <Grid item xs={6} sm={3}>
              <FormControlLabel control={<Switch color="primary" checked={Boolean(form.stopOnReply)} onChange={(e) => setForm({ ...form, stopOnReply: e.target.checked })} />} label="Parar ao responder" />
            </Grid>
            <Grid item xs={6} sm={3}>
              <FormControlLabel control={<Switch color="primary" checked={Boolean(form.respectBusinessHours)} onChange={(e) => setForm({ ...form, respectBusinessHours: e.target.checked })} />} label="Horário comercial" />
            </Grid>
            <Grid item xs={6} sm={3}>
              <FormControlLabel control={<Switch color="primary" checked={Boolean(form.active)} onChange={(e) => setForm({ ...form, active: e.target.checked })} />} label="Ativa" />
            </Grid>
          </Grid>

          <Box display="flex" justifyContent="space-between" alignItems="center" mb={1}>
            <Typography variant="subtitle2" style={{ fontWeight: 700 }}>Etapas da Sequência</Typography>
            <Button size="small" variant="outlined" onClick={addStep}>+ Adicionar Etapa</Button>
          </Box>
          <Box display="flex" flexDirection="column" gridGap={10}>
            {(form.steps || []).map((st, idx) => (
              <Paper key={idx} variant="outlined" style={{ padding: 10 }}>
                <Grid container spacing={1.5} alignItems="center">
                  <Grid item xs={6} sm={3}>
                    <TextField
                      select
                      label="Canal / Ação"
                      fullWidth
                      size="small"
                      variant="outlined"
                      value={st.channel}
                      onChange={(e) => {
                        const next = [...form.steps];
                        next[idx] = { ...next[idx], channel: e.target.value };
                        setForm({ ...form, steps: next });
                      }}
                    >
                      <MenuItem value="whatsapp">Mensagem WhatsApp</MenuItem>
                      <MenuItem value="task">Criar Tarefa</MenuItem>
                      <MenuItem value="call">Agendar Ligação</MenuItem>
                      <MenuItem value="email">Enviar E-mail</MenuItem>
                    </TextField>
                  </Grid>
                  <Grid item xs={6} sm={3}>
                    <TextField
                      type="number"
                      label="Atraso (horas)"
                      fullWidth
                      size="small"
                      variant="outlined"
                      value={st.delayHours}
                      onChange={(e) => {
                        const next = [...form.steps];
                        next[idx] = { ...next[idx], delayHours: Number(e.target.value || 1) };
                        setForm({ ...form, steps: next });
                      }}
                    />
                  </Grid>
                  <Grid item xs={10} sm={5}>
                    <TextField
                      label="Assunto / Título (opcional)"
                      fullWidth
                      size="small"
                      variant="outlined"
                      value={st.subject || ""}
                      onChange={(e) => {
                        const next = [...form.steps];
                        next[idx] = { ...next[idx], subject: e.target.value };
                        setForm({ ...form, steps: next });
                      }}
                    />
                  </Grid>
                  <Grid item xs={2} sm={1}>
                    <IconButton size="small" onClick={() => setForm((p) => ({ ...p, steps: p.steps.filter((_, i) => i !== idx) }))}>
                      <Trash2 size={15} />
                    </IconButton>
                  </Grid>
                  <Grid item xs={12}>
                    <TextField
                      label="Conteúdo / Roteiro (suporta {{nome}}, {{empresa}}, {{valor}})"
                      fullWidth
                      multiline
                      rows={2}
                      size="small"
                      variant="outlined"
                      value={st.content || ""}
                      onChange={(e) => {
                        const next = [...form.steps];
                        next[idx] = { ...next[idx], content: e.target.value };
                        setForm({ ...form, steps: next });
                      }}
                    />
                  </Grid>
                </Grid>
              </Paper>
            ))}
          </Box>
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setOpen(false)}>Cancelar</Button>
          <Button variant="contained" color="primary" onClick={handleSave}>Salvar Cadência</Button>
        </DialogActions>
      </Dialog>

      <Dialog open={Boolean(enrollTarget)} onClose={() => setEnrollTarget(null)} maxWidth="xs" fullWidth>
        <DialogTitle>Inscrever Oportunidade na Cadência</DialogTitle>
        <DialogContent dividers>
          <TextField
            select
            label="Oportunidade"
            fullWidth
            size="small"
            variant="outlined"
            value={enrollLeadId}
            onChange={(e) => setEnrollLeadId(e.target.value)}
          >
            {(options?.leads || []).map((l) => (
              <MenuItem key={l.id} value={l.id}>{l.name}</MenuItem>
            ))}
          </TextField>
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setEnrollTarget(null)}>Cancelar</Button>
          <Button
            variant="contained"
            color="primary"
            onClick={async () => {
              const lead = (options?.leads || []).find((l) => Number(l.id) === Number(enrollLeadId));
              await crmProService.enrollCadence(enrollTarget.id, {
                leadSaleId: lead?.id,
                contactId: lead?.contactId
              });
              toast.success("Oportunidade inscrita na cadência!");
              setEnrollTarget(null);
              loadAll();
            }}
          >
            Inscrever
          </Button>
        </DialogActions>
      </Dialog>
    </Box>
  );
}
