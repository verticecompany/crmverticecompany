import React, { useEffect, useState } from "react";
import { Box, Button, Chip, CircularProgress, FormControl, InputLabel, MenuItem, Select, Typography } from "@material-ui/core";
import { CheckCircleOutline, ErrorOutline, Refresh } from "@material-ui/icons";
import { toast } from "react-toastify";
import AiProviderSetupPanel from "../AiProviderSetupPanel";
import useGeminiIntegration from "../../../hooks/useGeminiIntegration";

const HIDDEN_DEFAULT_MODEL = "gemini-flash-latest";

const DEFAULT_STATE = {
  enabled: false,
  apiKey: "",
  scope: "Pessoal"
};

/**
 * Nova conexão / editar Gemini — API Key, validação real + modelos disponíveis e ativação.
 */
export default function GeminiConnectionSetupForm({
  onCancel,
  onSaved,
  hidePageHeader = false,
  isEdit = false
}) {
  const gemini = useGeminiIntegration();
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [validating, setValidating] = useState(false);
  const [state, setState] = useState(DEFAULT_STATE);
  const [showApiKey, setShowApiKey] = useState(false);
  const [hadKey, setHadKey] = useState(false);
  const [keyHint, setKeyHint] = useState("");
  const [selectedModel, setSelectedModel] = useState(HIDDEN_DEFAULT_MODEL);
  const [availableModels, setAvailableModels] = useState([
    "gemini-flash-latest",
    "gemini-2.5-flash",
    "gemini-2.5-pro",
    "gemini-2.0-flash"
  ]);
  const [validation, setValidation] = useState(null);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      setLoading(true);
      try {
        const data = await gemini.getIntegration();
        if (cancelled) return;
        setState({
          enabled: Boolean(data?.enabled),
          apiKey: "",
          scope: data?.scope || "Pessoal"
        });
        setHadKey(Boolean(data?.apiKey?.hasKey));
        setKeyHint(
          data?.apiKey?.masked || (data?.apiKey?.last4 ? `••••${data.apiKey.last4}` : "")
        );
        if (data?.defaultModel) {
          setSelectedModel(data.defaultModel);
        }
        if (Array.isArray(data?.availableModels) && data.availableModels.length > 0) {
          setAvailableModels(data.availableModels);
        }
        if (data?.validation) {
          setValidation(data.validation);
        }
      } catch {
        if (!cancelled) {
          toast.error("Não foi possível carregar a integração Gemini.");
        }
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [gemini]);

  const validateGeminiKey = async () => {
    setValidating(true);
    try {
      const payload = {
        model: selectedModel || HIDDEN_DEFAULT_MODEL
      };
      if (String(state.apiKey || "").trim()) {
        payload.apiKey = String(state.apiKey).trim();
      }
      const res = await gemini.validateKey(payload);
      setValidation(res);
      if (Array.isArray(res?.availableModels) && res.availableModels.length > 0) {
        setAvailableModels(res.availableModels);
      }
      if (res?.ok) {
        if (res.activeModel) setSelectedModel(res.activeModel);
        setHadKey(true);
        if (res?.integration?.apiKey?.masked) {
          setKeyHint(res.integration.apiKey.masked);
        }
        toast.success(res.message || "Chave Gemini validada com sucesso!");
      } else {
        toast.error(res?.message || "Falha na validação da chave Gemini.");
      }
    } catch (e) {
      toast.error(
        e?.response?.data?.error ||
          e?.response?.data?.message ||
          e?.message ||
          "Erro ao testar chave Gemini."
      );
    } finally {
      setValidating(false);
    }
  };

  const saveIntegration = async () => {
    const hasIncoming = Boolean(String(state.apiKey || "").trim());
    if (state.enabled && !validation?.ok && !hasIncoming && !hadKey) {
      toast.warn("Valide a chave Gemini antes de ativar a integração.");
      return;
    }
    setSaving(true);
    try {
      const payload = {
        enabled: state.enabled,
        scope: state.scope,
        defaultModel: selectedModel || HIDDEN_DEFAULT_MODEL
      };
      if (hasIncoming) {
        payload.apiKey = String(state.apiKey).trim();
      }
      const data = await gemini.saveIntegration(payload);
      if (data?.saveWarning) {
        toast.warn(data.saveWarning);
      } else {
        toast.success("Integração Gemini salva.");
      }
      setHadKey(Boolean(data?.apiKey?.hasKey) || Boolean(payload.apiKey));
      setKeyHint(
        data?.apiKey?.masked ||
          (data?.apiKey?.last4 ? `••••${data.apiKey.last4}` : keyHint)
      );
      if (data?.validation) setValidation(data.validation);
      setState((p) => ({ ...p, apiKey: "" }));
      onSaved?.(data);
    } catch (e) {
      toast.error(
        e?.response?.data?.error ||
          e?.response?.data?.message ||
          e?.message ||
          "Falha ao salvar integração Gemini."
      );
    } finally {
      setSaving(false);
    }
  };

  if (loading) {
    return (
      <Box display="flex" justifyContent="center" alignItems="center" minHeight={280} width="100%">
        <CircularProgress size={28} />
      </Box>
    );
  }

  return (
    <Box display="flex" flexDirection="column" style={{ gap: 12 }}>
      <Box
        display="flex"
        flexWrap="wrap"
        alignItems="center"
        justifyContent="space-between"
        style={{
          gap: 10,
          padding: "10px 14px",
          borderRadius: 12,
          border: "1px solid rgba(148,163,184,0.22)",
          background: "rgba(15,23,42,0.04)"
        }}
      >
        <Box display="flex" alignItems="center" style={{ gap: 8 }}>
          {validation?.ok ? (
            <Chip
              size="small"
              icon={<CheckCircleOutline style={{ color: "#10b981" }} />}
              label={validation.message || `Chave Validada • Modelo Ativo (${selectedModel})`}
              style={{
                backgroundColor: "rgba(16,185,129,0.14)",
                color: "#059669",
                fontWeight: 600
              }}
            />
          ) : (
            <Chip
              size="small"
              icon={<ErrorOutline style={{ color: "#ef4444" }} />}
              label={
                validation?.message
                  ? `Falha na Validação: ${validation.message}`
                  : "Chave ainda não validada"
              }
              style={{
                backgroundColor: "rgba(239,68,68,0.12)",
                color: "#dc2626",
                fontWeight: 600,
                maxWidth: 520
              }}
            />
          )}
        </Box>

        <Box display="flex" alignItems="center" style={{ gap: 10 }}>
          <FormControl variant="outlined" size="small" style={{ minWidth: 200 }}>
            <InputLabel>Modelo Padrão</InputLabel>
            <Select
              value={
                availableModels.includes(selectedModel)
                  ? selectedModel
                  : availableModels[0] || HIDDEN_DEFAULT_MODEL
              }
              onChange={(e) => setSelectedModel(e.target.value)}
              label="Modelo Padrão"
            >
              {availableModels.map((m) => (
                <MenuItem key={m} value={m}>
                  {m}
                </MenuItem>
              ))}
            </Select>
          </FormControl>

          <Button
            variant="outlined"
            color="primary"
            size="small"
            disabled={validating}
            onClick={validateGeminiKey}
            startIcon={validating ? <CircularProgress size={14} /> : <Refresh fontSize="small" />}
            style={{ textTransform: "none", fontWeight: 600, borderRadius: 10, height: 38 }}
          >
            {validating
              ? "Validando..."
              : validation?.ok
                ? "Revalidar Agora"
                : "Testar e Validar Chave Gemini"}
          </Button>
        </Box>
      </Box>

      {validation?.googleMessage && !validation?.ok ? (
        <Typography variant="caption" color="error" style={{ paddingLeft: 4 }}>
          Detalhe da API Google: {validation.googleMessage}
        </Typography>
      ) : null}

      <AiProviderSetupPanel
        provider="gemini"
        loading={false}
        saving={saving}
        state={state}
        setState={setState}
        showApiKey={showApiKey}
        setShowApiKey={setShowApiKey}
        hadKey={hadKey}
        keyHint={keyHint}
        onSave={saveIntegration}
      />
    </Box>
  );
}
