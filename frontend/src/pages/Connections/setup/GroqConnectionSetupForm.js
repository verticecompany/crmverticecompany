import React, { useEffect, useState } from "react";
import { Box, CircularProgress } from "@material-ui/core";
import { toast } from "react-toastify";
import AiProviderSetupPanel from "../AiProviderSetupPanel";
import useGroqIntegration from "../../../hooks/useGroqIntegration";

const HIDDEN_DEFAULT_MODEL = "llama-3.3-70b-versatile";

const DEFAULT_STATE = {
  enabled: false,
  apiKey: "",
  scope: "Pessoal"
};

/**
 * Nova conexão / editar GroqCloud — API Key (gratuita em console.groq.com) e ativação.
 */
export default function GroqConnectionSetupForm({
  onCancel,
  onSaved,
  hidePageHeader = false,
  isEdit = false
}) {
  const groq = useGroqIntegration();
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [state, setState] = useState(DEFAULT_STATE);
  const [showApiKey, setShowApiKey] = useState(false);
  const [hadKey, setHadKey] = useState(false);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      setLoading(true);
      try {
        const data = await groq.getIntegration();
        if (cancelled) return;
        setState({
          enabled: Boolean(data?.enabled),
          apiKey: "",
          scope: data?.scope || "Pessoal"
        });
        setHadKey(Boolean(data?.apiKey?.hasKey));
      } catch {
        if (!cancelled) {
          toast.error("Não foi possível carregar a integração Groq.");
        }
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [groq]);

  const saveIntegration = async () => {
    setSaving(true);
    try {
      const payload = {
        enabled: state.enabled,
        scope: state.scope,
        defaultModel: HIDDEN_DEFAULT_MODEL
      };
      if (String(state.apiKey || "").trim()) {
        payload.apiKey = String(state.apiKey).trim();
      }
      const data = await groq.saveIntegration(payload);
      if (data?.saveWarning) {
        toast.warn(data.saveWarning);
      } else {
        toast.success("Integração GroqCloud salva.");
      }
      setHadKey(Boolean(data?.apiKey?.hasKey) || Boolean(payload.apiKey));
      setState((p) => ({ ...p, apiKey: "" }));
      onSaved?.(data);
    } catch (e) {
      toast.error(e?.response?.data?.error || "Falha ao salvar integração GroqCloud.");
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
    <AiProviderSetupPanel
      provider="groq"
      loading={false}
      saving={saving}
      state={state}
      setState={setState}
      showApiKey={showApiKey}
      setShowApiKey={setShowApiKey}
      hadKey={hadKey}
      onSave={saveIntegration}
    />
  );
}
