import React, { useEffect, useState } from "react";
import {
  Box,
  Button,
  Checkbox,
  Chip,
  CircularProgress,
  FormControl,
  FormControlLabel,
  InputLabel,
  MenuItem,
  Paper,
  Select,
  TextField,
  Typography
} from "@material-ui/core";
import {
  CheckCircleOutline,
  ErrorOutline,
  PlayArrow,
  Refresh,
  Save
} from "@material-ui/icons";
import { toast } from "react-toastify";
import api from "../../../services/api";

const CAPACITY_LEVELS = [
  {
    id: "economico",
    title: "Econômico / Rápido",
    subtitle: "Menor custo — triagem, respostas diretas e atendimento ágil.",
    examples: "Gemini Flash Latest / GPT-4o Mini / Haiku"
  },
  {
    id: "equilibrado",
    title: "Equilibrado (Padrão)",
    subtitle: "SDR, qualificação consultiva e vendas com ótimo custo-benefício.",
    examples: "Gemini 2.5 Flash / GPT-4o / Sonnet"
  },
  {
    id: "avancado",
    title: "Raciocínio Avançado",
    subtitle: "Máxima força — análises complexas, objeções difíceis e suporte técnico.",
    examples: "Gemini 2.5 Pro / o3-mini / DeepSeek R1"
  }
];

const PROVIDERS = [
  { id: "gemini", label: "Google Gemini (AQ. / AIzaSy)" },
  { id: "openai", label: "OpenAI (GPT)" },
  { id: "anthropic", label: "Anthropic (Claude)" },
  { id: "grok", label: "xAI (Grok)" },
  { id: "groq", label: "GroqCloud" },
  { id: "openrouter", label: "OpenRouter / Custom" }
];

export default function AgentWizardQuickFlow({
  v2,
  promptId,
  queues = [],
  updateV2,
  updateAgent,
  updateIntegration,
  updateBrain,
  onSave,
  saving = false,
  initialStep = 1
}) {
  const [step, setStep] = useState(initialStep);
  const [provider, setProvider] = useState(() => {
    const m = String(v2?.integration?.model || "").toLowerCase();
    if (m.includes("claude")) return "anthropic";
    if (m.includes("grok")) return "grok";
    if (m.includes("gpt") || m.startsWith("o1") || m.startsWith("o3")) return "openai";
    if (m.includes("llama") || m.includes("groq")) return "groq";
    if (m.includes("/")) return "openrouter";
    return "gemini";
  });
  const [keyMode, setKeyMode] = useState(v2?.integration?.apiKey ? "custom" : "company");
  const [customApiKey, setCustomApiKey] = useState(v2?.integration?.apiKey || "");
  const [capacityLevel, setCapacityLevel] = useState(
    v2?.brain?.capacityLevel || "equilibrado"
  );
  const [functions, setFunctions] = useState({
    text: v2?.brain?.fnText !== false,
    audio: Boolean(v2?.brain?.fnAudio),
    kanban: Boolean(v2?.brain?.fnKanban)
  });

  const [validatingKey, setValidatingKey] = useState(false);
  const [keyResult, setKeyResult] = useState(null);

  // Sandbox (Etapa 4)
  const [sandboxMessages, setSandboxMessages] = useState([]);
  const [sandboxInput, setSandboxInput] = useState("");
  const [sandboxLoading, setSandboxLoading] = useState(false);
  const [sandboxModelUsed, setSandboxModelUsed] = useState(v2?.integration?.model || "");

  useEffect(() => {
    setStep(initialStep);
  }, [initialStep]);

  const validateKeyAndResolveModel = async (nextLevel = capacityLevel, nextProvider = provider) => {
    setValidatingKey(true);
    try {
      const { data } = await api.post("/prompt/validate-key", {
        provider: nextProvider,
        apiKey: keyMode === "custom" ? customApiKey.trim() : "",
        capacityLevel: nextLevel
      });
      setKeyResult(data);
      if (data?.recommendedModel) {
        updateIntegration({ model: data.recommendedModel });
        setSandboxModelUsed(data.recommendedModel);
      }
      if (data?.ok) {
        toast.success(data.message || "Chave compatível!");
      } else {
        toast.warn(data?.message || "Não foi possível validar a chave.");
      }
    } catch (e) {
      toast.error(e?.response?.data?.error || e?.message || "Falha ao validar chave.");
    } finally {
      setValidatingKey(false);
    }
  };

  const handleCapacityChange = async (lvl) => {
    setCapacityLevel(lvl);
    updateBrain({ capacityLevel: lvl });
    try {
      const { data } = await api.post("/prompt/validate-key", {
        provider,
        apiKey: keyMode === "custom" ? customApiKey.trim() : "",
        capacityLevel: lvl
      });
      setKeyResult(data);
      if (data?.recommendedModel) {
        updateIntegration({ model: data.recommendedModel });
        setSandboxModelUsed(data.recommendedModel);
      }
    } catch {
      /* ignore */
    }
  };

  const handleSaveAndTest = async () => {
    if (keyMode === "custom" && customApiKey.trim()) {
      updateIntegration({ apiKey: customApiKey.trim() });
    } else if (keyMode === "company") {
      updateIntegration({ apiKey: "" });
    }
    if (onSave) {
      await onSave();
    }
    setStep(4);
  };

  const handleSendSandbox = async () => {
    const text = sandboxInput.trim();
    if (!text) return;
    const nextHistory = [...sandboxMessages, { role: "user", content: text }];
    setSandboxMessages(nextHistory);
    setSandboxInput("");
    setSandboxLoading(true);
    try {
      const { data } = await api.post("/prompt/test-sandbox", {
        promptId: promptId || undefined,
        provider,
        apiKey: keyMode === "custom" ? customApiKey.trim() : "",
        model: v2?.integration?.model || keyResult?.recommendedModel,
        capacityLevel,
        systemPrompt: v2?.generalRules || "",
        functions,
        messages: nextHistory.map((m) => ({ role: m.role, content: m.content }))
      });
      if (data?.modelUsed) setSandboxModelUsed(data.modelUsed);
      setSandboxMessages((prev) => [
        ...prev,
        {
          role: "assistant",
          content: data?.reply || "Sem resposta.",
          modelUsed: data?.modelUsed,
          latencyMs: data?.latencyMs
        }
      ]);
    } catch (e) {
      toast.error(
        e?.response?.data?.error ||
          e?.response?.data?.message ||
          e?.message ||
          "Falha ao testar agente."
      );
    } finally {
      setSandboxLoading(false);
    }
  };

  return (
    <Box display="flex" flexDirection="column" style={{ gap: 16 }}>
      {/* Navegação das 4 Etapas */}
      <Paper
        elevation={0}
        style={{
          padding: "10px 14px",
          borderRadius: 12,
          border: "1px solid rgba(148,163,184,0.22)",
          display: "flex",
          flexWrap: "wrap",
          gap: 8,
          alignItems: "center",
          justifyContent: "space-between"
        }}
      >
        <Box display="flex" flexWrap="wrap" style={{ gap: 8 }}>
          {[
            { n: 1, label: "1. Identidade e Conexão" },
            { n: 2, label: "2. Funções e Nível de IA" },
            { n: 3, label: "3. Roteiro e Contexto" },
            { n: 4, label: "4. Testar Agente (Sandbox)" }
          ].map((item) => (
            <Button
              key={item.n}
              size="small"
              variant={step === item.n ? "contained" : "outlined"}
              color={step === item.n ? "primary" : "default"}
              onClick={() => setStep(item.n)}
              style={{ textTransform: "none", borderRadius: 10, fontWeight: 600 }}
            >
              {item.label}
            </Button>
          ))}
        </Box>
        {v2?.integration?.model ? (
          <Chip
            size="small"
            label={`Modelo automático: ${v2.integration.model}`}
            style={{ fontWeight: 600 }}
          />
        ) : null}
      </Paper>

      {/* ETAPA 1 — IDENTIDADE E CONEXÃO */}
      {step === 1 && (
        <Paper
          elevation={0}
          style={{
            padding: 18,
            borderRadius: 12,
            border: "1px solid rgba(148,163,184,0.22)",
            display: "flex",
            flexDirection: "column",
            gap: 14
          }}
        >
          <Typography variant="subtitle1" style={{ fontWeight: 700 }}>
            Etapa 1 — Identidade e Conexão
          </Typography>

          <Box display="flex" flexWrap="wrap" style={{ gap: 12 }}>
            <TextField
              label="Nome do Agente"
              variant="outlined"
              size="small"
              style={{ flex: "1 1 260px" }}
              value={v2?.agent?.name || ""}
              onChange={(e) => updateAgent({ name: e.target.value })}
            />
            <FormControl variant="outlined" size="small" style={{ flex: "1 1 220px" }}>
              <InputLabel>Fila / Setor</InputLabel>
              <Select
                value={v2?.integration?.queueId || ""}
                onChange={(e) => updateIntegration({ queueId: e.target.value || null })}
                label="Fila / Setor"
              >
                <MenuItem value="">Nenhuma (sem fila fixa)</MenuItem>
                {queues.map((q) => (
                  <MenuItem key={q.id} value={q.id}>
                    {q.name}
                  </MenuItem>
                ))}
              </Select>
            </FormControl>
          </Box>

          <Box display="flex" flexWrap="wrap" style={{ gap: 12 }}>
            <FormControl variant="outlined" size="small" style={{ flex: "1 1 240px" }}>
              <InputLabel>Provedor de IA</InputLabel>
              <Select
                value={provider}
                onChange={(e) => {
                  setProvider(e.target.value);
                  setKeyResult(null);
                }}
                label="Provedor de IA"
              >
                {PROVIDERS.map((p) => (
                  <MenuItem key={p.id} value={p.id}>
                    {p.label}
                  </MenuItem>
                ))}
              </Select>
            </FormControl>

            <FormControl variant="outlined" size="small" style={{ flex: "1 1 240px" }}>
              <InputLabel>Origem da Chave API</InputLabel>
              <Select
                value={keyMode}
                onChange={(e) => {
                  setKeyMode(e.target.value);
                  if (e.target.value === "company") {
                    updateIntegration({ apiKey: "" });
                  }
                }}
                label="Origem da Chave API"
              >
                <MenuItem value="company">Usar chave configurada no sistema (Conexões / Brain)</MenuItem>
                <MenuItem value="custom">Inserir chave específica para este agente</MenuItem>
              </Select>
            </FormControl>
          </Box>

          {keyMode === "custom" && (
            <TextField
              label="API Key do Agente (aceita AQ..., AIzaSy..., sk-...)"
              variant="outlined"
              size="small"
              type="password"
              fullWidth
              placeholder="AQ.Ab8RN6... ou AIzaSy... ou sk-..."
              value={customApiKey}
              onChange={(e) => {
                setCustomApiKey(e.target.value);
                updateIntegration({ apiKey: e.target.value });
              }}
            />
          )}

          <Box display="flex" flexWrap="wrap" alignItems="center" style={{ gap: 10 }}>
            <Button
              variant="outlined"
              color="primary"
              disabled={validatingKey}
              onClick={() => validateKeyAndResolveModel()}
              startIcon={validatingKey ? <CircularProgress size={14} /> : <Refresh />}
              style={{ textTransform: "none", fontWeight: 600, borderRadius: 10 }}
            >
              {validatingKey ? "Validando..." : "Validar Chave e Compatibilidade"}
            </Button>

            {keyResult ? (
              <Chip
                size="small"
                icon={
                  keyResult.ok ? (
                    <CheckCircleOutline style={{ color: "#10b981" }} />
                  ) : (
                    <ErrorOutline style={{ color: "#ef4444" }} />
                  )
                }
                label={keyResult.message}
                style={{
                  backgroundColor: keyResult.ok
                    ? "rgba(16,185,129,0.14)"
                    : "rgba(239,68,68,0.14)",
                  color: keyResult.ok ? "#059669" : "#dc2626",
                  fontWeight: 600
                }}
              />
            ) : null}
          </Box>

          <Box display="flex" justifyContent="flex-end">
            <Button
              variant="contained"
              color="primary"
              onClick={() => setStep(2)}
              style={{ textTransform: "none", fontWeight: 600, borderRadius: 10 }}
            >
              Continuar para Etapa 2
            </Button>
          </Box>
        </Paper>
      )}

      {/* ETAPA 2 — PAPEL, FUNÇÕES E NÍVEL DE INTELIGÊNCIA */}
      {step === 2 && (
        <Paper
          elevation={0}
          style={{
            padding: 18,
            borderRadius: 12,
            border: "1px solid rgba(148,163,184,0.22)",
            display: "flex",
            flexDirection: "column",
            gap: 14
          }}
        >
          <Typography variant="subtitle1" style={{ fontWeight: 700 }}>
            Etapa 2 — Papel, Funções e Nível de Inteligência
          </Typography>

          <Box display="flex" flexDirection="column">
            <Typography variant="caption" style={{ fontWeight: 700, marginBottom: 4 }}>
              Função / Formato de Resposta
            </Typography>
            <FormControlLabel
              control={
                <Checkbox
                  color="primary"
                  checked={functions.text}
                  onChange={(e) => {
                    const next = { ...functions, text: e.target.checked };
                    setFunctions(next);
                    updateBrain({ fnText: e.target.checked });
                  }}
                />
              }
              label="Responder mensagens de texto (Atendimento, SDR, Vendas, Suporte)"
            />
            <FormControlLabel
              control={
                <Checkbox
                  color="primary"
                  checked={functions.audio}
                  onChange={(e) => {
                    const next = { ...functions, audio: e.target.checked };
                    setFunctions(next);
                    updateBrain({ fnAudio: e.target.checked });
                  }}
                />
              }
              label="Responder com Áudio (TTS / Voz)"
            />
            <FormControlLabel
              control={
                <Checkbox
                  color="primary"
                  checked={functions.kanban}
                  onChange={(e) => {
                    const next = { ...functions, kanban: e.target.checked };
                    setFunctions(next);
                    updateBrain({ fnKanban: e.target.checked });
                  }}
                />
              }
              label="Qualificar e mover etapas no Funil (Kanban)"
            />
          </Box>

          <Box>
            <Typography variant="caption" style={{ fontWeight: 700, display: "block", marginBottom: 8 }}>
              Nível de Inteligência / Custo (Seleção automática de modelo compatível)
            </Typography>
            <Box
              style={{
                display: "grid",
                gridTemplateColumns: "repeat(auto-fit, minmax(220px, 1fr))",
                gap: 12
              }}
            >
              {CAPACITY_LEVELS.map((lvl) => {
                const active = capacityLevel === lvl.id;
                return (
                  <Paper
                    key={lvl.id}
                    elevation={0}
                    onClick={() => handleCapacityChange(lvl.id)}
                    style={{
                      padding: 14,
                      borderRadius: 12,
                      cursor: "pointer",
                      border: active
                        ? "2px solid #2563eb"
                        : "1px solid rgba(148,163,184,0.28)",
                      backgroundColor: active ? "rgba(37,99,235,0.06)" : "transparent"
                    }}
                  >
                    <Typography variant="subtitle2" style={{ fontWeight: 700 }}>
                      {lvl.title}
                    </Typography>
                    <Typography variant="caption" color="textSecondary" style={{ display: "block", marginTop: 4 }}>
                      {lvl.subtitle}
                    </Typography>
                    <Typography variant="caption" style={{ display: "block", marginTop: 6, fontWeight: 600 }}>
                      Ex.: {lvl.examples}
                    </Typography>
                  </Paper>
                );
              })}
            </Box>
          </Box>

          {Array.isArray(keyResult?.availableModels) && keyResult.availableModels.length > 0 && (
            <FormControl variant="outlined" size="small" fullWidth>
              <InputLabel>Modelo específico do provedor ({provider})</InputLabel>
              <Select
                label={`Modelo específico do provedor (${provider})`}
                value={v2?.integration?.model || keyResult.recommendedModel || ""}
                onChange={(e) => {
                  updateIntegration({ model: e.target.value });
                  setSandboxModelUsed(e.target.value);
                }}
              >
                {keyResult.availableModels.map((modelId) => (
                  <MenuItem key={modelId} value={modelId}>
                    {modelId}
                  </MenuItem>
                ))}
              </Select>
            </FormControl>
          )}

          <Box display="flex" justifyContent="space-between">
            <Button
              variant="outlined"
              onClick={() => setStep(1)}
              style={{ textTransform: "none", borderRadius: 10 }}
            >
              Voltar
            </Button>
            <Button
              variant="contained"
              color="primary"
              onClick={() => setStep(3)}
              style={{ textTransform: "none", fontWeight: 600, borderRadius: 10 }}
            >
              Continuar para Etapa 3
            </Button>
          </Box>
        </Paper>
      )}

      {/* ETAPA 3 — ROTEIRO, REGRAS E CONTEXTO */}
      {step === 3 && (
        <Paper
          elevation={0}
          style={{
            padding: 18,
            borderRadius: 12,
            border: "1px solid rgba(148,163,184,0.22)",
            display: "flex",
            flexDirection: "column",
            gap: 14
          }}
        >
          <Typography variant="subtitle1" style={{ fontWeight: 700 }}>
            Etapa 3 — Roteiro, Regras e Contexto
          </Typography>

          <TextField
            label="Tom de voz (ex.: Consultivo, cordial e objetivo)"
            variant="outlined"
            size="small"
            fullWidth
            value={v2?.agent?.tone || ""}
            onChange={(e) => updateAgent({ tone: e.target.value })}
          />

          <TextField
            label="Instruções principais, roteiro e base de conhecimento do agente"
            variant="outlined"
            multiline
            minRows={10}
            fullWidth
            placeholder="Descreva quem é o agente, o objetivo do atendimento, perguntas de qualificação e regras comerciais..."
            value={v2?.generalRules || ""}
            onChange={(e) => updateV2({ generalRules: e.target.value })}
          />

          <Box display="flex" justifyContent="space-between" flexWrap="wrap" style={{ gap: 8 }}>
            <Button
              variant="outlined"
              onClick={() => setStep(2)}
              style={{ textTransform: "none", borderRadius: 10 }}
            >
              Voltar
            </Button>
            <Button
              variant="contained"
              color="primary"
              disabled={saving}
              onClick={handleSaveAndTest}
              startIcon={saving ? <CircularProgress size={14} /> : <Save />}
              style={{ textTransform: "none", fontWeight: 700, borderRadius: 10 }}
            >
              {saving ? "Salvando..." : "Salvar e Testar Agente"}
            </Button>
          </Box>
        </Paper>
      )}

      {/* ETAPA 4 — TESTAR AGENTE (SANDBOX REAL) */}
      {step === 4 && (
        <Paper
          elevation={0}
          style={{
            padding: 18,
            borderRadius: 12,
            border: "1px solid rgba(148,163,184,0.22)",
            display: "flex",
            flexDirection: "column",
            gap: 12
          }}
        >
          <Box display="flex" flexWrap="wrap" justifyContent="space-between" alignItems="center" style={{ gap: 8 }}>
            <Box>
              <Typography variant="subtitle1" style={{ fontWeight: 700 }}>
                Etapa 4 — Testar Agente (Sandbox Real)
              </Typography>
              <Typography variant="caption" color="textSecondary">
                Modelo selecionado automaticamente:{" "}
                <strong>{sandboxModelUsed || v2?.integration?.model || "resolucao automatica"}</strong> · Nível:{" "}
                <strong>{capacityLevel}</strong>
              </Typography>
            </Box>
            <Button
              size="small"
              variant="outlined"
              onClick={() => setStep(3)}
              style={{ textTransform: "none", borderRadius: 10 }}
            >
              Voltar e Refinar Roteiro
            </Button>
          </Box>

          <Box
            style={{
              minHeight: 280,
              maxHeight: 380,
              overflowY: "auto",
              padding: 12,
              borderRadius: 10,
              border: "1px solid rgba(148,163,184,0.22)",
              display: "flex",
              flexDirection: "column",
              gap: 8
            }}
          >
            {sandboxMessages.length === 0 ? (
              <Typography variant="body2" color="textSecondary" style={{ textAlign: "center", marginTop: 40 }}>
                Envie uma mensagem para testar seu agente com a chave e nível de raciocínio configurados.
              </Typography>
            ) : (
              sandboxMessages.map((m, idx) => (
                <Box
                  key={idx}
                  style={{
                    alignSelf: m.role === "user" ? "flex-end" : "flex-start",
                    maxWidth: "82%",
                    padding: "8px 12px",
                    borderRadius: 12,
                    backgroundColor:
                      m.role === "user" ? "#2563eb" : "rgba(148,163,184,0.16)",
                    color: m.role === "user" ? "#fff" : "inherit",
                    whiteSpace: "pre-wrap",
                    fontSize: "0.85rem"
                  }}
                >
                  {m.content}
                  {m.modelUsed ? (
                    <Typography variant="caption" style={{ display: "block", opacity: 0.75, marginTop: 4 }}>
                      {m.modelUsed} {m.latencyMs ? `· ${m.latencyMs}ms` : ""}
                    </Typography>
                  ) : null}
                </Box>
              ))
            )}
          </Box>

          <Box display="flex" style={{ gap: 8 }}>
            <TextField
              size="small"
              variant="outlined"
              fullWidth
              placeholder="Digite uma mensagem de teste como cliente..."
              value={sandboxInput}
              onChange={(e) => setSandboxInput(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter" && !e.shiftKey) {
                  e.preventDefault();
                  handleSendSandbox();
                }
              }}
            />
            <Button
              variant="contained"
              color="primary"
              disabled={sandboxLoading}
              onClick={handleSendSandbox}
              startIcon={sandboxLoading ? <CircularProgress size={14} /> : <PlayArrow />}
              style={{ textTransform: "none", fontWeight: 600, borderRadius: 10 }}
            >
              Enviar
            </Button>
          </Box>
        </Paper>
      )}
    </Box>
  );
}
