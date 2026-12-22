import React, { useEffect, useState } from "react";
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
  TextField,
  Typography,
} from "@material-ui/core";
import DeleteOutlineIcon from "@material-ui/icons/DeleteOutline";
import FlashOnIcon from "@material-ui/icons/FlashOn";
import { toast } from "react-toastify";

import api from "../../services/api";

const TRIGGER_OPTIONS = [
  { value: "activity_completed", label: "Atividade finalizada" },
  { value: "ticket_closed", label: "Atendimento finalizado" },
  { value: "stage_entered", label: "Lead entrou na etapa" },
  { value: "time_in_stage", label: "Tempo parado na etapa" },
  { value: "time_without_activity", label: "Tempo sem atividade" },
  { value: "tag_added", label: "Tag adicionada" },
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
  const [rules, setRules] = useState([]);
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);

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
    } catch (err) {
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
    } catch (err) {
      toast.error("Não foi possível atualizar o status da regra.");
    }
  };

  const handleDeleteRule = async (ruleId) => {
    try {
      await api.delete(`/crm-automations/${ruleId}`);
      setRules((prev) => prev.filter((r) => r.id !== ruleId));
      toast.success("Regra removida.");
    } catch (err) {
      toast.error("Não foi possível excluir a regra.");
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

  return (
    <Dialog open={open} onClose={onClose} maxWidth="md" fullWidth>
      <DialogTitle>
        <Box display="flex" alignItems="center" style={{ gap: 8 }}>
          <FlashOnIcon style={{ color: "#111827" }} />
          <div>
            <Typography variant="subtitle1" style={{ fontWeight: 600 }}>
              Automações de CRM & Filas
            </Typography>
            <Typography variant="caption" color="textSecondary">
              Configure regras automáticas para etapas, atividades finalizadas,
              tickets encerrados e movimentação para fila de espera.
            </Typography>
          </div>
        </Box>
      </DialogTitle>

      <DialogContent dividers>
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

            <Box
              display="grid"
              style={{
                gridTemplateColumns: "1fr 1fr",
                gap: 12,
              }}
            >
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

            <Box
              display="grid"
              style={{
                gridTemplateColumns: "1fr 1fr",
                gap: 12,
              }}
            >
              {/* Parâmetros do Gatilho */}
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
                      {selectedTriggerPipeline?.stages?.length ? (
                        [
                          <MenuItem key="_any" value="">
                            Qualquer etapa
                          </MenuItem>,
                          ...selectedTriggerPipeline.stages.map((s) => (
                            <MenuItem key={s.id || s.name} value={s.name}>
                              {s.label || s.name}
                            </MenuItem>
                          )),
                        ]
                      ) : null}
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
                    placeholder="Ex.: Ligação, Follow-up, Reunião (vazio = qualquer)"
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
              </Box>

              {/* Parâmetros da Ação */}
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
            Nenhuma regra configurada ainda. Crie uma acima (ex.: quando uma
            atividade for concluída, enviar o atendimento para a fila Espera).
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
