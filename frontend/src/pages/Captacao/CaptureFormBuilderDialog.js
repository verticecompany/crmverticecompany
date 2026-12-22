import React, { useEffect, useState } from "react";
import {
  Box,
  Button,
  Checkbox,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  Divider,
  FormControlLabel,
  Grid,
  IconButton,
  MenuItem,
  Paper,
  Select,
  Switch,
  Tab,
  Tabs,
  TextField,
  Typography,
  Chip
} from "@material-ui/core";
import { ArrowDown, ArrowUp, Plus, Trash2 } from "lucide-react";

const FIELD_TYPES = [
  { value: "text", label: "Texto" },
  { value: "email", label: "E-mail" },
  { value: "phone", label: "Telefone (WhatsApp)" },
  { value: "select", label: "Seleção única (Select)" },
  { value: "multiselect", label: "Múltipla escolha" },
  { value: "checkbox", label: "Checkbox (Sim/Não)" },
  { value: "date", label: "Data" },
  { value: "upload", label: "Upload de arquivo" }
];

const TARGET_MAPPINGS = [
  { value: "contact.name", label: "Nome do Contato" },
  { value: "contact.number", label: "Telefone / WhatsApp" },
  { value: "contact.email", label: "E-mail do Contato" },
  { value: "lead.companyName", label: "Empresa (Oportunidade)" },
  { value: "lead.value", label: "Valor (R$)" },
  { value: "custom", label: "Campo Personalizado" }
];

const DEFAULT_FIELDS = [
  {
    fieldKey: "name",
    label: "Nome completo",
    fieldType: "text",
    placeholder: "Digite seu nome",
    required: true,
    validationRegex: "",
    options: [],
    mapTarget: "contact.name",
    sortOrder: 0
  },
  {
    fieldKey: "phone",
    label: "WhatsApp",
    fieldType: "phone",
    placeholder: "(11) 99999-9999",
    required: true,
    validationRegex: "",
    options: [],
    mapTarget: "contact.number",
    sortOrder: 1
  },
  {
    fieldKey: "email",
    label: "E-mail",
    fieldType: "email",
    placeholder: "voce@empresa.com",
    required: false,
    validationRegex: "",
    options: [],
    mapTarget: "contact.email",
    sortOrder: 2
  }
];

function createEmptyFormState(options) {
  const defaultPipeline = options?.pipelines?.[0];
  return {
    name: "",
    slug: "",
    active: true,
    title: "",
    subtitle: "",
    buttonText: "Enviar",
    primaryColor: "#1976d2",
    backgroundColor: "#f4f6f8",
    logoUrl: "",
    thankYouMessage: "Recebemos seus dados! Nossa equipe falará com você em instantes.",
    redirectUrl: "",
    pipelineId: defaultPipeline?.id || "",
    stageKey: "new",
    origin: "",
    tagNames: [],
    distributionMode: "queue",
    responsibleUserId: "",
    queueId: options?.queues?.[0]?.id || "",
    roundRobinUserIds: [],
    minQualifyScore: 0,
    disqualifyAction: "contact_only",
    whatsappId: options?.whatsapps?.[0]?.id || "",
    flowId: "",
    promptId: "",
    welcomeMessage: "Olá {{name}}, recebemos seu contato! Em instantes um especialista te atende.",
    welcomeTemplateName: "",
    notifyUserIds: [],
    notifyChannels: ["internal_chat"],
    webhookUrl: "",
    webhookMethod: "POST",
    webhookHeaders: "",
    capiPixelId: "",
    fields: DEFAULT_FIELDS
  };
}

export default function CaptureFormBuilderDialog({ open, form, options, onClose, onSave }) {
  const [tab, setTab] = useState(0);
  const [state, setState] = useState(() => createEmptyFormState(options));
  const [tagsInput, setTagsInput] = useState("");
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!open) return;
    setTab(0);
    if (form) {
      setState({
        ...createEmptyFormState(options),
        ...form,
        pipelineId: form.pipelineId || "",
        responsibleUserId: form.responsibleUserId || "",
        queueId: form.queueId || "",
        whatsappId: form.whatsappId || "",
        flowId: form.flowId || "",
        promptId: form.promptId || "",
        roundRobinUserIds: Array.isArray(form.roundRobinUserIds) ? form.roundRobinUserIds : [],
        notifyUserIds: Array.isArray(form.notifyUserIds) ? form.notifyUserIds : [],
        notifyChannels: Array.isArray(form.notifyChannels) ? form.notifyChannels : [],
        tagNames: Array.isArray(form.tagNames) ? form.tagNames : [],
        webhookHeaders: form.webhookHeaders ? JSON.stringify(form.webhookHeaders, null, 2) : "",
        fields:
          Array.isArray(form.fields) && form.fields.length > 0
            ? form.fields.map((f, idx) => ({
                ...f,
                options: Array.isArray(f.options) ? f.options : [],
                sortOrder: f.sortOrder ?? idx
              }))
            : DEFAULT_FIELDS
      });
      setTagsInput(Array.isArray(form.tagNames) ? form.tagNames.join(", ") : "");
    } else {
      setState(createEmptyFormState(options));
      setTagsInput("");
    }
  }, [open, form, options]);

  const setField = (key, val) => setState((prev) => ({ ...prev, [key]: val }));

  const addCustomField = () => {
    const idx = state.fields.length;
    setState((prev) => ({
      ...prev,
      fields: [
        ...prev.fields,
        {
          fieldKey: `campo_${idx + 1}`,
          label: `Novo Campo ${idx + 1}`,
          fieldType: "text",
          placeholder: "",
          required: false,
          validationRegex: "",
          options: [],
          mapTarget: "custom",
          sortOrder: idx
        }
      ]
    }));
  };

  const updateFieldAt = (index, patch) => {
    setState((prev) => {
      const next = [...prev.fields];
      next[index] = { ...next[index], ...patch };
      return { ...prev, fields: next };
    });
  };

  const moveField = (index, dir) => {
    const target = index + dir;
    if (target < 0 || target >= state.fields.length) return;
    setState((prev) => {
      const next = [...prev.fields];
      const [item] = next.splice(index, 1);
      next.splice(target, 0, item);
      return {
        ...prev,
        fields: next.map((f, idx) => ({ ...f, sortOrder: idx }))
      };
    });
  };

  const removeField = (index) => {
    setState((prev) => ({
      ...prev,
      fields: prev.fields.filter((_, idx) => idx !== index).map((f, idx) => ({ ...f, sortOrder: idx }))
    }));
  };

  const handleSaveClick = async () => {
    setSaving(true);
    try {
      let parsedHeaders = null;
      if (String(state.webhookHeaders || "").trim()) {
        try {
          parsedHeaders = JSON.parse(state.webhookHeaders);
        } catch {
          parsedHeaders = null;
        }
      }
      const tagNames = tagsInput
        .split(",")
        .map((s) => s.trim())
        .filter(Boolean);

      await onSave({
        ...state,
        pipelineId: state.pipelineId || null,
        responsibleUserId: state.responsibleUserId || null,
        queueId: state.queueId || null,
        whatsappId: state.whatsappId || null,
        flowId: state.flowId || null,
        promptId: state.promptId || null,
        tagNames,
        webhookHeaders: parsedHeaders,
        fields: state.fields.map((f, idx) => ({ ...f, sortOrder: idx }))
      });
    } finally {
      setSaving(false);
    }
  };

  const selectedPipeline = (options?.pipelines || []).find(
    (p) => Number(p.id) === Number(state.pipelineId)
  );
  const pipelineStages = Array.isArray(selectedPipeline?.stages) ? selectedPipeline.stages : [];

  return (
    <Dialog open={open} onClose={onClose} maxWidth="md" fullWidth>
      <DialogTitle>
        {form?.id ? `Editar Formulário: ${form.name}` : "Novo Formulário de Captura"}
      </DialogTitle>
      <Tabs
        value={tab}
        onChange={(_, v) => setTab(v)}
        indicatorColor="primary"
        textColor="primary"
        variant="scrollable"
        scrollButtons="auto"
        style={{ paddingLeft: 16, borderBottom: "1px solid rgba(0,0,0,0.08)" }}
      >
        <Tab label="1. Campos & Pontuação" />
        <Tab label="2. Visual & Slug" />
        <Tab label="3. Destino & Rodízio" />
        <Tab label="4. Automações & Webhook" />
      </Tabs>

      <DialogContent dividers style={{ minHeight: 420 }}>
        {tab === 0 && (
          <Box display="flex" flexDirection="column" gridGap={14}>
            <Grid container spacing={2} alignItems="center">
              <Grid item xs={12} sm={6}>
                <TextField
                  label="Nome interno do formulário *"
                  fullWidth
                  size="small"
                  variant="outlined"
                  value={state.name}
                  onChange={(e) => setField("name", e.target.value)}
                />
              </Grid>
              <Grid item xs={12} sm={3}>
                <TextField
                  label="Score mínimo p/ qualificar"
                  type="number"
                  fullWidth
                  size="small"
                  variant="outlined"
                  value={state.minQualifyScore}
                  onChange={(e) => setField("minQualifyScore", Number(e.target.value || 0))}
                />
              </Grid>
              <Grid item xs={12} sm={3}>
                <TextField
                  select
                  label="Se desqualificado"
                  fullWidth
                  size="small"
                  variant="outlined"
                  value={state.disqualifyAction}
                  onChange={(e) => setField("disqualifyAction", e.target.value)}
                >
                  <MenuItem value="contact_only">Só salvar Contato (sem Oportunidade)</MenuItem>
                  <MenuItem value="create_anyway">Criar Contato e Oportunidade</MenuItem>
                </TextField>
              </Grid>
            </Grid>

            <Divider />

            <Box display="flex" justifyContent="space-between" alignItems="center">
              <Typography variant="subtitle2" style={{ fontWeight: 700 }}>
                Campos do Formulário ({state.fields.length})
              </Typography>
              <Button
                size="small"
                variant="outlined"
                color="primary"
                startIcon={<Plus size={15} />}
                onClick={addCustomField}
              >
                Adicionar Campo
              </Button>
            </Box>

            {state.fields.map((field, idx) => {
              const supportsOptions = field.fieldType === "select" || field.fieldType === "multiselect";
              return (
                <Paper key={`${field.fieldKey}-${idx}`} variant="outlined" style={{ padding: 12, borderRadius: 10 }}>
                  <Grid container spacing={1.5} alignItems="center">
                    <Grid item xs={12} sm={3}>
                      <TextField
                        label="Rótulo"
                        fullWidth
                        size="small"
                        variant="outlined"
                        value={field.label}
                        onChange={(e) => updateFieldAt(idx, { label: e.target.value })}
                      />
                    </Grid>
                    <Grid item xs={12} sm={2}>
                      <TextField
                        label="Chave (key)"
                        fullWidth
                        size="small"
                        variant="outlined"
                        value={field.fieldKey}
                        onChange={(e) => updateFieldAt(idx, { fieldKey: e.target.value.replace(/\s+/g, "_") })}
                      />
                    </Grid>
                    <Grid item xs={12} sm={2}>
                      <TextField
                        select
                        label="Tipo"
                        fullWidth
                        size="small"
                        variant="outlined"
                        value={field.fieldType}
                        onChange={(e) => updateFieldAt(idx, { fieldType: e.target.value })}
                      >
                        {FIELD_TYPES.map((ft) => (
                          <MenuItem key={ft.value} value={ft.value}>{ft.label}</MenuItem>
                        ))}
                      </TextField>
                    </Grid>
                    <Grid item xs={12} sm={3}>
                      <TextField
                        select
                        label="Mapear no CRM"
                        fullWidth
                        size="small"
                        variant="outlined"
                        value={field.mapTarget || field.targetMapping || "custom"}
                        onChange={(e) => updateFieldAt(idx, { mapTarget: e.target.value })}
                      >
                        {TARGET_MAPPINGS.map((tm) => (
                          <MenuItem key={tm.value} value={tm.value}>{tm.label}</MenuItem>
                        ))}
                      </TextField>
                    </Grid>
                    <Grid item xs={12} sm={2}>
                      <Box display="flex" alignItems="center" justifyContent="flex-end">
                        <IconButton size="small" onClick={() => moveField(idx, -1)} disabled={idx === 0}>
                          <ArrowUp size={15} />
                        </IconButton>
                        <IconButton
                          size="small"
                          onClick={() => moveField(idx, 1)}
                          disabled={idx === state.fields.length - 1}
                        >
                          <ArrowDown size={15} />
                        </IconButton>
                        <IconButton size="small" onClick={() => removeField(idx)}>
                          <Trash2 size={15} />
                        </IconButton>
                      </Box>
                    </Grid>
                    <Grid item xs={12} sm={5}>
                      <TextField
                        label="Placeholder"
                        fullWidth
                        size="small"
                        variant="outlined"
                        value={field.placeholder || ""}
                        onChange={(e) => updateFieldAt(idx, { placeholder: e.target.value })}
                      />
                    </Grid>
                    <Grid item xs={12} sm={4}>
                      <TextField
                        label="Regex de validação (opcional)"
                        fullWidth
                        size="small"
                        variant="outlined"
                        value={field.validationRegex || ""}
                        onChange={(e) => updateFieldAt(idx, { validationRegex: e.target.value })}
                      />
                    </Grid>
                    <Grid item xs={12} sm={3}>
                      <FormControlLabel
                        control={
                          <Checkbox
                            size="small"
                            color="primary"
                            checked={Boolean(field.required)}
                            onChange={(e) => updateFieldAt(idx, { required: e.target.checked })}
                          />
                        }
                        label="Obrigatório"
                      />
                    </Grid>

                    {supportsOptions && (
                      <Grid item xs={12}>
                        <Typography variant="caption" color="textSecondary" style={{ display: "block", marginBottom: 6 }}>
                          Opções com pontuação (Label:Valor:Score separados por vírgula, ex: Até 10k:ate10k:5, Acima 50k:acima50k:20)
                        </Typography>
                        <TextField
                          fullWidth
                          size="small"
                          variant="outlined"
                          placeholder="Sim:sim:10, Não:nao:0"
                          value={(field.options || [])
                            .map((o) => `${o.label}:${o.value}:${o.score || 0}`)
                            .join(", ")}
                          onChange={(e) => {
                            const parsed = e.target.value
                              .split(",")
                              .map((part) => part.trim())
                              .filter(Boolean)
                              .map((part) => {
                                const [label, value, score] = part.split(":").map((s) => (s || "").trim());
                                return {
                                  label: label || value || part,
                                  value: value || label || part,
                                  score: Number(score || 0)
                                };
                              });
                            updateFieldAt(idx, { options: parsed });
                          }}
                        />
                      </Grid>
                    )}
                  </Grid>
                </Paper>
              );
            })}
          </Box>
        )}

        {tab === 1 && (
          <Grid container spacing={2}>
            <Grid item xs={12} sm={6}>
              <TextField
                label="Slug público (/f/slug)"
                fullWidth
                size="small"
                variant="outlined"
                value={state.slug}
                helperText="Deixe em branco para gerar automaticamente a partir do nome"
                onChange={(e) => setField("slug", e.target.value)}
              />
            </Grid>
            <Grid item xs={12} sm={6}>
              <FormControlLabel
                control={
                  <Switch
                    color="primary"
                    checked={Boolean(state.active)}
                    onChange={(e) => setField("active", e.target.checked)}
                  />
                }
                label="Formulário ativo"
              />
            </Grid>
            <Grid item xs={12} sm={6}>
              <TextField
                label="Título exibido na página"
                fullWidth
                size="small"
                variant="outlined"
                value={state.title || ""}
                onChange={(e) => setField("title", e.target.value)}
              />
            </Grid>
            <Grid item xs={12} sm={6}>
              <TextField
                label="Subtítulo / chamada"
                fullWidth
                size="small"
                variant="outlined"
                value={state.subtitle || ""}
                onChange={(e) => setField("subtitle", e.target.value)}
              />
            </Grid>
            <Grid item xs={12} sm={4}>
              <TextField
                label="Texto do botão"
                fullWidth
                size="small"
                variant="outlined"
                value={state.buttonText || ""}
                onChange={(e) => setField("buttonText", e.target.value)}
              />
            </Grid>
            <Grid item xs={12} sm={4}>
              <TextField
                label="Cor primária"
                type="color"
                fullWidth
                size="small"
                variant="outlined"
                value={state.primaryColor || "#1976d2"}
                onChange={(e) => setField("primaryColor", e.target.value)}
              />
            </Grid>
            <Grid item xs={12} sm={4}>
              <TextField
                label="Cor de fundo"
                type="color"
                fullWidth
                size="small"
                variant="outlined"
                value={state.backgroundColor || "#f4f6f8"}
                onChange={(e) => setField("backgroundColor", e.target.value)}
              />
            </Grid>
            <Grid item xs={12} sm={6}>
              <TextField
                label="URL do logotipo (white-label)"
                fullWidth
                size="small"
                variant="outlined"
                value={state.logoUrl || ""}
                onChange={(e) => setField("logoUrl", e.target.value)}
              />
            </Grid>
            <Grid item xs={12} sm={6}>
              <TextField
                label="ID do Pixel Meta (opcional)"
                fullWidth
                size="small"
                variant="outlined"
                value={state.capiPixelId || ""}
                onChange={(e) => setField("capiPixelId", e.target.value)}
              />
            </Grid>
            <Grid item xs={12}>
              <TextField
                label="Mensagem da página de obrigado"
                fullWidth
                multiline
                rows={2}
                size="small"
                variant="outlined"
                value={state.thankYouMessage || ""}
                onChange={(e) => setField("thankYouMessage", e.target.value)}
              />
            </Grid>
            <Grid item xs={12}>
              <TextField
                label="URL de redirecionamento após envio (opcional)"
                fullWidth
                size="small"
                variant="outlined"
                placeholder="https://..."
                value={state.redirectUrl || ""}
                onChange={(e) => setField("redirectUrl", e.target.value)}
              />
            </Grid>
          </Grid>
        )}

        {tab === 2 && (
          <Grid container spacing={2}>
            <Grid item xs={12} sm={6}>
              <TextField
                select
                label="Pipeline de destino"
                fullWidth
                size="small"
                variant="outlined"
                value={state.pipelineId || ""}
                onChange={(e) => setField("pipelineId", e.target.value)}
              >
                <MenuItem value="">Padrão do CRM</MenuItem>
                {(options?.pipelines || []).map((p) => (
                  <MenuItem key={p.id} value={p.id}>{p.name}</MenuItem>
                ))}
              </TextField>
            </Grid>
            <Grid item xs={12} sm={6}>
              {pipelineStages.length > 0 ? (
                <TextField
                  select
                  label="Etapa inicial"
                  fullWidth
                  size="small"
                  variant="outlined"
                  value={state.stageKey || ""}
                  onChange={(e) => setField("stageKey", e.target.value)}
                >
                  {pipelineStages.map((s) => (
                    <MenuItem key={s.key || s.name} value={s.key || s.name}>
                      {s.label || s.name || s.key}
                    </MenuItem>
                  ))}
                </TextField>
              ) : (
                <TextField
                  label="Chave da etapa (status)"
                  fullWidth
                  size="small"
                  variant="outlined"
                  value={state.stageKey || "new"}
                  onChange={(e) => setField("stageKey", e.target.value)}
                />
              )}
            </Grid>
            <Grid item xs={12} sm={6}>
              <TextField
                label="Origem registrada no lead"
                fullWidth
                size="small"
                variant="outlined"
                placeholder="Ex: Formulário Diagnóstico"
                value={state.origin || ""}
                onChange={(e) => setField("origin", e.target.value)}
              />
            </Grid>
            <Grid item xs={12} sm={6}>
              <TextField
                label="Etiquetas (separadas por vírgula)"
                fullWidth
                size="small"
                variant="outlined"
                placeholder="inbound, diagnostico"
                value={tagsInput}
                onChange={(e) => setTagsInput(e.target.value)}
              />
            </Grid>
            <Grid item xs={12} sm={4}>
              <TextField
                select
                label="Modo de distribuição"
                fullWidth
                size="small"
                variant="outlined"
                value={state.distributionMode || "queue"}
                onChange={(e) => setField("distributionMode", e.target.value)}
              >
                <MenuItem value="fixed">Responsável fixo</MenuItem>
                <MenuItem value="queue">Fila / Departamento</MenuItem>
                <MenuItem value="round_robin">Rodízio entre usuários</MenuItem>
              </TextField>
            </Grid>
            {state.distributionMode === "fixed" && (
              <Grid item xs={12} sm={8}>
                <TextField
                  select
                  label="Usuário responsável"
                  fullWidth
                  size="small"
                  variant="outlined"
                  value={state.responsibleUserId || ""}
                  onChange={(e) => setField("responsibleUserId", e.target.value)}
                >
                  <MenuItem value="">Nenhum</MenuItem>
                  {(options?.users || []).map((u) => (
                    <MenuItem key={u.id} value={u.id}>{u.name}</MenuItem>
                  ))}
                </TextField>
              </Grid>
            )}
            {state.distributionMode === "queue" && (
              <Grid item xs={12} sm={8}>
                <TextField
                  select
                  label="Fila / Departamento"
                  fullWidth
                  size="small"
                  variant="outlined"
                  value={state.queueId || ""}
                  onChange={(e) => setField("queueId", e.target.value)}
                >
                  <MenuItem value="">Sem fila fixa</MenuItem>
                  {(options?.queues || []).map((q) => (
                    <MenuItem key={q.id} value={q.id}>{q.name}</MenuItem>
                  ))}
                </TextField>
              </Grid>
            )}
            {state.distributionMode === "round_robin" && (
              <Grid item xs={12} sm={8}>
                <Typography variant="caption" color="textSecondary">Usuários participantes do rodízio</Typography>
                <Select
                  multiple
                  fullWidth
                  variant="outlined"
                  margin="dense"
                  value={state.roundRobinUserIds || []}
                  onChange={(e) => setField("roundRobinUserIds", e.target.value)}
                  renderValue={(selected) => (
                    <Box display="flex" flexWrap="wrap" gridGap={4}>
                      {selected.map((uid) => {
                        const u = (options?.users || []).find((x) => Number(x.id) === Number(uid));
                        return <Chip key={uid} size="small" label={u ? u.name : `#${uid}`} />;
                      })}
                    </Box>
                  )}
                >
                  {(options?.users || []).map((u) => (
                    <MenuItem key={u.id} value={u.id}>{u.name}</MenuItem>
                  ))}
                </Select>
              </Grid>
            )}
          </Grid>
        )}

        {tab === 3 && (
          <Grid container spacing={2}>
            <Grid item xs={12} sm={4}>
              <TextField
                select
                label="Instância WhatsApp (boas-vindas)"
                fullWidth
                size="small"
                variant="outlined"
                value={state.whatsappId || ""}
                onChange={(e) => setField("whatsappId", e.target.value)}
              >
                <MenuItem value="">Conexão padrão</MenuItem>
                {(options?.whatsapps || []).map((w) => (
                  <MenuItem key={w.id} value={w.id}>{w.name} ({w.channel})</MenuItem>
                ))}
              </TextField>
            </Grid>
            <Grid item xs={12} sm={4}>
              <TextField
                select
                label="Disparar Fluxo (FlowBuilder)"
                fullWidth
                size="small"
                variant="outlined"
                value={state.flowId || ""}
                onChange={(e) => setField("flowId", e.target.value)}
              >
                <MenuItem value="">Nenhum</MenuItem>
                {(options?.flows || []).map((fl) => (
                  <MenuItem key={fl.id} value={fl.id}>{fl.name}</MenuItem>
                ))}
              </TextField>
            </Grid>
            <Grid item xs={12} sm={4}>
              <TextField
                select
                label="Acionar Agente IA (Prompt)"
                fullWidth
                size="small"
                variant="outlined"
                value={state.promptId || ""}
                onChange={(e) => setField("promptId", e.target.value)}
              >
                <MenuItem value="">Nenhum</MenuItem>
                {(options?.prompts || []).map((pr) => (
                  <MenuItem key={pr.id} value={pr.id}>{pr.name}</MenuItem>
                ))}
              </TextField>
            </Grid>
            <Grid item xs={12} sm={8}>
              <TextField
                label="Mensagem WhatsApp de boas-vindas (suporta {{name}}, {{email}}, {{phone}})"
                fullWidth
                multiline
                rows={2}
                size="small"
                variant="outlined"
                value={state.welcomeMessage || ""}
                onChange={(e) => setField("welcomeMessage", e.target.value)}
              />
            </Grid>
            <Grid item xs={12} sm={4}>
              <TextField
                label="Nome do Template Meta (fallback 24h)"
                fullWidth
                size="small"
                variant="outlined"
                value={state.welcomeTemplateName || ""}
                onChange={(e) => setField("welcomeTemplateName", e.target.value)}
              />
            </Grid>

            <Grid item xs={12} sm={6}>
              <Typography variant="caption" color="textSecondary">Canais de notificação interna</Typography>
              <Select
                multiple
                fullWidth
                variant="outlined"
                margin="dense"
                value={state.notifyChannels || []}
                onChange={(e) => setField("notifyChannels", e.target.value)}
              >
                <MenuItem value="internal_chat">Chat Interno do CRM</MenuItem>
                <MenuItem value="email">E-mail</MenuItem>
                <MenuItem value="whatsapp">WhatsApp</MenuItem>
              </Select>
            </Grid>
            <Grid item xs={12} sm={6}>
              <Typography variant="caption" color="textSecondary">Usuários notificados (deixe vazio = responsável)</Typography>
              <Select
                multiple
                fullWidth
                variant="outlined"
                margin="dense"
                value={state.notifyUserIds || []}
                onChange={(e) => setField("notifyUserIds", e.target.value)}
              >
                {(options?.users || []).map((u) => (
                  <MenuItem key={u.id} value={u.id}>{u.name}</MenuItem>
                ))}
              </Select>
            </Grid>

            <Grid item xs={12}>
              <Divider />
            </Grid>
            <Grid item xs={12} sm={9}>
              <TextField
                label="Webhook de saída (URL)"
                fullWidth
                size="small"
                variant="outlined"
                placeholder="https://seu-sistema.com/webhook"
                value={state.webhookUrl || ""}
                onChange={(e) => setField("webhookUrl", e.target.value)}
              />
            </Grid>
            <Grid item xs={12} sm={3}>
              <TextField
                select
                label="Método"
                fullWidth
                size="small"
                variant="outlined"
                value={state.webhookMethod || "POST"}
                onChange={(e) => setField("webhookMethod", e.target.value)}
              >
                <MenuItem value="POST">POST</MenuItem>
                <MenuItem value="PUT">PUT</MenuItem>
              </TextField>
            </Grid>
            <Grid item xs={12}>
              <TextField
                label='Headers JSON do Webhook (ex: {"Authorization":"Bearer ..."})'
                fullWidth
                multiline
                rows={2}
                size="small"
                variant="outlined"
                value={state.webhookHeaders || ""}
                onChange={(e) => setField("webhookHeaders", e.target.value)}
              />
            </Grid>
          </Grid>
        )}
      </DialogContent>

      <DialogActions>
        <Button onClick={onClose}>Cancelar</Button>
        <Button variant="contained" color="primary" onClick={handleSaveClick} disabled={saving}>
          {saving ? "Salvando..." : "Salvar Formulário"}
        </Button>
      </DialogActions>
    </Dialog>
  );
}
