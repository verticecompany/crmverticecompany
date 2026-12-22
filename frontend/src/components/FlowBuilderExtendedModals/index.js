import React, { useEffect, useState } from "react";
import {
  Box,
  Button,
  Checkbox,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  FormControlLabel,
  IconButton,
  MenuItem,
  TextField,
  Typography
} from "@material-ui/core";
import { Add, Delete } from "@material-ui/icons";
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
