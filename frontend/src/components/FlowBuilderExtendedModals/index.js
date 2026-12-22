import React, { useEffect, useState } from "react";
import {
  Box,
  Button,
  Checkbox,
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
  Typography
} from "@material-ui/core";
import { Add, Delete, FileCopy } from "@material-ui/icons";
import { toast } from "react-toastify";
import api from "../../services/api";

const isEditOpen = (open) => open === "edit";

export const FlowBuilderButtonMessageModal = ({
  open,
  onSave,
  onUpdate,
  data,
  close
}) => {
  const [content, setContent] = useState("");
  const [buttons, setButtons] = useState([{ label: "" }]);

  useEffect(() => {
    if (!open) return;
    if (isEditOpen(open) && data?.data) {
      setContent(data.data.content || "");
      const list = Array.isArray(data.data.buttons) ? data.data.buttons : [];
      setButtons(list.length ? list : [{ label: "" }]);
    } else {
      setContent("");
      setButtons([{ label: "" }]);
    }
  }, [open, data]);

  const handleSubmit = () => {
    const cleanButtons = buttons
      .map((b, idx) => ({
        id: b.id ?? `btn-${idx}`,
        label: String(b.label || b.title || "").trim()
      }))
      .filter((b) => b.label);

    const payload = { content, buttons: cleanButtons };
    if (isEditOpen(open) && data) {
      onUpdate({ ...data, data: { ...data.data, ...payload } });
    } else {
      onSave(payload);
    }
    close(null);
  };

  return (
    <Dialog open={Boolean(open)} onClose={() => close(null)} maxWidth="sm" fullWidth>
      <DialogTitle>Mensagem com Botões (WhatsApp)</DialogTitle>
      <DialogContent dividers>
        <TextField
          fullWidth
          multiline
          minRows={3}
          variant="outlined"
          label="Texto da mensagem"
          helperText="Suporta variáveis como {{nome}} ou ${variavel}. Até 3 botões na API Oficial."
          value={content}
          onChange={(e) => setContent(e.target.value)}
          style={{ marginBottom: 16 }}
        />
        <Typography variant="subtitle2" style={{ marginBottom: 8 }}>
          Botões (máx. 3 recomendados)
        </Typography>
        {buttons.map((btn, idx) => (
          <Box key={idx} display="flex" alignItems="center" style={{ gap: 8, marginBottom: 8 }}>
            <TextField
              fullWidth
              size="small"
              variant="outlined"
              label={`Botão ${idx + 1}`}
              value={btn.label || ""}
              onChange={(e) =>
                setButtons((prev) =>
                  prev.map((item, i) => (i === idx ? { ...item, label: e.target.value } : item))
                )
              }
            />
            <IconButton
              size="small"
              disabled={buttons.length <= 1}
              onClick={() => setButtons((prev) => prev.filter((_, i) => i !== idx))}
            >
              <Delete fontSize="small" />
            </IconButton>
          </Box>
        ))}
        {buttons.length < 3 && (
          <Button
            size="small"
            startIcon={<Add />}
            onClick={() => setButtons((prev) => [...prev, { label: "" }])}
          >
            Adicionar botão
          </Button>
        )}
      </DialogContent>
      <DialogActions>
        <Button onClick={() => close(null)}>Cancelar</Button>
        <Button color="primary" variant="contained" onClick={handleSubmit}>
          Salvar
        </Button>
      </DialogActions>
    </Dialog>
  );
};

export const FlowBuilderListMessageModal = ({
  open,
  onSave,
  onUpdate,
  data,
  close
}) => {
  const [header, setHeader] = useState("");
  const [content, setContent] = useState("");
  const [buttonText, setButtonText] = useState("Escolher");
  const [options, setOptions] = useState([{ id: "opt-1", title: "", description: "" }]);

  useEffect(() => {
    if (!open) return;
    if (isEditOpen(open) && data?.data) {
      setHeader(data.data.header || "");
      setContent(data.data.content || "");
      setButtonText(data.data.button_text || "Escolher");
      const list = Array.isArray(data.data.options) ? data.data.options : [];
      setOptions(list.length ? list : [{ id: "opt-1", title: "", description: "" }]);
    } else {
      setHeader("");
      setContent("");
      setButtonText("Escolher");
      setOptions([{ id: "opt-1", title: "", description: "" }]);
    }
  }, [open, data]);

  const handleSubmit = () => {
    const cleanOptions = options
      .map((o, idx) => ({
        id: o.id ?? `opt-${idx + 1}`,
        title: String(o.title || o.label || "").trim(),
        description: String(o.description || "").trim()
      }))
      .filter((o) => o.title);

    const payload = {
      header,
      content,
      button_text: buttonText || "Escolher",
      options: cleanOptions
    };
    if (isEditOpen(open) && data) {
      onUpdate({ ...data, data: { ...data.data, ...payload } });
    } else {
      onSave(payload);
    }
    close(null);
  };

  return (
    <Dialog open={Boolean(open)} onClose={() => close(null)} maxWidth="sm" fullWidth>
      <DialogTitle>Lista Interativa (WhatsApp)</DialogTitle>
      <DialogContent dividers>
        <TextField
          fullWidth
          size="small"
          variant="outlined"
          label="Título / Cabeçalho"
          value={header}
          onChange={(e) => setHeader(e.target.value)}
          style={{ marginBottom: 12 }}
        />
        <TextField
          fullWidth
          multiline
          minRows={2}
          variant="outlined"
          label="Texto do corpo"
          value={content}
          onChange={(e) => setContent(e.target.value)}
          style={{ marginBottom: 12 }}
        />
        <TextField
          fullWidth
          size="small"
          variant="outlined"
          label="Texto do botão que abre a lista"
          value={buttonText}
          onChange={(e) => setButtonText(e.target.value)}
          style={{ marginBottom: 16 }}
        />
        <Typography variant="subtitle2" style={{ marginBottom: 8 }}>
          Opções da lista (até 10)
        </Typography>
        {options.map((opt, idx) => (
          <Box key={idx} display="flex" alignItems="center" style={{ gap: 8, marginBottom: 8 }}>
            <TextField
              size="small"
              variant="outlined"
              label={`Opção ${idx + 1}`}
              value={opt.title || ""}
              onChange={(e) =>
                setOptions((prev) =>
                  prev.map((item, i) => (i === idx ? { ...item, title: e.target.value } : item))
                )
              }
              style={{ flex: 1 }}
            />
            <TextField
              size="small"
              variant="outlined"
              label="Descrição (opcional)"
              value={opt.description || ""}
              onChange={(e) =>
                setOptions((prev) =>
                  prev.map((item, i) =>
                    i === idx ? { ...item, description: e.target.value } : item
                  )
                )
              }
              style={{ flex: 1 }}
            />
            <IconButton
              size="small"
              disabled={options.length <= 1}
              onClick={() => setOptions((prev) => prev.filter((_, i) => i !== idx))}
            >
              <Delete fontSize="small" />
            </IconButton>
          </Box>
        ))}
        {options.length < 10 && (
          <Button
            size="small"
            startIcon={<Add />}
            onClick={() =>
              setOptions((prev) => [
                ...prev,
                { id: `opt-${prev.length + 1}`, title: "", description: "" }
              ])
            }
          >
            Adicionar opção
          </Button>
        )}
      </DialogContent>
      <DialogActions>
        <Button onClick={() => close(null)}>Cancelar</Button>
        <Button color="primary" variant="contained" onClick={handleSubmit}>
          Salvar
        </Button>
      </DialogActions>
    </Dialog>
  );
};

export const FlowBuilderCrmModal = ({ open, onSave, onUpdate, data, close }) => {
  const [pipelines, setPipelines] = useState([]);
  const [crmAction, setCrmAction] = useState("create_opportunity");
  const [pipelineId, setPipelineId] = useState("");
  const [stageId, setStageId] = useState("");
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [source, setSource] = useState("chatbot");
  const [skipIfExists, setSkipIfExists] = useState(true);
  const [saveToVariable, setSaveToVariable] = useState("opp_id");
  const [opportunityId, setOpportunityId] = useState("{{opp_id}}");

  useEffect(() => {
    if (!open) return;
    api
      .get("/lead-pipelines")
      .then(({ data: res }) => {
        const list = Array.isArray(res?.pipelines)
          ? res.pipelines
          : Array.isArray(res)
            ? res
            : [];
        setPipelines(list);
      })
      .catch(() => setPipelines([]));

    if (isEditOpen(open) && data?.data) {
      const d = data.data;
      setCrmAction(d.crm_action || d.crmAction || "create_opportunity");
      setPipelineId(d.pipeline_id ? String(d.pipeline_id) : "");
      setStageId(d.stage_id ? String(d.stage_id) : "");
      setTitle(d.title || "");
      setDescription(d.description || "");
      setSource(d.source || "chatbot");
      setSkipIfExists(d.skip_if_exists !== false);
      setSaveToVariable(d.save_to_variable || "opp_id");
      setOpportunityId(d.opportunity_id || "{{opp_id}}");
    } else {
      setCrmAction("create_opportunity");
      setPipelineId("");
      setStageId("");
      setTitle("");
      setDescription("");
      setSource("chatbot");
      setSkipIfExists(true);
      setSaveToVariable("opp_id");
      setOpportunityId("{{opp_id}}");
    }
  }, [open, data]);

  const selectedPipeline = pipelines.find((p) => String(p.id) === String(pipelineId));
  const stages = Array.isArray(selectedPipeline?.stages) ? selectedPipeline.stages : [];
  const selectedStage = stages.find((s) => String(s.id) === String(stageId));

  const handleSubmit = () => {
    const payload = {
      crm_action: crmAction,
      pipeline_id: pipelineId ? Number(pipelineId) : undefined,
      pipeline_name: selectedPipeline?.name || "",
      stage_id: stageId ? Number(stageId) : undefined,
      stage_name: selectedStage?.label || selectedStage?.key || "",
      title,
      description,
      source,
      skip_if_exists: skipIfExists,
      save_to_variable: saveToVariable,
      opportunity_id: opportunityId
    };
    if (isEditOpen(open) && data) {
      onUpdate({ ...data, data: { ...data.data, ...payload } });
    } else {
      onSave(payload);
    }
    close(null);
  };

  return (
    <Dialog open={Boolean(open)} onClose={() => close(null)} maxWidth="sm" fullWidth>
      <DialogTitle>Ação no CRM (Funil & Oportunidade)</DialogTitle>
      <DialogContent dividers>
        <TextField
          select
          fullWidth
          size="small"
          variant="outlined"
          label="Ação"
          value={crmAction}
          onChange={(e) => setCrmAction(e.target.value)}
          style={{ marginBottom: 12 }}
        >
          <MenuItem value="create_opportunity">Criar oportunidade</MenuItem>
          <MenuItem value="move_stage">Mover etapa do funil</MenuItem>
          <MenuItem value="update_opportunity">Atualizar título/descrição do card</MenuItem>
        </TextField>

        <TextField
          select
          fullWidth
          size="small"
          variant="outlined"
          label="Pipeline"
          value={pipelineId}
          onChange={(e) => {
            setPipelineId(e.target.value);
            setStageId("");
          }}
          style={{ marginBottom: 12 }}
        >
          {pipelines.map((p) => (
            <MenuItem key={p.id} value={String(p.id)}>
              {p.name}
            </MenuItem>
          ))}
        </TextField>

        <TextField
          select
          fullWidth
          size="small"
          variant="outlined"
          label="Etapa"
          value={stageId}
          onChange={(e) => setStageId(e.target.value)}
          disabled={!stages.length}
          style={{ marginBottom: 12 }}
        >
          {stages.map((s) => (
            <MenuItem key={s.id} value={String(s.id)}>
              {s.label}
            </MenuItem>
          ))}
        </TextField>

        {crmAction !== "create_opportunity" && (
          <TextField
            fullWidth
            size="small"
            variant="outlined"
            label="ID da oportunidade (ou variável)"
            value={opportunityId}
            onChange={(e) => setOpportunityId(e.target.value)}
            style={{ marginBottom: 12 }}
          />
        )}

        {crmAction !== "move_stage" && (
          <>
            <TextField
              fullWidth
              size="small"
              variant="outlined"
              label="Título da oportunidade"
              helperText="Ex: {{temperatura}} — {{necessidade}} {{categoria}}"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              style={{ marginBottom: 12 }}
            />
            <TextField
              fullWidth
              multiline
              minRows={3}
              variant="outlined"
              label="Resumo / Descrição no card"
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              style={{ marginBottom: 12 }}
            />
          </>
        )}

        {crmAction === "create_opportunity" && (
          <Box display="flex" flexDirection="column" style={{ gap: 6 }}>
            <TextField
              fullWidth
              size="small"
              variant="outlined"
              label="Salvar ID criado na variável"
              value={saveToVariable}
              onChange={(e) => setSaveToVariable(e.target.value)}
            />
            <FormControlLabel
              control={
                <Checkbox
                  checked={skipIfExists}
                  onChange={(e) => setSkipIfExists(e.target.checked)}
                  color="primary"
                />
              }
              label="Reaproveitar oportunidade existente se o contato já tiver card neste funil"
            />
          </Box>
        )}
      </DialogContent>
      <DialogActions>
        <Button onClick={() => close(null)}>Cancelar</Button>
        <Button color="primary" variant="contained" onClick={handleSubmit}>
          Salvar
        </Button>
      </DialogActions>
    </Dialog>
  );
};

export const FlowBuilderUpdateContactModal = ({
  open,
  onSave,
  onUpdate,
  data,
  close
}) => {
  const [rows, setRows] = useState([{ field: "name", value: "" }]);
  const [overwrite, setOverwrite] = useState(true);

  useEffect(() => {
    if (!open) return;
    if (isEditOpen(open) && data?.data) {
      const m = data.data.mappings;
      if (Array.isArray(m) && m.length) {
        setRows(m);
      } else if (m && typeof m === "object") {
        setRows(Object.entries(m).map(([field, value]) => ({ field, value: String(value || "") })));
      } else {
        setRows([{ field: "name", value: "" }]);
      }
      setOverwrite(data.data.overwrite !== false);
    } else {
      setRows([{ field: "name", value: "" }]);
      setOverwrite(true);
    }
  }, [open, data]);

  const handleSubmit = () => {
    const clean = rows.filter((r) => String(r.field || "").trim());
    const payload = { mappings: clean, overwrite };
    if (isEditOpen(open) && data) {
      onUpdate({ ...data, data: { ...data.data, ...payload } });
    } else {
      onSave(payload);
    }
    close(null);
  };

  return (
    <Dialog open={Boolean(open)} onClose={() => close(null)} maxWidth="sm" fullWidth>
      <DialogTitle>Atualizar Contato</DialogTitle>
      <DialogContent dividers>
        <Typography variant="body2" color="textSecondary" style={{ marginBottom: 12 }}>
          Mapeie campos padrão (<code>name</code>, <code>email</code>) ou campos personalizados do contato.
        </Typography>
        {rows.map((row, idx) => (
          <Box key={idx} display="flex" alignItems="center" style={{ gap: 8, marginBottom: 8 }}>
            <TextField
              size="small"
              variant="outlined"
              label="Campo"
              value={row.field || ""}
              onChange={(e) =>
                setRows((prev) =>
                  prev.map((item, i) => (i === idx ? { ...item, field: e.target.value } : item))
                )
              }
              style={{ flex: 1 }}
            />
            <TextField
              size="small"
              variant="outlined"
              label="Valor ou {{variavel}}"
              value={row.value || ""}
              onChange={(e) =>
                setRows((prev) =>
                  prev.map((item, i) => (i === idx ? { ...item, value: e.target.value } : item))
                )
              }
              style={{ flex: 1 }}
            />
            <IconButton
              size="small"
              disabled={rows.length <= 1}
              onClick={() => setRows((prev) => prev.filter((_, i) => i !== idx))}
            >
              <Delete fontSize="small" />
            </IconButton>
          </Box>
        ))}
        <Button
          size="small"
          startIcon={<Add />}
          onClick={() => setRows((prev) => [...prev, { field: "", value: "" }])}
        >
          Adicionar campo
        </Button>
        <Box mt={1}>
          <FormControlLabel
            control={
              <Checkbox
                checked={overwrite}
                onChange={(e) => setOverwrite(e.target.checked)}
                color="primary"
              />
            }
            label="Sobrescrever valores já preenchidos"
          />
        </Box>
      </DialogContent>
      <DialogActions>
        <Button onClick={() => close(null)}>Cancelar</Button>
        <Button color="primary" variant="contained" onClick={handleSubmit}>
          Salvar
        </Button>
      </DialogActions>
    </Dialog>
  );
};

export const FlowBuilderAiClassifyModal = ({
  open,
  onSave,
  onUpdate,
  data,
  close
}) => {
  const [input, setInput] = useState("{{lastUserMessage}}");
  const [saveToVar, setSaveToVar] = useState("intencao");
  const [intents, setIntents] = useState([{ id: "comercial", label: "Comercial", description: "" }]);

  useEffect(() => {
    if (!open) return;
    if (isEditOpen(open) && data?.data) {
      setInput(data.data.input || "{{lastUserMessage}}");
      setSaveToVar(data.data.save_to_variable || "intencao");
      const list = Array.isArray(data.data.intents) ? data.data.intents : [];
      setIntents(list.length ? list : [{ id: "comercial", label: "Comercial", description: "" }]);
    } else {
      setInput("{{lastUserMessage}}");
      setSaveToVar("intencao");
      setIntents([{ id: "comercial", label: "Comercial", description: "" }]);
    }
  }, [open, data]);

  const handleSubmit = () => {
    const clean = intents
      .map((it, idx) => ({
        id: String(it.id || `intent_${idx + 1}`).trim(),
        label: String(it.label || "").trim(),
        description: String(it.description || "").trim()
      }))
      .filter((it) => it.label);
    const payload = { input, save_to_variable: saveToVar, intents: clean };
    if (isEditOpen(open) && data) {
      onUpdate({ ...data, data: { ...data.data, ...payload } });
    } else {
      onSave(payload);
    }
    close(null);
  };

  return (
    <Dialog open={Boolean(open)} onClose={() => close(null)} maxWidth="sm" fullWidth>
      <DialogTitle>Classificar Intenção com IA</DialogTitle>
      <DialogContent dividers>
        <TextField
          fullWidth
          size="small"
          variant="outlined"
          label="Texto de entrada"
          value={input}
          onChange={(e) => setInput(e.target.value)}
          style={{ marginBottom: 12 }}
        />
        <TextField
          fullWidth
          size="small"
          variant="outlined"
          label="Salvar intenção escolhida na variável"
          value={saveToVar}
          onChange={(e) => setSaveToVar(e.target.value)}
          style={{ marginBottom: 16 }}
        />
        <Typography variant="subtitle2" style={{ marginBottom: 8 }}>
          Intenções / Caminhos
        </Typography>
        {intents.map((it, idx) => (
          <Box key={idx} display="flex" alignItems="center" style={{ gap: 8, marginBottom: 8 }}>
            <TextField
              size="small"
              variant="outlined"
              label="Nome"
              value={it.label || ""}
              onChange={(e) =>
                setIntents((prev) =>
                  prev.map((item, i) =>
                    i === idx
                      ? { ...item, label: e.target.value, id: item.id || `int_${idx + 1}` }
                      : item
                  )
                )
              }
              style={{ flex: 1 }}
            />
            <TextField
              size="small"
              variant="outlined"
              label="Critério / Exemplos"
              value={it.description || ""}
              onChange={(e) =>
                setIntents((prev) =>
                  prev.map((item, i) => (i === idx ? { ...item, description: e.target.value } : item))
                )
              }
              style={{ flex: 1 }}
            />
            <IconButton
              size="small"
              disabled={intents.length <= 1}
              onClick={() => setIntents((prev) => prev.filter((_, i) => i !== idx))}
            >
              <Delete fontSize="small" />
            </IconButton>
          </Box>
        ))}
        <Button
          size="small"
          startIcon={<Add />}
          onClick={() =>
            setIntents((prev) => [
              ...prev,
              { id: `int_${prev.length + 1}`, label: "", description: "" }
            ])
          }
        >
          Adicionar intenção
        </Button>
      </DialogContent>
      <DialogActions>
        <Button onClick={() => close(null)}>Cancelar</Button>
        <Button color="primary" variant="contained" onClick={handleSubmit}>
          Salvar
        </Button>
      </DialogActions>
    </Dialog>
  );
};

export const FlowBuilderAiHandoffModal = ({
  open,
  onSave,
  onUpdate,
  data,
  close
}) => {
  const [prompts, setPrompts] = useState([]);
  const [promptId, setPromptId] = useState("");
  const [includeHistory, setIncludeHistory] = useState(true);
  const [ensureOpp, setEnsureOpp] = useState(true);

  useEffect(() => {
    if (!open) return;
    api
      .get("/prompt")
      .then(({ data: res }) => {
        const list = Array.isArray(res?.prompts)
          ? res.prompts
          : Array.isArray(res)
            ? res
            : [];
        setPrompts(list);
      })
      .catch(() => setPrompts([]));

    if (isEditOpen(open) && data?.data) {
      const d = data.data;
      setPromptId(d.promptId ? String(d.promptId) : "");
      setIncludeHistory(d.include_conversation_history !== false);
      setEnsureOpp(Boolean(d.ensureOpportunityOnHandoff));
    } else {
      setPromptId("");
      setIncludeHistory(true);
      setEnsureOpp(true);
    }
  }, [open, data]);

  const selected = prompts.find((p) => String(p.id) === String(promptId));

  const handleSubmit = () => {
    const payload = {
      promptId: promptId ? Number(promptId) : undefined,
      agent_name: selected?.name || data?.data?.agent_name || "",
      include_conversation_history: includeHistory,
      ensureOpportunityOnHandoff: ensureOpp
    };
    if (isEditOpen(open) && data) {
      onUpdate({ ...data, data: { ...data.data, ...payload } });
    } else {
      onSave(payload);
    }
    close(null);
  };

  return (
    <Dialog open={Boolean(open)} onClose={() => close(null)} maxWidth="sm" fullWidth>
      <DialogTitle>Transferir para Agente IA</DialogTitle>
      <DialogContent dividers>
        <TextField
          select
          fullWidth
          size="small"
          variant="outlined"
          label="Agente IA (Prompts)"
          value={promptId}
          onChange={(e) => setPromptId(e.target.value)}
          style={{ marginBottom: 12 }}
        >
          {prompts.map((p) => (
            <MenuItem key={p.id} value={String(p.id)}>
              {p.name}
            </MenuItem>
          ))}
        </TextField>
        <FormControlLabel
          control={
            <Checkbox
              checked={includeHistory}
              onChange={(e) => setIncludeHistory(e.target.checked)}
              color="primary"
            />
          }
          label="Incluir histórico e variáveis coletadas no fluxo"
        />
        <FormControlLabel
          control={
            <Checkbox
              checked={ensureOpp}
              onChange={(e) => setEnsureOpp(e.target.checked)}
              color="primary"
            />
          }
          label="Garantir criação de oportunidade no CRM durante o handoff"
        />
      </DialogContent>
      <DialogActions>
        <Button onClick={() => close(null)}>Cancelar</Button>
        <Button color="primary" variant="contained" onClick={handleSubmit}>
          Salvar
        </Button>
      </DialogActions>
    </Dialog>
  );
};

export const FlowBuilderConditionModal = ({
  open,
  onSave,
  onUpdate,
  data,
  close
}) => {
  const [variable, setVariable] = useState("");
  const [operator, setOperator] = useState("equals");
  const [value, setValue] = useState("");

  useEffect(() => {
    if (!open) return;
    if (isEditOpen(open) && data?.data) {
      setVariable(data.data.variable || "");
      setOperator(data.data.operator || "equals");
      setValue(data.data.value || "");
    } else {
      setVariable("");
      setOperator("equals");
      setValue("");
    }
  }, [open, data]);

  const handleSubmit = () => {
    const payload = { variable, operator, value };
    if (isEditOpen(open) && data) {
      onUpdate({ ...data, data: { ...data.data, ...payload } });
    } else {
      onSave(payload);
    }
    close(null);
  };

  return (
    <Dialog open={Boolean(open)} onClose={() => close(null)} maxWidth="xs" fullWidth>
      <DialogTitle>Condição por Variável</DialogTitle>
      <DialogContent dividers>
        <TextField
          fullWidth
          size="small"
          variant="outlined"
          label="Variável (ex: department.name ou temperatura)"
          value={variable}
          onChange={(e) => setVariable(e.target.value)}
          style={{ marginBottom: 12 }}
        />
        <TextField
          select
          fullWidth
          size="small"
          variant="outlined"
          label="Operador"
          value={operator}
          onChange={(e) => setOperator(e.target.value)}
          style={{ marginBottom: 12 }}
        >
          <MenuItem value="equals">Igual a</MenuItem>
          <MenuItem value="notEquals">Diferente de</MenuItem>
          <MenuItem value="contains">Contém</MenuItem>
          <MenuItem value="isNotEmpty">Não está vazio</MenuItem>
          <MenuItem value="isEmpty">Está vazio</MenuItem>
        </TextField>
        {operator !== "isEmpty" && operator !== "isNotEmpty" && (
          <TextField
            fullWidth
            size="small"
            variant="outlined"
            label="Valor esperado"
            value={value}
            onChange={(e) => setValue(e.target.value)}
          />
        )}
      </DialogContent>
      <DialogActions>
        <Button onClick={() => close(null)}>Cancelar</Button>
        <Button color="primary" variant="contained" onClick={handleSubmit}>
          Salvar
        </Button>
      </DialogActions>
    </Dialog>
  );
};

export const FlowBuilderQuestionModal = ({
  open,
  onSave,
  onUpdate,
  data,
  close
}) => {
  const [question, setQuestion] = useState("");
  const [variable, setVariable] = useState("");

  useEffect(() => {
    if (!open) return;
    if (isEditOpen(open) && data?.data) {
      setQuestion(data.data.question || "");
      setVariable(data.data.variable || "");
    } else {
      setQuestion("");
      setVariable("");
    }
  }, [open, data]);

  const handleSubmit = () => {
    const payload = { question, variable, response_type: "text" };
    if (isEditOpen(open) && data) {
      onUpdate({ ...data, data: { ...data.data, ...payload } });
    } else {
      onSave(payload);
    }
    close(null);
  };

  return (
    <Dialog open={Boolean(open)} onClose={() => close(null)} maxWidth="sm" fullWidth>
      <DialogTitle>Pergunta Aberta</DialogTitle>
      <DialogContent dividers>
        <TextField
          fullWidth
          multiline
          minRows={3}
          variant="outlined"
          label="Pergunta ao lead"
          value={question}
          onChange={(e) => setQuestion(e.target.value)}
          style={{ marginBottom: 12 }}
        />
        <TextField
          fullWidth
          size="small"
          variant="outlined"
          label="Salvar resposta na variável"
          value={variable}
          onChange={(e) => setVariable(e.target.value)}
        />
      </DialogContent>
      <DialogActions>
        <Button onClick={() => close(null)}>Cancelar</Button>
        <Button color="primary" variant="contained" onClick={handleSubmit}>
          Salvar
        </Button>
      </DialogActions>
    </Dialog>
  );
};

export const FlowBuilderSetVariableModal = ({
  open,
  onSave,
  onUpdate,
  data,
  close
}) => {
  const [variableName, setVariableName] = useState("");
  const [value, setValue] = useState("");

  useEffect(() => {
    if (!open) return;
    if (isEditOpen(open) && data?.data) {
      setVariableName(data.data.variableName || data.data.variable || "");
      setValue(data.data.value ?? data.data.expression ?? "");
    } else {
      setVariableName("");
      setValue("");
    }
  }, [open, data]);

  const handleSubmit = () => {
    const payload = { variableName: variableName.trim(), value };
    if (isEditOpen(open) && data) onUpdate({ ...data, data: { ...data.data, ...payload } });
    else onSave(payload);
    close(null);
  };

  return (
    <Dialog open={Boolean(open)} onClose={() => close(null)} maxWidth="sm" fullWidth>
      <DialogTitle>Definir Variável</DialogTitle>
      <DialogContent dividers>
        <TextField
          fullWidth
          size="small"
          variant="outlined"
          label="Nome da variável"
          placeholder="Ex: etapa_lead ou cidade"
          value={variableName}
          onChange={(e) => setVariableName(e.target.value)}
          style={{ marginBottom: 12 }}
        />
        <TextField
          fullWidth
          multiline
          minRows={2}
          variant="outlined"
          label="Valor ou template ({{contact.name}}, {{last_input}}, texto fixo)"
          value={value}
          onChange={(e) => setValue(e.target.value)}
        />
      </DialogContent>
      <DialogActions>
        <Button onClick={() => close(null)}>Cancelar</Button>
        <Button color="primary" variant="contained" onClick={handleSubmit}>
          Salvar
        </Button>
      </DialogActions>
    </Dialog>
  );
};

export const FlowBuilderWaitModal = ({
  open,
  onSave,
  onUpdate,
  data,
  close
}) => {
  const [seconds, setSeconds] = useState("3");

  useEffect(() => {
    if (!open) return;
    setSeconds(String(isEditOpen(open) && data?.data ? data.data.seconds || 3 : 3));
  }, [open, data]);

  const handleSubmit = () => {
    const payload = { seconds: Math.min(30, Math.max(1, Number(seconds) || 2)) };
    if (isEditOpen(open) && data) onUpdate({ ...data, data: { ...data.data, ...payload } });
    else onSave(payload);
    close(null);
  };

  return (
    <Dialog open={Boolean(open)} onClose={() => close(null)} maxWidth="xs" fullWidth>
      <DialogTitle>Aguardar (Delay)</DialogTitle>
      <DialogContent dividers>
        <TextField
          fullWidth
          type="number"
          size="small"
          variant="outlined"
          label="Segundos de espera (1 a 30)"
          value={seconds}
          onChange={(e) => setSeconds(e.target.value)}
        />
      </DialogContent>
      <DialogActions>
        <Button onClick={() => close(null)}>Cancelar</Button>
        <Button color="primary" variant="contained" onClick={handleSubmit}>
          Salvar
        </Button>
      </DialogActions>
    </Dialog>
  );
};

export const FlowBuilderSwitchCaseModal = ({
  open,
  onSave,
  onUpdate,
  data,
  close
}) => {
  const [variableName, setVariableName] = useState("last_input");
  const [cases, setCases] = useState([{ id: "case-0", value: "", label: "" }]);

  useEffect(() => {
    if (!open) return;
    if (isEditOpen(open) && data?.data) {
      setVariableName(data.data.variableName || "last_input");
      const list = Array.isArray(data.data.cases) ? data.data.cases : [];
      setCases(list.length ? list : [{ id: "case-0", value: "", label: "" }]);
    } else {
      setVariableName("last_input");
      setCases([{ id: "case-0", value: "", label: "" }]);
    }
  }, [open, data]);

  const handleSubmit = () => {
    const clean = cases
      .map((c, idx) => ({
        id: c.id || `case-${idx}`,
        value: String(c.value || "").trim(),
        label: String(c.label || c.value || "").trim()
      }))
      .filter((c) => c.value);
    const payload = { variableName: variableName.trim() || "last_input", cases: clean };
    if (isEditOpen(open) && data) onUpdate({ ...data, data: { ...data.data, ...payload } });
    else onSave(payload);
    close(null);
  };

  return (
    <Dialog open={Boolean(open)} onClose={() => close(null)} maxWidth="sm" fullWidth>
      <DialogTitle>Switch / Case</DialogTitle>
      <DialogContent dividers>
        <TextField
          fullWidth
          size="small"
          variant="outlined"
          label="Variável avaliada"
          value={variableName}
          onChange={(e) => setVariableName(e.target.value)}
          style={{ marginBottom: 12 }}
        />
        {cases.map((c, idx) => (
          <Box key={idx} display="flex" alignItems="center" style={{ gap: 8, marginBottom: 8 }}>
            <TextField
              size="small"
              variant="outlined"
              fullWidth
              label={`Valor esperado #${idx + 1}`}
              value={c.value}
              onChange={(e) => {
                const next = [...cases];
                next[idx] = { ...next[idx], value: e.target.value, label: e.target.value };
                setCases(next);
              }}
            />
            <IconButton size="small" onClick={() => setCases(cases.filter((_, i) => i !== idx))}>
              <Delete fontSize="small" />
            </IconButton>
          </Box>
        ))}
        <Button
          size="small"
          startIcon={<Add />}
          onClick={() => setCases([...cases, { id: `case-${cases.length}`, value: "", label: "" }])}
        >
          Adicionar caso
        </Button>
      </DialogContent>
      <DialogActions>
        <Button onClick={() => close(null)}>Cancelar</Button>
        <Button color="primary" variant="contained" onClick={handleSubmit}>
          Salvar
        </Button>
      </DialogActions>
    </Dialog>
  );
};

export const FlowBuilderAiNodeModal = ({
  open,
  nodeType,
  onSave,
  onUpdate,
  data,
  close
}) => {
  const [prompt, setPrompt] = useState("");
  const [variableName, setVariableName] = useState("");
  const [sendMessage, setSendMessage] = useState(true);

  useEffect(() => {
    if (!open) return;
    if (isEditOpen(open) && data?.data) {
      setPrompt(data.data.prompt || data.data.systemPrompt || "");
      setVariableName(data.data.variableName || "");
      setSendMessage(data.data.sendMessage !== false);
    } else {
      setPrompt("");
      setVariableName("");
      setSendMessage(nodeType !== "ai_summarize");
    }
  }, [open, data, nodeType]);

  const handleSubmit = () => {
    const payload = { prompt, variableName: variableName.trim(), sendMessage };
    if (isEditOpen(open) && data) onUpdate({ ...data, data: { ...data.data, ...payload } });
    else onSave(payload);
    close(null);
  };

  return (
    <Dialog open={Boolean(open)} onClose={() => close(null)} maxWidth="sm" fullWidth>
      <DialogTitle>Configurar Nó de IA</DialogTitle>
      <DialogContent dividers>
        <TextField
          fullWidth
          multiline
          minRows={4}
          variant="outlined"
          label="Instrução / Prompt"
          placeholder="Ex: Responda considerando {{contact.name}} e o interesse {{interesse_lead}}..."
          value={prompt}
          onChange={(e) => setPrompt(e.target.value)}
          style={{ marginBottom: 12 }}
        />
        <TextField
          fullWidth
          size="small"
          variant="outlined"
          label="Salvar resultado na variável (opcional)"
          value={variableName}
          onChange={(e) => setVariableName(e.target.value)}
          style={{ marginBottom: 8 }}
        />
        <FormControlLabel
          control={<Checkbox checked={sendMessage} onChange={(e) => setSendMessage(e.target.checked)} color="primary" />}
          label="Enviar resposta gerada automaticamente para o cliente"
        />
      </DialogContent>
      <DialogActions>
        <Button onClick={() => close(null)}>Cancelar</Button>
        <Button color="primary" variant="contained" onClick={handleSubmit}>
          Salvar
        </Button>
      </DialogActions>
    </Dialog>
  );
};

export const FlowBuilderTransferHumanModal = ({
  open,
  onSave,
  onUpdate,
  data,
  close
}) => {
  const [queues, setQueues] = useState([]);
  const [queueId, setQueueId] = useState("");
  const [message, setMessage] = useState("");

  useEffect(() => {
    if (!open) return;
    api.get("/queue").then((r) => setQueues(Array.isArray(r.data) ? r.data : [])).catch(() => {});
    if (isEditOpen(open) && data?.data) {
      setQueueId(data.data.queueId ? String(data.data.queueId) : "");
      setMessage(data.data.message || "");
    } else {
      setQueueId("");
      setMessage("Estou transferindo você para um atendente humano. Aguarde um instante!");
    }
  }, [open, data]);

  const handleSubmit = () => {
    const payload = { queueId: queueId ? Number(queueId) : undefined, message };
    if (isEditOpen(open) && data) onUpdate({ ...data, data: { ...data.data, ...payload } });
    else onSave(payload);
    close(null);
  };

  return (
    <Dialog open={Boolean(open)} onClose={() => close(null)} maxWidth="sm" fullWidth>
      <DialogTitle>Transferir para Humano</DialogTitle>
      <DialogContent dividers>
        <TextField
          select
          fullWidth
          size="small"
          variant="outlined"
          label="Fila de destino (opcional)"
          value={queueId}
          onChange={(e) => setQueueId(e.target.value)}
          style={{ marginBottom: 12 }}
        >
          <MenuItem value="">Manter fila atual</MenuItem>
          {queues.map((q) => (
            <MenuItem key={q.id} value={String(q.id)}>{q.name}</MenuItem>
          ))}
        </TextField>
        <TextField
          fullWidth
          multiline
          minRows={2}
          variant="outlined"
          label="Mensagem de transferência (opcional)"
          value={message}
          onChange={(e) => setMessage(e.target.value)}
        />
      </DialogContent>
      <DialogActions>
        <Button onClick={() => close(null)}>Cancelar</Button>
        <Button color="primary" variant="contained" onClick={handleSubmit}>
          Salvar
        </Button>
      </DialogActions>
    </Dialog>
  );
};

export const FlowBuilderHttpNodeModal = ({
  open,
  onSave,
  onUpdate,
  data,
  close
}) => {
  const [method, setMethod] = useState("GET");
  const [url, setUrl] = useState("");
  const [responseVariable, setResponseVariable] = useState("http_response");
  const [body, setBody] = useState("");

  useEffect(() => {
    if (!open) return;
    if (isEditOpen(open) && data?.data) {
      setMethod(data.data.method || "GET");
      setUrl(data.data.url || "");
      setResponseVariable(data.data.responseVariable || "http_response");
      setBody(typeof data.data.body === "string" ? data.data.body : "");
    } else {
      setMethod("GET");
      setUrl("");
      setResponseVariable("http_response");
      setBody("");
    }
  }, [open, data]);

  const handleSubmit = () => {
    const payload = { method, url: url.trim(), responseVariable: responseVariable.trim(), body };
    if (isEditOpen(open) && data) onUpdate({ ...data, data: { ...data.data, ...payload } });
    else onSave(payload);
    close(null);
  };

  return (
    <Dialog open={Boolean(open)} onClose={() => close(null)} maxWidth="sm" fullWidth>
      <DialogTitle>HTTP Request (Webhook / API)</DialogTitle>
      <DialogContent dividers>
        <Box display="flex" style={{ gap: 8, marginBottom: 12 }}>
          <TextField
            select
            size="small"
            variant="outlined"
            label="Método"
            value={method}
            onChange={(e) => setMethod(e.target.value)}
            style={{ width: 130 }}
          >
            {["GET", "POST", "PUT", "PATCH"].map((m) => (
              <MenuItem key={m} value={m}>{m}</MenuItem>
            ))}
          </TextField>
          <TextField
            fullWidth
            size="small"
            variant="outlined"
            label="URL (aceita {{variaveis}})"
            value={url}
            onChange={(e) => setUrl(e.target.value)}
          />
        </Box>
        <TextField
          fullWidth
          size="small"
          variant="outlined"
          label="Salvar JSON retornado na variável"
          value={responseVariable}
          onChange={(e) => setResponseVariable(e.target.value)}
          style={{ marginBottom: 12 }}
        />
        {method !== "GET" && (
          <TextField
            fullWidth
            multiline
            minRows={3}
            variant="outlined"
            label="Body JSON (opcional)"
            value={body}
            onChange={(e) => setBody(e.target.value)}
          />
        )}
      </DialogContent>
      <DialogActions>
        <Button onClick={() => close(null)}>Cancelar</Button>
        <Button color="primary" variant="contained" onClick={handleSubmit}>
          Salvar
        </Button>
      </DialogActions>
    </Dialog>
  );
};

export const FlowBuilderSettingsDialog = ({
  open,
  onClose,
  flowId,
  settings,
  onSaveSettings
}) => {
  const [form, setForm] = useState({
    triggerType: "all_messages",
    activationKeyword: "",
    terminationKeyword: "",
    terminationMessage: "",
    inactivityTimeoutEnabled: false,
    inactivityTimeoutMinutes: 15,
    inactivityTimeoutMessage: "",
    typingIndicator: true
  });
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (open) {
      setForm((prev) => ({ ...prev, ...(settings || {}) }));
    }
  }, [open, settings]);

  const handleSave = async () => {
    setSaving(true);
    try {
      await api.put(`/flowbuilder/${flowId}/settings`, { settings: form });
      onSaveSettings?.(form);
      toast.success("Configurações do fluxo salvas.");
      onClose();
    } catch {
      toast.error("Erro ao salvar configurações do fluxo.");
    } finally {
      setSaving(false);
    }
  };

  return (
    <Dialog open={open} onClose={onClose} maxWidth="sm" fullWidth>
      <DialogTitle>Configurações do Fluxo</DialogTitle>
      <DialogContent dividers>
        <Box display="flex" flexDirection="column" style={{ gap: 12 }}>
          <TextField
            select
            size="small"
            variant="outlined"
            label="Tipo de ativação"
            value={form.triggerType}
            onChange={(e) => setForm({ ...form, triggerType: e.target.value })}
          >
            <MenuItem value="all_messages">Todas as mensagens da instância</MenuItem>
            <MenuItem value="keyword">Por palavra-chave</MenuItem>
            <MenuItem value="webhook">Somente via Webhook / Automação CRM</MenuItem>
          </TextField>
          <TextField
            size="small"
            variant="outlined"
            label="Palavra-chave de ativação (opcional)"
            value={form.activationKeyword || ""}
            onChange={(e) => setForm({ ...form, activationKeyword: e.target.value })}
          />
          <Divider />
          <TextField
            size="small"
            variant="outlined"
            label="Palavra-chave de encerramento (opcional)"
            value={form.terminationKeyword || ""}
            onChange={(e) => setForm({ ...form, terminationKeyword: e.target.value })}
          />
          <TextField
            size="small"
            variant="outlined"
            label="Mensagem ao encerrar"
            value={form.terminationMessage || ""}
            onChange={(e) => setForm({ ...form, terminationMessage: e.target.value })}
          />
          <Divider />
          <FormControlLabel
            control={
              <Switch
                checked={Boolean(form.inactivityTimeoutEnabled)}
                onChange={(e) => setForm({ ...form, inactivityTimeoutEnabled: e.target.checked })}
                color="primary"
              />
            }
            label="Encerrar / avisar por inatividade do contato"
          />
          {form.inactivityTimeoutEnabled && (
            <Box display="flex" style={{ gap: 8 }}>
              <TextField
                type="number"
                size="small"
                variant="outlined"
                label="Minutos"
                style={{ width: 120 }}
                value={form.inactivityTimeoutMinutes || 15}
                onChange={(e) => setForm({ ...form, inactivityTimeoutMinutes: Number(e.target.value) })}
              />
              <TextField
                fullWidth
                size="small"
                variant="outlined"
                label="Mensagem de inatividade"
                value={form.inactivityTimeoutMessage || ""}
                onChange={(e) => setForm({ ...form, inactivityTimeoutMessage: e.target.value })}
              />
            </Box>
          )}
          <FormControlLabel
            control={
              <Switch
                checked={form.typingIndicator !== false}
                onChange={(e) => setForm({ ...form, typingIndicator: e.target.checked })}
                color="primary"
              />
            }
            label="Simular indicador de digitação antes das respostas"
          />
        </Box>
      </DialogContent>
      <DialogActions>
        <Button onClick={onClose}>Cancelar</Button>
        <Button color="primary" variant="contained" disabled={saving} onClick={handleSave}>
          {saving ? "Salvando..." : "Salvar"}
        </Button>
      </DialogActions>
    </Dialog>
  );
};

export const FlowBuilderVariablesDialog = ({ open, onClose }) => {
  const [vars, setVars] = useState([]);
  const [search, setSearch] = useState("");
  const [tab, setTab] = useState(0);

  useEffect(() => {
    if (!open) return;
    api
      .get("/flowbuilder/system-variables")
      .then((r) => setVars(Array.isArray(r.data?.variables) ? r.data.variables : []))
      .catch(() => {});
  }, [open]);

  const filtered = vars.filter((v) =>
    `${v.key} ${v.label} ${v.category}`.toLowerCase().includes(search.toLowerCase())
  );

  return (
    <Dialog open={open} onClose={onClose} maxWidth="md" fullWidth>
      <DialogTitle>Gerenciar Variáveis do Fluxo</DialogTitle>
      <DialogContent dividers>
        <Tabs value={tab} onChange={(_, v) => setTab(v)} style={{ marginBottom: 12 }}>
          <Tab label={`Variáveis do Sistema (${vars.length})`} />
        </Tabs>
        <TextField
          fullWidth
          size="small"
          variant="outlined"
          placeholder="Buscar variável por nome ou categoria..."
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          style={{ marginBottom: 12 }}
        />
        <Box display="grid" style={{ gridTemplateColumns: "1fr 1fr", gap: 8, maxHeight: 360, overflowY: "auto" }}>
          {filtered.map((v) => (
            <Box
              key={v.key}
              display="flex"
              alignItems="center"
              justifyContent="space-between"
              p={1}
              style={{ border: "1px solid #e5e7eb", borderRadius: 8 }}
            >
              <div>
                <Typography variant="body2" style={{ fontWeight: 600 }}>
                  {`{{${v.key}}}`}
                </Typography>
                <Typography variant="caption" color="textSecondary">
                  {v.category} • {v.label} (ex: {v.example})
                </Typography>
              </div>
              <IconButton
                size="small"
                title="Copiar variável"
                onClick={() => {
                  navigator.clipboard?.writeText(`{{${v.key}}}`);
                  toast.success(`Copiado: {{${v.key}}}`);
                }}
              >
                <FileCopy fontSize="small" />
              </IconButton>
            </Box>
          ))}
        </Box>
      </DialogContent>
      <DialogActions>
        <Button onClick={onClose}>Fechar</Button>
      </DialogActions>
    </Dialog>
  );
};

export const FlowBuilderLogsDialog = ({ open, onClose, flowId }) => {
  const [logs, setLogs] = useState([]);

  useEffect(() => {
    if (!open || !flowId) return;
    api
      .get(`/flowbuilder/${flowId}/logs`)
      .then((r) => setLogs(Array.isArray(r.data?.logs) ? r.data.logs : []))
      .catch(() => setLogs([]));
  }, [open, flowId]);

  return (
    <Dialog open={open} onClose={onClose} maxWidth="md" fullWidth>
      <DialogTitle>Logs de Execução do Fluxo</DialogTitle>
      <DialogContent dividers>
        {logs.length === 0 ? (
          <Typography variant="body2" color="textSecondary">
            Nenhuma execução registrada para este fluxo ainda.
          </Typography>
        ) : (
          <Box display="flex" flexDirection="column" style={{ gap: 8, maxHeight: 400, overflowY: "auto" }}>
            {logs.map((log) => (
              <Box
                key={log.id}
                display="flex"
                alignItems="center"
                justifyContent="space-between"
                p={1}
                style={{ border: "1px solid #e5e7eb", borderRadius: 8 }}
              >
                <div>
                  <Typography variant="body2" style={{ fontWeight: 600 }}>
                    {log.nodeLabel || log.nodeType} ({log.nodeType})
                  </Typography>
                  <Typography variant="caption" color="textSecondary">
                    {log.contactName ? `${log.contactName} • ` : ""}
                    {log.ticketId ? `Ticket #${log.ticketId} • ` : ""}
                    {log.timestamp ? new Date(log.timestamp).toLocaleString("pt-BR") : ""}
                  </Typography>
                </div>
                <Chip size="small" label={log.status || "ok"} />
              </Box>
            ))}
          </Box>
        )}
      </DialogContent>
      <DialogActions>
        <Button onClick={onClose}>Fechar</Button>
      </DialogActions>
    </Dialog>
  );
};
