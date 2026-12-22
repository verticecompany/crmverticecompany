import React, { useEffect, useRef, useState } from "react";
import {
  Box,
  Button,
  Chip,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  Divider,
  FormControlLabel,
  IconButton,
  MenuItem,
  Switch,
  Tab,
  Tabs,
  TextField,
  Typography,
} from "@material-ui/core";
import DeleteOutlineIcon from "@material-ui/icons/DeleteOutline";
import FlashOnIcon from "@material-ui/icons/FlashOn";
import PlayArrowIcon from "@material-ui/icons/PlayArrow";
import { toast } from "react-toastify";

import api from "../../services/api";

const TRIGGER_OPTIONS = [
  { value: "activity_completed", label: "Atividade finalizada" },
  { value: "ticket_closed", label: "Atendimento finalizado" },
  { value: "stage_entered", label: "Lead entrou na etapa" },
  { value: "time_in_stage", label: "Tempo parado na etapa" },
  { value: "time_without_activity", label: "Tempo sem atividade" },
  { value: "tag_added", label: "Tag adicionada" },
  { value: "message_keyword", label: "Palavras-chave na mensagem" },
  { value: "message_received", label: "Mensagem recebida do contato" },
  { value: "heat_score_reached", label: "Heat Score atinge valor" },
  { value: "cadence_ended", label: "Ao fim da cadência" },
  { value: "appointment_created", label: "Ao agendar (agendamento)" },
];

const ACTION_OPTIONS = [
  { value: "transfer_ticket_queue", label: "Mover ticket para fila / espera" },
  { value: "move_stage", label: "Mover lead para etapa do funil" },
  { value: "trigger_flow", label: "Disparar fluxo do FlowBuilder" },
  { value: "add_tag", label: "Aplicar tag no contato/ticket" },
  { value: "assign_responsible", label: "Atribuir responsável ao lead" },
];

const extractList = (payload, keys = []) => {
  if (Array.isArray(payload)) return payload;
  if (!payload || typeof payload !== "object") return [];
  for (const key of keys) {
    if (Array.isArray(payload[key])) return payload[key];
  }
  return [];
};

const CrmAutomationsDialog = ({ open, onClose }) => {
  const [tab, setTab] = useState(0);
  const [rules, setRules] = useState([]);
  const [logs, setLogs] = useState([]);
  const [settings, setSettings] = useState({
    autoCalculateHeatScore: true,
    heatScoreHighThreshold: 80,
    heatScoreLowThreshold: 30,
    sendInactivityAlerts: true,
    inactivityThresholdDays: 5,
    sendCloseDateAlerts: true,
    closeDateAlertDays: 3,
    sendSlaAlerts: true,
    sendHotLeadAlerts: true,
    sendOverdueActionAlerts: true,
    overdueActionHours: 24,
    syncNotesToOpportunityComments: true,
    alertNotifyOwner: true,
    alertNotifyPipelineManager: true,
    alertNotifyViaWhatsapp: false,
  });
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [runningNow, setRunningNow] = useState(false);
  const importInputRef = useRef(null);

  const [pipelines, setPipelines] = useState([]);
  const [queues, setQueues] = useState([]);
  const [flows, setFlows] = useState([]);
  const [tags, setTags] = useState([]);
  const [users, setUsers] = useState([]);

  const [name, setName] = useState("");
  const [triggerType, setTriggerType] = useState("activity_completed");
  const [actionType, setActionType] = useState("transfer_ticket_queue");

  const [triggerPipelineId, setTriggerPipelineId] = useState("");
  const [triggerStageKey, setTriggerStageKey] = useState("");
  const [triggerActivityType, setTriggerActivityType] = useState("");
  const [triggerQueueId, setTriggerQueueId] = useState("");
  const [triggerTagId, setTriggerTagId] = useState("");
  const [triggerKeywords, setTriggerKeywords] = useState("");
  const [triggerHeatScore, setTriggerHeatScore] = useState("80");
  const [triggerHours, setTriggerHours] = useState("24");
  const [triggerMinutes, setTriggerMinutes] = useState("");

  const [actionPipelineId, setActionPipelineId] = useState("");
  const [actionStageKey, setActionStageKey] = useState("");
  const [actionQueueId, setActionQueueId] = useState("");
  const [actionKeepUser, setActionKeepUser] = useState(false);
  const [actionFlowId, setActionFlowId] = useState("");
  const [actionTagId, setActionTagId] = useState("");
  const [actionResponsibleId, setActionResponsibleId] = useState("");

  const loadData = async () => {
    setLoading(true);
    try {
      const results = await Promise.allSettled([
        api.get("/crm-automations"),
        api.get("/lead-pipelines"),
        api.get("/queue"),
        api.get("/flowbuilder"),
        api.get("/tags/list"),
        api.get("/users/list"),
        api.get("/crm-automations/settings"),
        api.get("/crm-automations/logs"),
      ]);

      if (results[0].status === "fulfilled") {
        setRules(extractList(results[0].value.data, ["rules"]));
      }
      if (results[1].status === "fulfilled") {
        setPipelines(extractList(results[1].value.data, ["pipelines", "data"]));
      }
      if (results[2].status === "fulfilled") {
        setQueues(extractList(results[2].value.data, ["queues", "data"]));
      }
      if (results[3].status === "fulfilled") {
        setFlows(extractList(results[3].value.data, ["flows", "data"]));
      }
      if (results[4].status === "fulfilled") {
        setTags(extractList(results[4].value.data, ["tags", "data"]));
      }
      if (results[5].status === "fulfilled") {
        setUsers(extractList(results[5].value.data, ["users", "data"]));
      }
      if (results[6].status === "fulfilled" && results[6].value.data?.settings) {
        setSettings((prev) => ({ ...prev, ...results[6].value.data.settings }));
      }
      if (results[7].status === "fulfilled") {
        setLogs(extractList(results[7].value.data, ["logs"]));
      }
    } catch {
      toast.error("Não foi possível carregar as automações de CRM.");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (open) {
      loadData();
    }
  }, [open]);

  const selectedTriggerPipeline = pipelines.find(
    (p) => String(p.id) === String(triggerPipelineId)
  );
  const selectedActionPipeline = pipelines.find(
    (p) => String(p.id) === String(actionPipelineId)
  );

  const buildTriggerConfig = () => {
    const cfg = {};
    if (
      triggerType === "stage_entered" ||
      triggerType === "time_in_stage" ||
      triggerType === "time_without_activity"
    ) {
      if (triggerPipelineId) cfg.pipelineId = Number(triggerPipelineId);
      if (triggerStageKey) cfg.stageKey = triggerStageKey;
    }
    if (
      triggerType === "time_in_stage" ||
      triggerType === "time_without_activity"
    ) {
      if (Number(triggerMinutes) > 0) cfg.minutes = Number(triggerMinutes);
      else cfg.hours = Number(triggerHours) > 0 ? Number(triggerHours) : 24;
    }
    if (triggerType === "activity_completed" && triggerActivityType.trim()) {
      cfg.activityType = triggerActivityType.trim();
    }
    if (triggerType === "ticket_closed" && triggerQueueId) {
      cfg.queueId = Number(triggerQueueId);
    }
    if (triggerType === "tag_added" && triggerTagId) {
      cfg.tagId = Number(triggerTagId);
    }
    if (triggerType === "message_keyword" && triggerKeywords.trim()) {
      cfg.keywords = triggerKeywords
        .split(",")
        .map((k) => k.trim())
        .filter(Boolean);
    }
    if (triggerType === "heat_score_reached") {
      cfg.minScore = Number(triggerHeatScore) || 80;
    }
    return cfg;
  };

  const buildActionConfig = () => {
    const cfg = {};
    if (actionType === "transfer_ticket_queue") {
      if (actionQueueId) cfg.queueId = Number(actionQueueId);
      cfg.keepUser = Boolean(actionKeepUser);
    }
    if (actionType === "move_stage") {
      if (actionPipelineId) cfg.pipelineId = Number(actionPipelineId);
      if (actionStageKey) cfg.stageKey = actionStageKey;
    }
    if (actionType === "trigger_flow" && actionFlowId) {
      cfg.flowId = Number(actionFlowId);
    }
    if (actionType === "add_tag" && actionTagId) {
      cfg.tagId = Number(actionTagId);
    }
    if (actionType === "assign_responsible" && actionResponsibleId) {
      cfg.responsibleId = Number(actionResponsibleId);
    }
    return cfg;
  };

  const handleCreateRule = async () => {
    if (!name.trim()) {
      toast.warning("Informe um nome para a regra de automação.");
      return;
    }
    if (actionType === "transfer_ticket_queue" && !actionQueueId) {
      toast.warning("Selecione a fila de destino (ex.: Espera).");
      return;
    }
    if (actionType === "move_stage" && !actionStageKey) {
      toast.warning("Selecione a etapa de destino no funil.");
      return;
    }
    if (actionType === "trigger_flow" && !actionFlowId) {
      toast.warning("Selecione o fluxo do FlowBuilder.");
      return;
    }
    if (actionType === "add_tag" && !actionTagId) {
      toast.warning("Selecione a tag a ser aplicada.");
      return;
    }
    if (actionType === "assign_responsible" && !actionResponsibleId) {
      toast.warning("Selecione o responsável.");
      return;
    }

    setSaving(true);
    try {
      const { data } = await api.post("/crm-automations", {
        name: name.trim(),
        active: true,
        triggerType,
        triggerConfig: buildTriggerConfig(),
        actionType,
        actionConfig: buildActionConfig(),
      });
      const created = data?.rule || data;
      if (created?.id) {
        setRules((prev) => [created, ...prev]);
      } else {
        await loadData();
      }
      setName("");
      toast.success("Regra de automação CRM criada!");
    } catch (err) {
      toast.error(
        err?.response?.data?.error || "Erro ao salvar regra de automação."
      );
    } finally {
      setSaving(false);
    }
  };

  const handleToggleRule = async (rule) => {
    try {
      const { data } = await api.put(`/crm-automations/${rule.id}`, {
        active: !rule.active,
      });
      const updated = data?.rule || { ...rule, active: !rule.active };
      setRules((prev) => prev.map((r) => (r.id === rule.id ? updated : r)));
    } catch {
      toast.error("Não foi possível atualizar o status da regra.");
    }
  };

  const handleDeleteRule = async (ruleId) => {
    try {
      await api.delete(`/crm-automations/${ruleId}`);
      setRules((prev) => prev.filter((r) => r.id !== ruleId));
      toast.success("Regra removida.");
    } catch {
      toast.error("Não foi possível excluir a regra.");
    }
  };

  const handleRunNow = async () => {
    setRunningNow(true);
    try {
      const { data } = await api.post("/crm-automations/run-now");
      toast.success(
        `Processado: ${data?.rulesEvaluated ?? 0} regra(s) avaliada(s), ${data?.executedCount ?? 0} ação(ões) executada(s).`
      );
      await loadData();
    } catch {
      toast.error("Falha ao executar processamento manual.");
    } finally {
      setRunningNow(false);
    }
  };

  const handleSaveSettings = async () => {
    setSaving(true);
    try {
      await api.put("/crm-automations/settings", settings);
      toast.success("Configurações gerais de automação CRM salvas!");
    } catch {
      toast.error("Erro ao salvar configurações gerais.");
    } finally {
      setSaving(false);
    }
  };

  const handleExportRules = async () => {
    try {
      const { data } = await api.get("/crm-automations/export");
      const blob = new Blob([JSON.stringify(data, null, 2)], { type: "application/json" });
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = "crm-automations-vertice.json";
      a.click();
      URL.revokeObjectURL(url);
    } catch {
      toast.error("Erro ao exportar regras.");
    }
  };

  const handleImportRules = async (ev) => {
    const file = ev.target.files?.[0];
    if (!file) return;
    try {
      const txt = await file.text();
      const json = JSON.parse(txt);
      const { data } = await api.post("/crm-automations/import", json);
      toast.success(`${data?.importedCount || 0} regra(s) importada(s)!`);
      await loadData();
    } catch {
      toast.error("JSON inválido para importação.");
    } finally {
      ev.target.value = "";
    }
  };

  const describeRule = (rule) => {
    const tLabel =
      TRIGGER_OPTIONS.find((t) => t.value === rule.triggerType)?.label ||
      rule.triggerType;
    const aLabel =
      ACTION_OPTIONS.find((a) => a.value === rule.actionType)?.label ||
      rule.actionType;
    const qName =
      queues.find((q) => Number(q.id) === Number(rule.actionConfig?.queueId))
        ?.name || "";
    const fName =
      flows.find((f) => Number(f.id) === Number(rule.actionConfig?.flowId))
        ?.name || "";
    const suffix = qName
      ? ` (${qName})`
      : fName
      ? ` (${fName})`
      : rule.actionConfig?.stageKey
      ? ` (${rule.actionConfig.stageKey})`
      : "";
    return `${tLabel} -> ${aLabel}${suffix}`;
  };

  const activeCount = rules.filter((r) => r.active).length;

  return (
    <Dialog open={open} onClose={onClose} maxWidth="md" fullWidth>
      <DialogTitle>
        <Box display="flex" alignItems="center" justifyContent="space-between" flexWrap="wrap" style={{ gap: 8 }}>
          <Box display="flex" alignItems="center" style={{ gap: 8 }}>
            <FlashOnIcon style={{ color: "#111827" }} />
            <div>
              <Typography variant="subtitle1" style={{ fontWeight: 600 }}>
                Automações de CRM & Filas
              </Typography>
              <Typography variant="caption" color="textSecondary">
                {activeCount} de {rules.length} regra(s) ativa(s) • {logs.length} registro(s) recentes
              </Typography>
            </div>
          </Box>
          <Box display="flex" alignItems="center" style={{ gap: 6 }}>
            <input
              ref={importInputRef}
              type="file"
              accept=".json,application/json"
              style={{ display: "none" }}
              onChange={handleImportRules}
            />
            <Button
              size="small"
              variant="outlined"
              onClick={() => importInputRef.current?.click()}
              style={{ textTransform: "none" }}
            >
              Importar JSON
            </Button>
            <Button
              size="small"
              variant="outlined"
              onClick={handleExportRules}
              style={{ textTransform: "none" }}
            >
              Exportar
            </Button>
            <Button
              size="small"
              variant="contained"
              color="primary"
              disabled={runningNow}
              onClick={handleRunNow}
              startIcon={<PlayArrowIcon />}
              style={{ textTransform: "none" }}
            >
              {runningNow ? "Executando..." : "Executar Agora"}
            </Button>
          </Box>
        </Box>
      </DialogTitle>

      <Tabs
        value={tab}
        onChange={(_, v) => setTab(v)}
        indicatorColor="primary"
        textColor="primary"
        style={{ paddingLeft: 16, borderBottom: "1px solid #e5e7eb" }}
      >
        <Tab label="Regras de Movimentação" style={{ textTransform: "none" }} />
        <Tab label="Configurações Gerais" style={{ textTransform: "none" }} />
        <Tab label={`Logs de Execução (${logs.length})`} style={{ textTransform: "none" }} />
      </Tabs>

      <DialogContent dividers>
        {tab === 0 && (
          <>
            <Box
              p={2}
              mb={2}
              style={{
                backgroundColor: "#f9fafb",
                border: "1px solid #e5e7eb",
                borderRadius: 10,
              }}
            >
              <Typography variant="subtitle2" style={{ fontWeight: 600, marginBottom: 12 }}>
                Nova regra de automação
              </Typography>

              <Box display="grid" gridTemplateColumns="1fr" style={{ gap: 12 }}>
                <TextField
                  label="Nome da regra"
                  placeholder="Ex.: Atividade concluída -> Enviar para fila Espera"
                  variant="outlined"
                  size="small"
                  fullWidth
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                />

                <Box display="grid" style={{ gridTemplateColumns: "1fr 1fr", gap: 12 }}>
                  <TextField
                    select
                    label="Quando acontecer (Gatilho)"
                    variant="outlined"
                    size="small"
                    fullWidth
                    value={triggerType}
                    onChange={(e) => setTriggerType(e.target.value)}
                  >
                    {TRIGGER_OPTIONS.map((opt) => (
                      <MenuItem key={opt.value} value={opt.value}>
                        {opt.label}
                      </MenuItem>
                    ))}
                  </TextField>

                  <TextField
                    select
                    label="Executar (Ação)"
                    variant="outlined"
                    size="small"
                    fullWidth
                    value={actionType}
                    onChange={(e) => setActionType(e.target.value)}
                  >
                    {ACTION_OPTIONS.map((opt) => (
                      <MenuItem key={opt.value} value={opt.value}>
                        {opt.label}
                      </MenuItem>
                    ))}
                  </TextField>
                </Box>

                <Box display="grid" style={{ gridTemplateColumns: "1fr 1fr", gap: 12 }}>
                  <Box display="flex" flexDirection="column" style={{ gap: 8 }}>
                    {(triggerType === "stage_entered" ||
                      triggerType === "time_in_stage" ||
                      triggerType === "time_without_activity") && (
                      <>
                        <TextField
                          select
                          label="Funil (opcional)"
                          variant="outlined"
                          size="small"
                          value={triggerPipelineId}
                          onChange={(e) => {
                            setTriggerPipelineId(e.target.value);
                            setTriggerStageKey("");
                          }}
                        >
                          <MenuItem value="">Qualquer funil</MenuItem>
                          {pipelines.map((p) => (
                            <MenuItem key={p.id} value={String(p.id)}>
                              {p.name}
                            </MenuItem>
                          ))}
                        </TextField>
                        <TextField
                          select={Boolean(selectedTriggerPipeline?.stages?.length)}
                          label="Etapa do gatilho (opcional)"
                          variant="outlined"
                          size="small"
                          value={triggerStageKey}
                          onChange={(e) => setTriggerStageKey(e.target.value)}
                        >
                          {selectedTriggerPipeline?.stages?.length
                            ? [
                                <MenuItem key="_any" value="">
                                  Qualquer etapa
                                </MenuItem>,
                                ...selectedTriggerPipeline.stages.map((s) => (
                                  <MenuItem key={s.id || s.name} value={s.name}>
                                    {s.label || s.name}
                                  </MenuItem>
                                )),
                              ]
                            : null}
                        </TextField>
                      </>
                    )}

                    {(triggerType === "time_in_stage" ||
                      triggerType === "time_without_activity") && (
                      <Box display="flex" style={{ gap: 8 }}>
                        <TextField
                          type="number"
                          label="Horas sem ação"
                          variant="outlined"
                          size="small"
                          fullWidth
                          value={triggerHours}
                          onChange={(e) => setTriggerHours(e.target.value)}
                        />
                        <TextField
                          type="number"
                          label="Ou minutos"
                          variant="outlined"
                          size="small"
                          fullWidth
                          value={triggerMinutes}
                          onChange={(e) => setTriggerMinutes(e.target.value)}
                        />
                      </Box>
                    )}

                    {triggerType === "activity_completed" && (
                      <TextField
                        label="Tipo de atividade (opcional)"
                        placeholder="Ex.: Ligação, Follow-up, Reunião"
                        variant="outlined"
                        size="small"
                        value={triggerActivityType}
                        onChange={(e) => setTriggerActivityType(e.target.value)}
                      />
                    )}

                    {triggerType === "ticket_closed" && (
                      <TextField
                        select
                        label="Fila de origem (opcional)"
                        variant="outlined"
                        size="small"
                        value={triggerQueueId}
                        onChange={(e) => setTriggerQueueId(e.target.value)}
                      >
                        <MenuItem value="">Qualquer fila</MenuItem>
                        {queues.map((q) => (
                          <MenuItem key={q.id} value={String(q.id)}>
                            {q.name}
                          </MenuItem>
                        ))}
                      </TextField>
                    )}

                    {triggerType === "tag_added" && (
                      <TextField
                        select
                        label="Tag do gatilho (opcional)"
                        variant="outlined"
                        size="small"
                        value={triggerTagId}
                        onChange={(e) => setTriggerTagId(e.target.value)}
                      >
                        <MenuItem value="">Qualquer tag</MenuItem>
                        {tags.map((t) => (
                          <MenuItem key={t.id} value={String(t.id)}>
                            {t.name}
                          </MenuItem>
                        ))}
                      </TextField>
                    )}

                    {triggerType === "message_keyword" && (
                      <TextField
                        label="Palavras-chave (separadas por vírgula)"
                        placeholder="Ex.: orçamento, fechar, proposta"
                        variant="outlined"
                        size="small"
                        value={triggerKeywords}
                        onChange={(e) => setTriggerKeywords(e.target.value)}
                      />
                    )}

                    {triggerType === "heat_score_reached" && (
                      <TextField
                        type="number"
                        label="Heat Score mínimo"
                        variant="outlined"
                        size="small"
                        value={triggerHeatScore}
                        onChange={(e) => setTriggerHeatScore(e.target.value)}
                      />
                    )}
                  </Box>

                  <Box display="flex" flexDirection="column" style={{ gap: 8 }}>
                    {actionType === "transfer_ticket_queue" && (
                      <>
                        <TextField
                          select
                          label="Fila de destino (status Aguardando)"
                          variant="outlined"
                          size="small"
                          value={actionQueueId}
                          onChange={(e) => setActionQueueId(e.target.value)}
                        >
                          {queues.map((q) => (
                            <MenuItem key={q.id} value={String(q.id)}>
                              {q.name}
                            </MenuItem>
                          ))}
                        </TextField>
                        <FormControlLabel
                          control={
                            <Switch
                              size="small"
                              checked={actionKeepUser}
                              onChange={(e) => setActionKeepUser(e.target.checked)}
                              color="primary"
                            />
                          }
                          label={
                            <Typography variant="caption">
                              Manter atendente atual vinculado ao ticket
                            </Typography>
                          }
                        />
                      </>
                    )}

                    {actionType === "move_stage" && (
                      <>
                        <TextField
                          select
                          label="Funil de destino"
                          variant="outlined"
                          size="small"
                          value={actionPipelineId}
                          onChange={(e) => {
                            setActionPipelineId(e.target.value);
                            setActionStageKey("");
                          }}
                        >
                          <MenuItem value="">Manter funil atual</MenuItem>
                          {pipelines.map((p) => (
                            <MenuItem key={p.id} value={String(p.id)}>
                              {p.name}
                            </MenuItem>
                          ))}
                        </TextField>
                        <TextField
                          select={Boolean(selectedActionPipeline?.stages?.length)}
                          label="Etapa de destino"
                          variant="outlined"
                          size="small"
                          value={actionStageKey}
                          onChange={(e) => setActionStageKey(e.target.value)}
                        >
                          {(selectedActionPipeline?.stages || []).map((s) => (
                            <MenuItem key={s.id || s.name} value={s.name}>
                              {s.label || s.name}
                            </MenuItem>
                          ))}
                        </TextField>
                      </>
                    )}

                    {actionType === "trigger_flow" && (
                      <TextField
                        select
                        label="Fluxo do FlowBuilder"
                        variant="outlined"
                        size="small"
                        value={actionFlowId}
                        onChange={(e) => setActionFlowId(e.target.value)}
                      >
                        {flows.map((f) => (
                          <MenuItem key={f.id} value={String(f.id)}>
                            {f.name}
                          </MenuItem>
                        ))}
                      </TextField>
                    )}

                    {actionType === "add_tag" && (
                      <TextField
                        select
                        label="Tag a aplicar"
                        variant="outlined"
                        size="small"
                        value={actionTagId}
                        onChange={(e) => setActionTagId(e.target.value)}
                      >
                        {tags.map((t) => (
                          <MenuItem key={t.id} value={String(t.id)}>
                            {t.name}
                          </MenuItem>
                        ))}
                      </TextField>
                    )}

                    {actionType === "assign_responsible" && (
                      <TextField
                        select
                        label="Responsável"
                        variant="outlined"
                        size="small"
                        value={actionResponsibleId}
                        onChange={(e) => setActionResponsibleId(e.target.value)}
                      >
                        {users.map((u) => (
                          <MenuItem key={u.id} value={String(u.id)}>
                            {u.name}
                          </MenuItem>
                        ))}
                      </TextField>
                    )}
                  </Box>
                </Box>

                <Box display="flex" justifyContent="flex-end">
                  <Button
                    variant="contained"
                    color="primary"
                    size="small"
                    disabled={saving}
                    onClick={handleCreateRule}
                    style={{ textTransform: "none", borderRadius: 8 }}
                  >
                    {saving ? "Salvando..." : "Adicionar automação"}
                  </Button>
                </Box>
              </Box>
            </Box>

            <Divider style={{ margin: "12px 0" }} />

            <Typography variant="subtitle2" style={{ fontWeight: 600, marginBottom: 8 }}>
              Regras configuradas ({rules.length})
            </Typography>

            {loading ? (
              <Typography variant="body2" color="textSecondary">
                Carregando regras...
              </Typography>
            ) : rules.length === 0 ? (
              <Typography variant="body2" color="textSecondary">
                Nenhuma regra configurada ainda.
              </Typography>
            ) : (
              <Box display="flex" flexDirection="column" style={{ gap: 8 }}>
                {rules.map((rule) => (
                  <Box
                    key={rule.id}
                    display="flex"
                    alignItems="center"
                    justifyContent="space-between"
                    p={1.5}
                    style={{
                      border: "1px solid #e5e7eb",
                      borderRadius: 8,
                      backgroundColor: "#ffffff",
                    }}
                  >
                    <Box>
                      <Box display="flex" alignItems="center" style={{ gap: 8 }}>
                        <Typography variant="body2" style={{ fontWeight: 600 }}>
                          {rule.name}
                        </Typography>
                        <Chip
                          size="small"
                          label={rule.active ? "Ativa" : "Pausada"}
                          style={{
                            height: 20,
                            fontSize: 11,
                            backgroundColor: rule.active ? "#ecfdf5" : "#f3f4f6",
                            color: rule.active ? "#047857" : "#6b7280",
                          }}
                        />
                      </Box>
                      <Typography variant="caption" color="textSecondary">
                        {describeRule(rule)}
                      </Typography>
                    </Box>

                    <Box display="flex" alignItems="center" style={{ gap: 4 }}>
                      <Switch
                        size="small"
                        checked={Boolean(rule.active)}
                        onChange={() => handleToggleRule(rule)}
                        color="primary"
                      />
                      <IconButton
                        size="small"
                        onClick={() => handleDeleteRule(rule.id)}
                        title="Excluir regra"
                      >
                        <DeleteOutlineIcon fontSize="small" />
                      </IconButton>
                    </Box>
                  </Box>
                ))}
              </Box>
            )}
          </>
        )}

        {tab === 1 && (
          <Box display="flex" flexDirection="column" style={{ gap: 12 }}>
            <FormControlLabel
              control={
                <Switch
                  checked={Boolean(settings.autoCalculateHeatScore)}
                  onChange={(e) => setSettings({ ...settings, autoCalculateHeatScore: e.target.checked })}
                  color="primary"
                />
              }
              label="Cálculo automático de Heat Score do lead"
            />
            <Box display="flex" style={{ gap: 12 }}>
              <TextField
                type="number"
                size="small"
                variant="outlined"
                label="Limiar Lead Quente (Heat Score >=)"
                value={settings.heatScoreHighThreshold}
                onChange={(e) => setSettings({ ...settings, heatScoreHighThreshold: Number(e.target.value) })}
              />
              <TextField
                type="number"
                size="small"
                variant="outlined"
                label="Dias para alerta de inatividade"
                value={settings.inactivityThresholdDays}
                onChange={(e) => setSettings({ ...settings, inactivityThresholdDays: Number(e.target.value) })}
              />
              <TextField
                type="number"
                size="small"
                variant="outlined"
                label="Horas para SLA de ação atrasada"
                value={settings.overdueActionHours}
                onChange={(e) => setSettings({ ...settings, overdueActionHours: Number(e.target.value) })}
              />
            </Box>
            <Divider />
            <FormControlLabel
              control={
                <Switch
                  checked={Boolean(settings.syncNotesToOpportunityComments)}
                  onChange={(e) => setSettings({ ...settings, syncNotesToOpportunityComments: e.target.checked })}
                  color="primary"
                />
              }
              label="Sincronizar anotações do contato como resumo/comentário da oportunidade"
            />
            <FormControlLabel
              control={
                <Switch
                  checked={Boolean(settings.alertNotifyOwner)}
                  onChange={(e) => setSettings({ ...settings, alertNotifyOwner: e.target.checked })}
                  color="primary"
                />
              }
              label="Notificar responsável da oportunidade"
            />
            <FormControlLabel
              control={
                <Switch
                  checked={Boolean(settings.alertNotifyPipelineManager)}
                  onChange={(e) => setSettings({ ...settings, alertNotifyPipelineManager: e.target.checked })}
                  color="primary"
                />
              }
              label="Notificar gerente do pipeline"
            />
            <FormControlLabel
              control={
                <Switch
                  checked={Boolean(settings.alertNotifyViaWhatsapp)}
                  onChange={(e) => setSettings({ ...settings, alertNotifyViaWhatsapp: e.target.checked })}
                  color="primary"
                />
              }
              label="Enviar alertas críticos via WhatsApp"
            />
            <Box display="flex" justifyContent="flex-end">
              <Button
                variant="contained"
                color="primary"
                disabled={saving}
                onClick={handleSaveSettings}
                style={{ textTransform: "none" }}
              >
                {saving ? "Salvando..." : "Salvar configurações"}
              </Button>
            </Box>
          </Box>
        )}

        {tab === 2 && (
          <Box display="flex" flexDirection="column" style={{ gap: 8 }}>
            {logs.length === 0 ? (
              <Typography variant="body2" color="textSecondary">
                Nenhuma execução de regra CRM registrada ainda.
              </Typography>
            ) : (
              logs.map((log) => (
                <Box
                  key={log.id}
                  display="flex"
                  alignItems="center"
                  justifyContent="space-between"
                  p={1.2}
                  style={{ border: "1px solid #e5e7eb", borderRadius: 8 }}
                >
                  <div>
                    <Typography variant="body2" style={{ fontWeight: 600 }}>
                      {log.ruleName} ({log.triggerType} → {log.actionType})
                    </Typography>
                    <Typography variant="caption" color="textSecondary">
                      {log.detail ? `${log.detail} • ` : ""}
                      {log.timestamp ? new Date(log.timestamp).toLocaleString("pt-BR") : ""}
                    </Typography>
                  </div>
                  <Chip
                    size="small"
                    label={log.status === "error" ? "Erro" : "OK"}
                    style={{
                      backgroundColor: log.status === "error" ? "#fef2f2" : "#ecfdf5",
                      color: log.status === "error" ? "#dc2626" : "#047857",
                    }}
                  />
                </Box>
              ))
            )}
          </Box>
        )}
      </DialogContent>

      <DialogActions>
        <Button onClick={onClose} style={{ textTransform: "none" }}>
          Fechar
        </Button>
      </DialogActions>
    </Dialog>
  );
};

export default CrmAutomationsDialog;
