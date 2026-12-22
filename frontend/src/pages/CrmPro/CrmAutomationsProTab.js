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
import { Edit2, Play, Plus, Trash2 } from "lucide-react";
import crmProService from "../../services/crmProService";
import { toast } from "react-toastify";

const TRIGGERS = [
  { value: "stage_entered", label: "Entrou na Etapa" },
  { value: "time_in_stage", label: "Tempo Parado na Etapa" },
  { value: "won", label: "Oportunidade Ganha" },
  { value: "lost", label: "Oportunidade Perdida" },
  { value: "field_changed", label: "Campo Alterado" },
  { value: "activity_completed", label: "Atividade Concluída" }
];

const ACTIONS = [
  { value: "create_task", label: "Criar Tarefa / Follow-up" },
  { value: "send_message", label: "Enviar Mensagem WhatsApp" },
  { value: "add_tag", label: "Aplicar Etiqueta" },
  { value: "move_stage", label: "Mover de Etapa" },
  { value: "assign_responsible", label: "Atribuir Responsável" },
  { value: "trigger_webhook", label: "Disparar Webhook HTTP" },
  { value: "enroll_cadence", label: "Inscrever em Cadência" }
];

const EMPTY_RULE = {
  name: "",
  active: true,
  triggerType: "stage_entered",
  triggerConfig: { stageKey: "", hours: 24, fieldName: "value" },
  actionType: "create_task",
  actionConfig: { title: "Follow-up automático", message: "", url: "", stageKey: "", tagId: "", responsibleId: "", cadenceId: "" }
};

export default function CrmAutomationsProTab({ options }) {
  const [rules, setRules] = useState([]);
  const [cadences, setCadences] = useState([]);
  const [open, setOpen] = useState(false);
  const [form, setForm] = useState(EMPTY_RULE);

  const loadAll = async () => {
    try {
      const [rList, cRes] = await Promise.all([
        crmProService.listAutomations(),
        crmProService.listCadences()
      ]);
      setRules(Array.isArray(rList) ? rList : []);
      setCadences(Array.isArray(cRes?.cadences) ? cRes.cadences : []);
    } catch (err) {
      toast.error(err?.response?.data?.message || "Erro ao carregar automações CRM.");
    }
  };

  useEffect(() => {
    loadAll();
  }, []);

  const handleSave = async () => {
    try {
      await crmProService.saveAutomation(form);
      toast.success("Regra de automação CRM salva!");
      setOpen(false);
      loadAll();
    } catch (err) {
      toast.error(err?.response?.data?.message || "Erro ao salvar automação.");
    }
  };

  const handleRunTimed = async () => {
    try {
      const res = await crmProService.runTimedAutomations();
      toast.success(`Avaliadas ${res.rulesEvaluated} regras por tempo parado: ${res.executedCount} execuções.`);
    } catch {
      toast.error("Erro ao executar regras temporizadas.");
    }
  };

  return (
    <Box p={2}>
      <Paper variant="outlined" style={{ padding: 16, borderRadius: 12 }}>
        <Box display="flex" justifyContent="space-between" alignItems="center" mb={2} flexWrap="wrap" gridGap={10}>
          <Box>
            <Typography variant="h6" style={{ fontWeight: 700 }}>
              Automações CRM Completas (Gatilho → Ação)
            </Typography>
            <Typography variant="body2" color="textSecondary">
              Regras por etapa, tempo parado, ganho/perdido ou campo alterado executando tarefas, mensagens, tags, webhook e cadências.
            </Typography>
          </Box>
          <Box display="flex" gridGap={8}>
            <Button variant="outlined" startIcon={<Play size={15} />} onClick={handleRunTimed}>
              Executar Tempo Parado
            </Button>
            <Button variant="contained" color="primary" startIcon={<Plus size={15} />} onClick={() => { setForm(EMPTY_RULE); setOpen(true); }}>
              Nova Automação
            </Button>
          </Box>
        </Box>

        <TableContainer>
          <Table size="small">
            <TableHead>
              <TableRow>
                <TableCell>Regra</TableCell>
                <TableCell>Gatilho</TableCell>
                <TableCell>Ação</TableCell>
                <TableCell>Status</TableCell>
                <TableCell align="right">Ações</TableCell>
              </TableRow>
            </TableHead>
            <TableBody>
              {rules.length === 0 ? (
                <TableRow><TableCell colSpan={5} align="center">Nenhuma regra cadastrada.</TableCell></TableRow>
              ) : (
                rules.map((r) => (
                  <TableRow key={r.id}>
                    <TableCell style={{ fontWeight: 600 }}>{r.name}</TableCell>
                    <TableCell>{TRIGGERS.find((t) => t.value === r.triggerType)?.label || r.triggerType}</TableCell>
                    <TableCell>{ACTIONS.find((a) => a.value === r.actionType)?.label || r.actionType}</TableCell>
                    <TableCell><Chip size="small" label={r.active ? "Ativa" : "Inativa"} color={r.active ? "primary" : "default"} /></TableCell>
                    <TableCell align="right">
                      <IconButton size="small" onClick={() => { setForm({ ...EMPTY_RULE, ...r }); setOpen(true); }}><Edit2 size={15} /></IconButton>
                      <IconButton size="small" onClick={async () => { await crmProService.deleteAutomation(r.id); loadAll(); }}><Trash2 size={15} /></IconButton>
                    </TableCell>
                  </TableRow>
                ))
              )}
            </TableBody>
          </Table>
        </TableContainer>
      </Paper>

      <Dialog open={open} onClose={() => setOpen(false)} maxWidth="sm" fullWidth>
        <DialogTitle>{form.id ? "Editar Regra CRM" : "Nova Regra CRM"}</DialogTitle>
        <DialogContent dividers>
          <Grid container spacing={2}>
            <Grid item xs={12} sm={8}>
              <TextField label="Nome da Regra *" fullWidth size="small" variant="outlined" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} />
            </Grid>
            <Grid item xs={12} sm={4}>
              <FormControlLabel control={<Switch color="primary" checked={Boolean(form.active)} onChange={(e) => setForm({ ...form, active: e.target.checked })} />} label="Ativa" />
            </Grid>
            <Grid item xs={12} sm={6}>
              <TextField select label="Gatilho" fullWidth size="small" variant="outlined" value={form.triggerType} onChange={(e) => setForm({ ...form, triggerType: e.target.value })}>
                {TRIGGERS.map((t) => (<MenuItem key={t.value} value={t.value}>{t.label}</MenuItem>))}
              </TextField>
            </Grid>
            <Grid item xs={12} sm={6}>
              <TextField select label="Ação" fullWidth size="small" variant="outlined" value={form.actionType} onChange={(e) => setForm({ ...form, actionType: e.target.value })}>
                {ACTIONS.map((a) => (<MenuItem key={a.value} value={a.value}>{a.label}</MenuItem>))}
              </TextField>
            </Grid>

            {(form.triggerType === "stage_entered" || form.triggerType === "time_in_stage") && (
              <Grid item xs={12} sm={6}>
                <TextField
                  label="Etapa (status)"
                  fullWidth
                  size="small"
                  variant="outlined"
                  value={form.triggerConfig?.stageKey || ""}
                  onChange={(e) => setForm({ ...form, triggerConfig: { ...form.triggerConfig, stageKey: e.target.value } })}
                />
              </Grid>
            )}
            {form.triggerType === "time_in_stage" && (
              <Grid item xs={12} sm={6}>
                <TextField
                  type="number"
                  label="Horas parado"
                  fullWidth
                  size="small"
                  variant="outlined"
                  value={form.triggerConfig?.hours || 24}
                  onChange={(e) => setForm({ ...form, triggerConfig: { ...form.triggerConfig, hours: Number(e.target.value || 1) } })}
                />
              </Grid>
            )}
            {form.triggerType === "field_changed" && (
              <Grid item xs={12}>
                <TextField
                  select
                  label="Campo monitorado"
                  fullWidth
                  size="small"
                  variant="outlined"
                  value={form.triggerConfig?.fieldName || "value"}
                  onChange={(e) => setForm({ ...form, triggerConfig: { ...form.triggerConfig, fieldName: e.target.value } })}
                >
                  <MenuItem value="value">Valor</MenuItem>
                  <MenuItem value="responsibleId">Responsável</MenuItem>
                  <MenuItem value="expectedCloseDate">Previsão de Fechamento</MenuItem>
                  <MenuItem value="lossReason">Motivo de Perda</MenuItem>
                </TextField>
              </Grid>
            )}

            {form.actionType === "create_task" && (
              <Grid item xs={12}>
                <TextField
                  label="Título da Tarefa"
                  fullWidth
                  size="small"
                  variant="outlined"
                  value={form.actionConfig?.title || ""}
                  onChange={(e) => setForm({ ...form, actionConfig: { ...form.actionConfig, title: e.target.value } })}
                />
              </Grid>
            )}
            {form.actionType === "send_message" && (
              <Grid item xs={12}>
                <TextField
                  label="Mensagem WhatsApp ({{nome}}, {{valor}})"
                  fullWidth
                  multiline
                  rows={2}
                  size="small"
                  variant="outlined"
                  value={form.actionConfig?.message || ""}
                  onChange={(e) => setForm({ ...form, actionConfig: { ...form.actionConfig, message: e.target.value } })}
                />
              </Grid>
            )}
            {form.actionType === "trigger_webhook" && (
              <Grid item xs={12}>
                <TextField
                  label="URL do Webhook"
                  fullWidth
                  size="small"
                  variant="outlined"
                  value={form.actionConfig?.url || ""}
                  onChange={(e) => setForm({ ...form, actionConfig: { ...form.actionConfig, url: e.target.value } })}
                />
              </Grid>
            )}
            {form.actionType === "enroll_cadence" && (
              <Grid item xs={12}>
                <TextField
                  select
                  label="Cadência destino"
                  fullWidth
                  size="small"
                  variant="outlined"
                  value={form.actionConfig?.cadenceId || ""}
                  onChange={(e) => setForm({ ...form, actionConfig: { ...form.actionConfig, cadenceId: e.target.value } })}
                >
                  {cadences.map((c) => (<MenuItem key={c.id} value={c.id}>{c.name}</MenuItem>))}
                </TextField>
              </Grid>
            )}
            {form.actionType === "move_stage" && (
              <Grid item xs={12}>
                <TextField
                  label="Mover para etapa (status)"
                  fullWidth
                  size="small"
                  variant="outlined"
                  value={form.actionConfig?.stageKey || ""}
                  onChange={(e) => setForm({ ...form, actionConfig: { ...form.actionConfig, stageKey: e.target.value } })}
                />
              </Grid>
            )}
            {form.actionType === "assign_responsible" && (
              <Grid item xs={12}>
                <TextField
                  select
                  label="Novo responsável"
                  fullWidth
                  size="small"
                  variant="outlined"
                  value={form.actionConfig?.responsibleId || ""}
                  onChange={(e) => setForm({ ...form, actionConfig: { ...form.actionConfig, responsibleId: e.target.value } })}
                >
                  {(options?.users || []).map((u) => (<MenuItem key={u.id} value={u.id}>{u.name}</MenuItem>))}
                </TextField>
              </Grid>
            )}
            {form.actionType === "add_tag" && (
              <Grid item xs={12}>
                <TextField
                  select
                  label="Etiqueta"
                  fullWidth
                  size="small"
                  variant="outlined"
                  value={form.actionConfig?.tagId || ""}
                  onChange={(e) => setForm({ ...form, actionConfig: { ...form.actionConfig, tagId: e.target.value } })}
                >
                  {(options?.tags || []).map((t) => (<MenuItem key={t.id} value={t.id}>{t.name}</MenuItem>))}
                </TextField>
              </Grid>
            )}
          </Grid>
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setOpen(false)}>Cancelar</Button>
          <Button variant="contained" color="primary" onClick={handleSave}>Salvar Regra</Button>
        </DialogActions>
      </Dialog>
    </Box>
  );
}
