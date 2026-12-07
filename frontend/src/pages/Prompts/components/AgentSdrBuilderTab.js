import React, { useEffect, useMemo, useRef, useState } from "react";
import {
  Box,
  Button,
  Chip,
  CircularProgress,
  Divider,
  FormControl,
  IconButton,
  InputLabel,
  MenuItem,
  Paper,
  Select,
  Switch,
  TextField,
  Typography
} from "@material-ui/core";
import {
  CheckCircleOutline,
  ErrorOutline,
  PlayArrow,
  Refresh,
  Send,
  AutoAwesome,
  ChevronRight,
  ChevronLeft,
  Add
} from "@material-ui/icons";
import { toast } from "react-toastify";
import api from "../../../services/api";
import useGeminiIntegration from "../../../hooks/useGeminiIntegration";
import { STANDARD_SCRIPT_VARIABLES } from "../agentScriptConstants";
import {
  parseSdrScriptStages,
  splitResponseIntoBubbles
} from "../sdrScriptParser";
import {
  BEECREDI_DEFAULT_MEDIAS,
  BEECREDI_DEFAULT_SCHEDULE,
  buildBeeCrediTemplatePayload
} from "../beecrediSdrTemplate";

const DARK_SURFACE = "#0f172a";
const DARK_CARD = "#111c33";
const DARK_BORDER = "rgba(148, 163, 184, 0.2)";
const DARK_INPUT_BG = "rgba(15, 23, 42, 0.72)";

const DARK_FIELD_SX = {
  backgroundColor: DARK_INPUT_BG,
  borderRadius: 10,
  color: "#f8fafc"
};

export default function AgentSdrBuilderTab({
  v2,
  promptId,
  updateV2,
  updateAgent,
  onSaveAgent,
  saving
}) {
  const gemini = useGeminiIntegration();
  const [centerTab, setCenterTab] = useState("roteiro"); // "roteiro" | "contexto" | "simulador"
  const [copilotOpen, setCopilotOpen] = useState(true);

  // Estado Gemini
  const [geminiLoading, setGeminiLoading] = useState(true);
  const [geminiValidating, setGeminiValidating] = useState(false);
  const [geminiApiKeyInput, setGeminiApiKeyInput] = useState("");
  const [geminiModel, setGeminiModel] = useState("gemini-flash-latest");
  const [availableModels, setAvailableModels] = useState([
    "gemini-flash-latest",
    "gemini-2.5-flash",
    "gemini-2.5-pro",
    "gemini-2.0-flash"
  ]);
  const [validation, setValidation] = useState(null);

  // Estado SDR local sincronizado com v2
  const sdrMeta = v2?.sdrConfig || {};
  const [representativeName, setRepresentativeName] = useState(
    sdrMeta.representativeName || "Afonso Neto — BeeCredi"
  );
  const [tone, setTone] = useState(sdrMeta.tone || "Consultivo, objetivo e cordial");
  const [schedule, setSchedule] = useState(
    sdrMeta.schedule || BEECREDI_DEFAULT_SCHEDULE
  );
  const [medias, setMedias] = useState(
    Array.isArray(sdrMeta.medias) && sdrMeta.medias.length
      ? sdrMeta.medias
      : BEECREDI_DEFAULT_MEDIAS
  );
  const [autoMovePipeline, setAutoMovePipeline] = useState(
    sdrMeta.autoMovePipeline !== false
  );
  const [webhookUrl, setWebhookUrl] = useState(sdrMeta.webhookUrl || "");

  // Nova mídia rápida
  const [newMediaKey, setNewMediaKey] = useState("");
  const [newMediaTitle, setNewMediaTitle] = useState("");
  const [newMediaUrl, setNewMediaUrl] = useState("");

  // Autocomplete * e # no editor de roteiro
  const scriptRef = useRef(null);
  const [autocomplete, setAutocomplete] = useState(null); // { trigger: "*" | "#", query: string, startIdx: number }

  // Simulador ao vivo
  const [simMessages, setSimMessages] = useState([]);
  const [simInput, setSimInput] = useState("");
  const [simLoading, setSimLoading] = useState(false);
  const [simState, setSimState] = useState(null);

  // Copiloto lateral
  const [copilotMessages, setCopilotMessages] = useState([
    {
      role: "assistant",
      content:
        "Olá! Sou seu Copiloto SDR. Posso escrever etapas no formato de bolhas (---, —, *variáveis, #mídias), gerar respostas para objeções ou revisar seu Contexto."
    }
  ]);
  const [copilotInput, setCopilotInput] = useState("");
  const [copilotLoading, setCopilotLoading] = useState(false);

  const scriptText = v2?.attendanceFlow?.script || "";
  const contextText = v2?.generalRules || "";

  const stages = useMemo(() => parseSdrScriptStages(scriptText), [scriptText]);

  const syncSdrConfig = (patch) => {
    updateV2({
      sdrConfig: {
        representativeName,
        tone,
        schedule,
        medias,
        autoMovePipeline,
        webhookUrl,
        ...(v2?.sdrConfig || {}),
        ...patch
      }
    });
  };

  useEffect(() => {
    let cancelled = false;
    (async () => {
      setGeminiLoading(true);
      try {
        const data = await gemini.getIntegration();
        if (cancelled) return;
        if (data?.defaultModel) setGeminiModel(data.defaultModel);
        if (Array.isArray(data?.availableModels) && data.availableModels.length > 0) {
          setAvailableModels(data.availableModels);
        }
        if (data?.validation) setValidation(data.validation);
      } catch {
        /* ignore */
      } finally {
        if (!cancelled) setGeminiLoading(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [gemini]);

  const handleValidateGemini = async () => {
    setGeminiValidating(true);
    try {
      const payload = { model: geminiModel || "gemini-flash-latest" };
      if (geminiApiKeyInput.trim()) {
        payload.apiKey = geminiApiKeyInput.trim();
      }
      const res = await gemini.validateKey(payload);
      setValidation(res);
      if (Array.isArray(res?.availableModels) && res.availableModels.length > 0) {
        setAvailableModels(res.availableModels);
      }
      if (res?.ok) {
        if (res.activeModel) setGeminiModel(res.activeModel);
        updateAgent({ model: res.activeModel || geminiModel });
        setGeminiApiKeyInput("");
        toast.success(res.message || "Chave Gemini validada!");
      } else {
        toast.error(res?.message || "Falha na validação da chave Gemini.");
      }
    } catch (e) {
      toast.error(
        e?.response?.data?.error ||
          e?.response?.data?.message ||
          e?.message ||
          "Erro ao validar chave Gemini."
      );
    } finally {
      setGeminiValidating(false);
    }
  };

  const handleLoadBeeCrediTemplate = () => {
    const tpl = buildBeeCrediTemplatePayload();
    updateAgent({
      name: tpl.agentName,
      model: geminiModel || "gemini-flash-latest"
    });
    setRepresentativeName(tpl.representativeName);
    setTone(tpl.tone);
    setSchedule(tpl.schedule);
    setMedias(tpl.medias);
    updateV2({
      generalRules: tpl.context,
      attendanceFlow: {
        ...(v2?.attendanceFlow || {}),
        script: tpl.script
      },
      sdrConfig: {
        representativeName: tpl.representativeName,
        tone: tpl.tone,
        schedule: tpl.schedule,
        medias: tpl.medias,
        autoMovePipeline,
        webhookUrl
      }
    });
    toast.success("Template Padrão BeeCredi (B2B + B2C) carregado!");
  };

  const handleScriptChange = (e) => {
    const val = e.target.value;
    const cursor = e.target.selectionStart || val.length;
    updateV2({
      attendanceFlow: {
        ...(v2?.attendanceFlow || {}),
        script: val
      }
    });

    const beforeCursor = val.slice(0, cursor);
    const match = beforeCursor.match(/([*#])([a-zA-Z0-9_-]*)$/);
    if (match) {
      setAutocomplete({
        trigger: match[1],
        query: match[2].toLowerCase(),
        startIdx: cursor - match[0].length,
        endIdx: cursor
      });
    } else {
      setAutocomplete(null);
    }
  };

  const insertTokenAtCursor = (token) => {
    if (!autocomplete) return;
    const next =
      scriptText.slice(0, autocomplete.startIdx) +
      token +
      " " +
      scriptText.slice(autocomplete.endIdx);
    updateV2({
      attendanceFlow: {
        ...(v2?.attendanceFlow || {}),
        script: next
      }
    });
    setAutocomplete(null);
    setTimeout(() => scriptRef.current?.focus(), 20);
  };

  const autocompleteItems = useMemo(() => {
    if (!autocomplete) return [];
    if (autocomplete.trigger === "*") {
      return STANDARD_SCRIPT_VARIABLES.filter(
        (v) =>
          v.key.toLowerCase().includes(autocomplete.query) ||
          v.label.toLowerCase().includes(autocomplete.query)
      ).map((v) => ({
        token: `*${v.key}`,
        label: `*${v.key}`,
        sub: v.label
      }));
    }
    return medias
      .filter(
        (m) =>
          m.key.toLowerCase().includes(autocomplete.query) ||
          (m.title || "").toLowerCase().includes(autocomplete.query)
      )
      .map((m) => ({
        token: `#${m.key}`,
        label: `#${m.key}`,
        sub: m.title
      }));
  }, [autocomplete, medias]);

  const handleAddMedia = () => {
    const cleanKey = newMediaKey
      .trim()
      .replace(/^#/, "")
      .toLowerCase()
      .replace(/[^a-z0-9_-]/g, "_");
    if (!cleanKey) {
      toast.warn("Informe um identificador para a mídia (ex.: resumo_beecredi).");
      return;
    }
    const next = [
      ...medias.filter((m) => m.key !== cleanKey),
      {
        key: cleanKey,
        title: newMediaTitle.trim() || cleanKey,
        url: newMediaUrl.trim(),
        kind: "document"
      }
    ];
    setMedias(next);
    syncSdrConfig({ medias: next });
    setNewMediaKey("");
    setNewMediaTitle("");
    setNewMediaUrl("");
  };

  const handleSendSimulation = async () => {
    const text = simInput.trim();
    if (!text) return;
    if (!validation?.ok) {
      toast.warn("Valide sua chave Gemini antes de testar no simulador ao vivo.");
      return;
    }
    const nextUser = { role: "user", content: text };
    const updatedHistory = [...simMessages, nextUser];
    setSimMessages(updatedHistory);
    setSimInput("");
    setSimLoading(true);
    try {
      const { data } = await api.post("/agent/respond", {
        promptId: promptId || undefined,
        simulateOnly: true,
        model: geminiModel,
        agentName: v2?.agent?.name || "Agente SDR",
        representativeName,
        tone,
        context: contextText,
        script: scriptText,
        schedule,
        medias,
        messages: updatedHistory.map((m) => ({
          role: m.role,
          content: m.content
        }))
      });
      const bubbles = Array.isArray(data?.bubbles) && data.bubbles.length
        ? data.bubbles
        : splitResponseIntoBubbles(data?.reply || "");
      setSimMessages((prev) => [
        ...prev,
        {
          role: "assistant",
          content: data?.reply || "",
          bubbles,
          stage: data?.currentStage,
          paused: data?.paused
        }
      ]);
      if (data?.extracted) {
        setSimState(data);
      }
    } catch (e) {
      toast.error(
        e?.response?.data?.error ||
          e?.response?.data?.message ||
          "Falha ao executar simulação SDR."
      );
    } finally {
      setSimLoading(false);
    }
  };

  const askCopilot = async (customPrompt) => {
    const q = String(customPrompt || copilotInput).trim();
    if (!q) return;
    const nextHistory = [...copilotMessages, { role: "user", content: q }];
    setCopilotMessages(nextHistory);
    if (!customPrompt) setCopilotInput("");
    setCopilotLoading(true);
    try {
      const systemInstruction = `Você é o Copiloto Especialista em Agentes SDR (estilo WhatsApp em bolhas) do CRM Vértice / BeeCredi.
Contexto atual do usuário:
- Agente: ${v2?.agent?.name || "Sem nome"} (${representativeName})
- Tom: ${tone}
- Agenda disponível: ${schedule?.slotsText || ""} | Link: ${schedule?.bookingLink || ""}
- Variáveis disponíveis: ${STANDARD_SCRIPT_VARIABLES.map((v) => `*${v.key}`).join(", ")}
- Mídias disponíveis: ${medias.map((m) => `#${m.key}`).join(", ")}

CONTEXTO ATUAL DO AGENTE:
${contextText || "(vazio)"}

ROTEIRO ATUAL DO AGENTE:
${scriptText || "(vazio)"}

REGRAS DE FORMATAÇÃO QUANDO GERAR ROTEIRO:
- Use "---" ou "# ETAPA X — NOME" para separar etapas.
- Use linha em branco (\\n\\n) para separar bolhas.
- Use "—" em linha isolada para quebra visual na mesma bolha.
- Use *variavel e #midia exatamente com esses prefixos.`;

      const res = await gemini.chat({
        model: geminiModel || "gemini-flash-latest",
        systemInstruction,
        messages: nextHistory.map((m) => ({
          role: m.role === "assistant" ? "assistant" : "user",
          content: m.content
        }))
      });
      setCopilotMessages((prev) => [
        ...prev,
        { role: "assistant", content: res?.text || "Sem resposta." }
      ]);
    } catch (e) {
      toast.error(
        e?.response?.data?.error ||
          e?.response?.data?.message ||
          "Valide sua chave Gemini para usar o Copiloto."
      );
    } finally {
      setCopilotLoading(false);
    }
  };

  const applyCopilotToScript = (text, mode = "append") => {
    const next =
      mode === "replace"
        ? text
        : [scriptText, text].filter(Boolean).join("\n\n---\n");
    updateV2({
      attendanceFlow: {
        ...(v2?.attendanceFlow || {}),
        script: next
      }
    });
    setCenterTab("roteiro");
    toast.success("Sugestão aplicada no Roteiro!");
  };

  const applyCopilotToContext = (text) => {
    updateV2({
      generalRules: [contextText, text].filter(Boolean).join("\n\n")
    });
    setCenterTab("contexto");
    toast.success("Sugestão aplicada no Contexto!");
  };

  return (
    <Box
      style={{
        background: DARK_SURFACE,
        color: "#f8fafc",
        borderRadius: 16,
        padding: 16,
        border: `1px solid ${DARK_BORDER}`
      }}
    >
      {/* Barra superior */}
      <Box
        display="flex"
        flexWrap="wrap"
        alignItems="center"
        justifyContent="space-between"
        style={{ gap: 12, marginBottom: 16 }}
      >
        <Box>
          <Typography variant="h6" style={{ fontWeight: 700, color: "#f8fafc" }}>
            Construtor & Orquestrador SDR (Google Gemini)
          </Typography>
          <Typography variant="caption" style={{ color: "#94a3b8" }}>
            Configure identidade, agenda, variáveis (*), mídias (#), roteiro em bolhas e valide com o Copiloto ao vivo.
          </Typography>
        </Box>
        <Box display="flex" flexWrap="wrap" alignItems="center" style={{ gap: 8 }}>
          <Button
            size="small"
            variant="outlined"
            onClick={handleLoadBeeCrediTemplate}
            startIcon={<AutoAwesome fontSize="small" />}
            style={{
              color: "#38bdf8",
              borderColor: "rgba(56,189,248,0.45)",
              textTransform: "none",
              fontWeight: 600,
              borderRadius: 10
            }}
          >
            Carregar Template Padrão (BeeCredi B2B + B2C)
          </Button>
          <Button
            size="small"
            variant="outlined"
            onClick={() => setCopilotOpen((o) => !o)}
            endIcon={copilotOpen ? <ChevronRight /> : <ChevronLeft />}
            style={{
              color: "#cbd5e1",
              borderColor: DARK_BORDER,
              textTransform: "none",
              borderRadius: 10
            }}
          >
            {copilotOpen ? "Ocultar Copiloto" : "Abrir Copiloto"}
          </Button>
          {onSaveAgent ? (
            <Button
              size="small"
              variant="contained"
              color="primary"
              disabled={saving}
              onClick={() => {
                if (!validation?.ok) {
                  toast.warn(
                    "Atenção: valide sua chave Gemini na coluna esquerda antes de ativar o agente."
                  );
                }
                onSaveAgent();
              }}
              style={{ textTransform: "none", fontWeight: 700, borderRadius: 10 }}
            >
              {saving ? "Salvando..." : "Salvar Agente SDR"}
            </Button>
          ) : null}
        </Box>
      </Box>

      {/* Grid de 3 colunas */}
      <Box
        style={{
          display: "grid",
          gridTemplateColumns: copilotOpen
            ? "minmax(280px, 330px) minmax(0, 1fr) minmax(290px, 350px)"
            : "minmax(280px, 340px) minmax(0, 1fr)",
          gap: 14,
          alignItems: "start"
        }}
      >
        {/* ÁREA ESQUERDA */}
        <Paper
          elevation={0}
          style={{
            background: DARK_CARD,
            border: `1px solid ${DARK_BORDER}`,
            borderRadius: 14,
            padding: 14,
            display: "flex",
            flexDirection: "column",
            gap: 12
          }}
        >
          <Typography variant="subtitle2" style={{ fontWeight: 700, color: "#e2e8f0" }}>
            1. Conexão Gemini & Identidade
          </Typography>

          {geminiLoading ? (
            <CircularProgress size={20} />
          ) : (
            <Box display="flex" flexDirection="column" style={{ gap: 8 }}>
              {validation?.ok ? (
                <Chip
                  size="small"
                  icon={<CheckCircleOutline style={{ color: "#10b981" }} />}
                  label={validation.message || `Chave Validada • ${geminiModel}`}
                  style={{
                    backgroundColor: "rgba(16,185,129,0.16)",
                    color: "#34d399",
                    fontWeight: 600,
                    justifyContent: "flex-start"
                  }}
                />
              ) : (
                <Chip
                  size="small"
                  icon={<ErrorOutline style={{ color: "#f87171" }} />}
                  label={
                    validation?.message
                      ? `Falha: ${validation.message}`
                      : "Chave Gemini não validada"
                  }
                  style={{
                    backgroundColor: "rgba(239,68,68,0.16)",
                    color: "#fca5a5",
                    fontWeight: 600,
                    justifyContent: "flex-start"
                  }}
                />
              )}

              <TextField
                size="small"
                variant="outlined"
                label="API Key Gemini (opcional se já salva)"
                placeholder="AQ.Ab... ou AIza..."
                value={geminiApiKeyInput}
                onChange={(e) => setGeminiApiKeyInput(e.target.value)}
                InputProps={{ style: DARK_FIELD_SX }}
                InputLabelProps={{ style: { color: "#94a3b8" } }}
              />

              <FormControl size="small" variant="outlined" fullWidth>
                <InputLabel style={{ color: "#94a3b8" }}>Modelo Gemini</InputLabel>
                <Select
                  value={
                    availableModels.includes(geminiModel)
                      ? geminiModel
                      : availableModels[0] || "gemini-flash-latest"
                  }
                  onChange={(e) => {
                    setGeminiModel(e.target.value);
                    updateAgent({ model: e.target.value });
                  }}
                  label="Modelo Gemini"
                  style={DARK_FIELD_SX}
                >
                  {availableModels.map((m) => (
                    <MenuItem key={m} value={m}>
                      {m}
                    </MenuItem>
                  ))}
                </Select>
              </FormControl>

              <Button
                size="small"
                variant="outlined"
                disabled={geminiValidating}
                onClick={handleValidateGemini}
                startIcon={
                  geminiValidating ? <CircularProgress size={14} /> : <Refresh fontSize="small" />
                }
                style={{
                  color: "#38bdf8",
                  borderColor: "rgba(56,189,248,0.45)",
                  textTransform: "none",
                  fontWeight: 600,
                  borderRadius: 10
                }}
              >
                {geminiValidating
                  ? "Validando..."
                  : validation?.ok
                    ? "Revalidar Agora"
                    : "Testar e Validar Chave Gemini"}
              </Button>
            </Box>
          )}

          <Divider style={{ backgroundColor: DARK_BORDER }} />

          <TextField
            size="small"
            variant="outlined"
            label="Nome do Agente"
            value={v2?.agent?.name || ""}
            onChange={(e) => updateAgent({ name: e.target.value })}
            InputProps={{ style: DARK_FIELD_SX }}
            InputLabelProps={{ style: { color: "#94a3b8" } }}
          />
          <TextField
            size="small"
            variant="outlined"
            label="Representante / Operação"
            value={representativeName}
            onChange={(e) => {
              setRepresentativeName(e.target.value);
              syncSdrConfig({ representativeName: e.target.value });
            }}
            InputProps={{ style: DARK_FIELD_SX }}
            InputLabelProps={{ style: { color: "#94a3b8" } }}
          />
          <TextField
            size="small"
            variant="outlined"
            label="Tom de Voz"
            value={tone}
            onChange={(e) => {
              setTone(e.target.value);
              syncSdrConfig({ tone: e.target.value });
            }}
            InputProps={{ style: DARK_FIELD_SX }}
            InputLabelProps={{ style: { color: "#94a3b8" } }}
          />

          <Divider style={{ backgroundColor: DARK_BORDER }} />

          <Typography variant="subtitle2" style={{ fontWeight: 700, color: "#e2e8f0" }}>
            2. Agenda (*link_agendamento / *horarios_disponiveis)
          </Typography>
          <TextField
            size="small"
            variant="outlined"
            label="Link de Agendamento"
            value={schedule.bookingLink || ""}
            onChange={(e) => {
              const next = { ...schedule, bookingLink: e.target.value };
              setSchedule(next);
              syncSdrConfig({ schedule: next });
            }}
            InputProps={{ style: DARK_FIELD_SX }}
            InputLabelProps={{ style: { color: "#94a3b8" } }}
          />
          <TextField
            size="small"
            variant="outlined"
            multiline
            minRows={2}
            label="Dias e Horários Disponibilizados"
            value={schedule.slotsText || ""}
            onChange={(e) => {
              const next = { ...schedule, slotsText: e.target.value };
              setSchedule(next);
              syncSdrConfig({ schedule: next });
            }}
            helperText="Regra rígida: nunca inventar horários fora desta lista."
            FormHelperTextProps={{ style: { color: "#fbbf24" } }}
            InputProps={{ style: DARK_FIELD_SX }}
            InputLabelProps={{ style: { color: "#94a3b8" } }}
          />

          <Divider style={{ backgroundColor: DARK_BORDER }} />

          <Typography variant="subtitle2" style={{ fontWeight: 700, color: "#e2e8f0" }}>
            3. Variáveis (*) & Mídias (#)
          </Typography>
          <Box display="flex" flexWrap="wrap" style={{ gap: 4 }}>
            {STANDARD_SCRIPT_VARIABLES.slice(0, 7).map((v) => (
              <Chip
                key={v.key}
                size="small"
                label={`*${v.key}`}
                style={{
                  backgroundColor: "rgba(13,148,136,0.22)",
                  color: "#5eead4",
                  fontSize: "0.72rem"
                }}
              />
            ))}
          </Box>
          <Box display="flex" flexWrap="wrap" style={{ gap: 4 }}>
            {medias.map((m) => (
              <Chip
                key={m.key}
                size="small"
                label={`#${m.key}`}
                onDelete={() => {
                  const next = medias.filter((item) => item.key !== m.key);
                  setMedias(next);
                  syncSdrConfig({ medias: next });
                }}
                style={{
                  backgroundColor: "rgba(236,72,153,0.2)",
                  color: "#f472b6",
                  fontSize: "0.72rem"
                }}
              />
            ))}
          </Box>
          <Box display="flex" style={{ gap: 6 }}>
            <TextField
              size="small"
              variant="outlined"
              placeholder="#id_midia"
              value={newMediaKey}
              onChange={(e) => setNewMediaKey(e.target.value)}
              InputProps={{ style: DARK_FIELD_SX }}
            />
            <TextField
              size="small"
              variant="outlined"
              placeholder="Título / URL"
              value={newMediaTitle}
              onChange={(e) => setNewMediaTitle(e.target.value)}
              InputProps={{ style: DARK_FIELD_SX }}
            />
            <IconButton
              size="small"
              onClick={handleAddMedia}
              style={{ color: "#38bdf8", border: `1px solid ${DARK_BORDER}`, borderRadius: 8 }}
            >
              <Add fontSize="small" />
            </IconButton>
          </Box>

          <Divider style={{ backgroundColor: DARK_BORDER }} />

          <Typography variant="subtitle2" style={{ fontWeight: 700, color: "#e2e8f0" }}>
            4. Automação CRM (Pipeline)
          </Typography>
          <Box display="flex" alignItems="center" justifyContent="space-between">
            <Typography variant="caption" style={{ color: "#cbd5e1" }}>
              Mover para "Reunião Agendada" ao coletar os 4 dados
            </Typography>
            <Switch
              size="small"
              color="primary"
              checked={autoMovePipeline}
              onChange={(e) => {
                setAutoMovePipeline(e.target.checked);
                syncSdrConfig({ autoMovePipeline: e.target.checked });
              }}
            />
          </Box>
          <TextField
            size="small"
            variant="outlined"
            label="Webhook opcional (WhatsApp / Calendar)"
            value={webhookUrl}
            onChange={(e) => {
              setWebhookUrl(e.target.value);
              syncSdrConfig({ webhookUrl: e.target.value });
            }}
            InputProps={{ style: DARK_FIELD_SX }}
            InputLabelProps={{ style: { color: "#94a3b8" } }}
          />
        </Paper>

        {/* ÁREA CENTRAL */}
        <Paper
          elevation={0}
          style={{
            background: DARK_CARD,
            border: `1px solid ${DARK_BORDER}`,
            borderRadius: 14,
            padding: 14,
            display: "flex",
            flexDirection: "column",
            gap: 12,
            minWidth: 0
          }}
        >
          <Box display="flex" flexWrap="wrap" style={{ gap: 8 }}>
            {[
              { id: "roteiro", label: "Roteiro (Etapas & Bolhas)" },
              { id: "contexto", label: "Contexto & Guardrails" },
              { id: "simulador", label: "Simulador ao Vivo" }
            ].map((t) => (
              <Button
                key={t.id}
                size="small"
                variant={centerTab === t.id ? "contained" : "outlined"}
                color={centerTab === t.id ? "primary" : "default"}
                onClick={() => setCenterTab(t.id)}
                style={{
                  textTransform: "none",
                  borderRadius: 10,
                  fontWeight: 600,
                  color: centerTab === t.id ? "#fff" : "#cbd5e1",
                  borderColor: DARK_BORDER
                }}
              >
                {t.label}
              </Button>
            ))}
          </Box>

          {centerTab === "roteiro" && (
            <Box display="flex" flexDirection="column" style={{ gap: 12, position: "relative" }}>
              <Typography variant="caption" style={{ color: "#94a3b8" }}>
                Sintaxe: <code>---</code> ou <code># ETAPA X</code> separa etapas · Linha em branco (<code>\n\n</code>) cria nova bolha · <code>—</code> cria quebra visual · Digite <code>*</code> para variáveis ou <code>#</code> para mídias.
              </Typography>

              <TextField
                inputRef={scriptRef}
                multiline
                minRows={12}
                variant="outlined"
                fullWidth
                placeholder="# ETAPA 1 — BOAS-VINDAS..."
                value={scriptText}
                onChange={handleScriptChange}
                InputProps={{
                  style: {
                    ...DARK_FIELD_SX,
                    fontFamily: "monospace",
                    fontSize: "0.84rem",
                    lineHeight: 1.55
                  }
                }}
              />

              {autocomplete && autocompleteItems.length > 0 && (
                <Paper
                  elevation={6}
                  style={{
                    background: "#1e293b",
                    border: `1px solid ${DARK_BORDER}`,
                    borderRadius: 10,
                    padding: 6,
                    maxHeight: 200,
                    overflowY: "auto"
                  }}
                >
                  {autocompleteItems.map((item) => (
                    <Box
                      key={item.token}
                      onClick={() => insertTokenAtCursor(item.token)}
                      style={{
                        padding: "6px 10px",
                        borderRadius: 8,
                        cursor: "pointer",
                        display: "flex",
                        justifyContent: "space-between",
                        color: "#f8fafc"
                      }}
                    >
                      <span style={{ fontWeight: 700, color: "#38bdf8" }}>{item.label}</span>
                      <span style={{ fontSize: "0.75rem", color: "#94a3b8" }}>{item.sub}</span>
                    </Box>
                  ))}
                </Paper>
              )}

              {/* Preview visual de bolhas */}
              <Box>
                <Typography
                  variant="caption"
                  style={{ color: "#94a3b8", fontWeight: 700, display: "block", marginBottom: 8 }}
                >
                  Preview em Bolhas ({stages.length} etapas detectadas)
                </Typography>
                <Box display="flex" flexDirection="column" style={{ gap: 10, maxHeight: 340, overflowY: "auto" }}>
                  {stages.map((st) => (
                    <Box
                      key={st.id}
                      style={{
                        padding: 10,
                        borderRadius: 10,
                        background: "rgba(15,23,42,0.55)",
                        border: `1px solid ${DARK_BORDER}`
                      }}
                    >
                      <Typography
                        variant="caption"
                        style={{ color: "#38bdf8", fontWeight: 700, display: "block", marginBottom: 6 }}
                      >
                        {st.title}
                      </Typography>
                      <Box display="flex" flexDirection="column" style={{ gap: 6 }}>
                        {st.bubbles.map((b, idx) => (
                          <Box
                            key={idx}
                            style={{
                              alignSelf: "flex-start",
                              maxWidth: "90%",
                              background: "#065f46",
                              color: "#ecfdf5",
                              padding: "8px 12px",
                              borderRadius: "12px 12px 12px 4px",
                              fontSize: "0.82rem",
                              whiteSpace: "pre-wrap"
                            }}
                          >
                            {b}
                          </Box>
                        ))}
                      </Box>
                    </Box>
                  ))}
                </Box>
              </Box>
            </Box>
          )}

          {centerTab === "contexto" && (
            <Box display="flex" flexDirection="column" style={{ gap: 10 }}>
              <Typography variant="caption" style={{ color: "#94a3b8" }}>
                Defina objetivo principal do SDR, quando seguir as etapas, quando pausar para pedidos vagos/objeções e guardrails comerciais.
              </Typography>
              <TextField
                multiline
                minRows={18}
                variant="outlined"
                fullWidth
                value={contextText}
                onChange={(e) => updateV2({ generalRules: e.target.value })}
                InputProps={{
                  style: {
                    ...DARK_FIELD_SX,
                    fontSize: "0.85rem",
                    lineHeight: 1.6
                  }
                }}
              />
            </Box>
          )}

          {centerTab === "simulador" && (
            <Box display="flex" flexDirection="column" style={{ gap: 10 }}>
              <Box
                style={{
                  minHeight: 320,
                  maxHeight: 420,
                  overflowY: "auto",
                  padding: 12,
                  borderRadius: 12,
                  background: "rgba(15,23,42,0.65)",
                  border: `1px solid ${DARK_BORDER}`,
                  display: "flex",
                  flexDirection: "column",
                  gap: 8
                }}
              >
                {simMessages.length === 0 ? (
                  <Typography variant="body2" style={{ color: "#64748b", textAlign: "center", marginTop: 40 }}>
                    Envie uma mensagem como lead (ex.: "oi", "tenho uma clínica odontológica", "quero agendar") para testar o fluxo em bolhas.
                  </Typography>
                ) : (
                  simMessages.map((m, idx) =>
                    m.role === "user" ? (
                      <Box
                        key={idx}
                        style={{
                          alignSelf: "flex-end",
                          maxWidth: "80%",
                          background: "#1d4ed8",
                          color: "#eff6ff",
                          padding: "8px 12px",
                          borderRadius: "12px 12px 4px 12px",
                          fontSize: "0.84rem"
                        }}
                      >
                        {m.content}
                      </Box>
                    ) : (
                      <Box key={idx} display="flex" flexDirection="column" style={{ gap: 5 }}>
                        {m.stage ? (
                          <Typography variant="caption" style={{ color: "#38bdf8" }}>
                            {m.stage} {m.paused ? "• (Fluxo pausado para entender pedido)" : ""}
                          </Typography>
                        ) : null}
                        {(m.bubbles?.length ? m.bubbles : [m.content]).map((b, bi) => (
                          <Box
                            key={bi}
                            style={{
                              alignSelf: "flex-start",
                              maxWidth: "84%",
                              background: "#065f46",
                              color: "#ecfdf5",
                              padding: "8px 12px",
                              borderRadius: "12px 12px 12px 4px",
                              fontSize: "0.84rem",
                              whiteSpace: "pre-wrap"
                            }}
                          >
                            {b}
                          </Box>
                        ))}
                      </Box>
                    )
                  )
                )}
              </Box>

              {simState?.extracted ? (
                <Box
                  style={{
                    padding: 10,
                    borderRadius: 10,
                    background: "rgba(14,165,233,0.12)",
                    border: "1px solid rgba(14,165,233,0.3)",
                    fontSize: "0.76rem",
                    color: "#bae6fd"
                  }}
                >
                  <strong>Dados extraídos:</strong>{" "}
                  {JSON.stringify(simState.extracted)}
                </Box>
              ) : null}

              <Box display="flex" style={{ gap: 8 }}>
                <TextField
                  size="small"
                  fullWidth
                  variant="outlined"
                  placeholder="Digite como um lead no WhatsApp..."
                  value={simInput}
                  onChange={(e) => setSimInput(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === "Enter" && !e.shiftKey) {
                      e.preventDefault();
                      handleSendSimulation();
                    }
                  }}
                  InputProps={{ style: DARK_FIELD_SX }}
                />
                <Button
                  variant="contained"
                  color="primary"
                  disabled={simLoading}
                  onClick={handleSendSimulation}
                  startIcon={simLoading ? <CircularProgress size={14} /> : <PlayArrow />}
                  style={{ textTransform: "none", borderRadius: 10, fontWeight: 600 }}
                >
                  Enviar
                </Button>
              </Box>
            </Box>
          )}
        </Paper>

        {/* ÁREA DIREITA — COPILOTO */}
        {copilotOpen && (
          <Paper
            elevation={0}
            style={{
              background: DARK_CARD,
              border: `1px solid ${DARK_BORDER}`,
              borderRadius: 14,
              padding: 14,
              display: "flex",
              flexDirection: "column",
              gap: 10
            }}
          >
            <Typography variant="subtitle2" style={{ fontWeight: 700, color: "#e2e8f0" }}>
              Assistente & Ajuda de Configuração
            </Typography>
            <Box display="flex" flexWrap="wrap" style={{ gap: 6 }}>
              {[
                "Objeção: Já parcelamos no boleto",
                "Objeção: Não tenho tempo",
                "Objeção: Já temos solução financeira",
                "Melhorar etapa de agendamento"
              ].map((preset) => (
                <Chip
                  key={preset}
                  size="small"
                  label={preset}
                  onClick={() => askCopilot(preset)}
                  style={{
                    backgroundColor: "rgba(56,189,248,0.14)",
                    color: "#7dd3fc",
                    cursor: "pointer",
                    fontSize: "0.72rem"
                  }}
                />
              ))}
            </Box>

            <Box
              style={{
                minHeight: 280,
                maxHeight: 400,
                overflowY: "auto",
                display: "flex",
                flexDirection: "column",
                gap: 8,
                padding: 8,
                borderRadius: 10,
                background: "rgba(15,23,42,0.55)",
                border: `1px solid ${DARK_BORDER}`
              }}
            >
              {copilotMessages.map((m, idx) => (
                <Box
                  key={idx}
                  style={{
                    alignSelf: m.role === "user" ? "flex-end" : "flex-start",
                    maxWidth: "94%",
                    background: m.role === "user" ? "#1e40af" : "#1e293b",
                    color: "#f8fafc",
                    padding: "8px 10px",
                    borderRadius: 10,
                    fontSize: "0.8rem",
                    whiteSpace: "pre-wrap"
                  }}
                >
                  {m.content}
                  {m.role === "assistant" && idx > 0 ? (
                    <Box display="flex" flexWrap="wrap" style={{ gap: 6, marginTop: 8 }}>
                      <Button
                        size="small"
                        onClick={() => applyCopilotToScript(m.content, "append")}
                        style={{
                          fontSize: "0.7rem",
                          color: "#34d399",
                          textTransform: "none",
                          padding: "2px 6px",
                          border: "1px solid rgba(52,211,153,0.35)"
                        }}
                      >
                        Aplicar no Roteiro
                      </Button>
                      <Button
                        size="small"
                        onClick={() => applyCopilotToContext(m.content)}
                        style={{
                          fontSize: "0.7rem",
                          color: "#38bdf8",
                          textTransform: "none",
                          padding: "2px 6px",
                          border: "1px solid rgba(56,189,248,0.35)"
                        }}
                      >
                        Aplicar no Contexto
                      </Button>
                    </Box>
                  ) : null}
                </Box>
              ))}
            </Box>

            <Box display="flex" style={{ gap: 6 }}>
              <TextField
                size="small"
                fullWidth
                variant="outlined"
                placeholder="Peça ajuda sobre roteiro ou objeções..."
                value={copilotInput}
                onChange={(e) => setCopilotInput(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Enter" && !e.shiftKey) {
                    e.preventDefault();
                    askCopilot();
                  }
                }}
                InputProps={{ style: DARK_FIELD_SX }}
              />
              <IconButton
                disabled={copilotLoading}
                onClick={() => askCopilot()}
                style={{ color: "#38bdf8" }}
              >
                {copilotLoading ? <CircularProgress size={16} /> : <Send fontSize="small" />}
              </IconButton>
            </Box>
          </Paper>
        )}
      </Box>
    </Box>
  );
}
