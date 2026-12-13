import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { RotateCcw, Save, Sparkles, KeyRound, CheckCircle2, AlertCircle, RefreshCw } from "lucide-react";
import { toast } from "react-toastify";
import useGeminiIntegration from "../../hooks/useGeminiIntegration";
import {
  BRAIN_CONVERSATION_STYLE_OPTIONS,
  BRAIN_EMOJI_OPTIONS,
  BRAIN_PROACTIVITY_OPTIONS,
  BRAIN_TONE_OPTIONS,
  BRAIN_VERBOSITY_OPTIONS,
  DEFAULT_BRAIN_PERSONALIZATION,
  normalizeBrainPersonalization,
} from "../../config/brainPersonalizationCatalog";
import { buildBrainPersonalizationPrompt } from "../../utils/buildBrainPersonalizationPrompt";
import s from "../../pages/AiBrain/brainSubClassNames";

function OptionPicker({ title, options, value, onChange }) {
  return (
    <div className={s.section}>
      <div className={s.sectionTitle}>{title}</div>
      <div className={s.optionGrid}>
        {options.map((opt) => (
          <button
            key={opt.id}
            type="button"
            className={`${s.optionCard} ${value === opt.id ? s.optionCardActive : ""}`}
            onClick={() => onChange(opt.id)}
          >
            <div className={s.optionLabel}>{opt.label}</div>
            <div className={s.optionHint}>{opt.hint}</div>
          </button>
        ))}
      </div>
    </div>
  );
}

function ToggleRow({ label, checked, onChange }) {
  return (
    <label className="brain-sub__switch-row">
      <span className="brain-sub__switch-label">{label}</span>
      <input
        type="checkbox"
        className="brain-sub__switch-input"
        checked={checked}
        onChange={(e) => onChange(e.target.checked)}
      />
    </label>
  );
}

export default function BrainPersonalizePage({
  personalization,
  onSave,
  onPersist,
  onReset,
  ui = (x) => x,
}) {
  const [draft, setDraft] = useState(() => normalizeBrainPersonalization(personalization));
  const instructionsTimerRef = useRef(null);
  const gemini = useGeminiIntegration();
  const [keySourceMode, setKeySourceMode] = useState("system"); // "system" | "custom"
  const [customApiKey, setCustomApiKey] = useState("");
  const [savedKeyHint, setSavedKeyHint] = useState("");
  const [modelId, setModelId] = useState("gemini-flash-latest");
  const [availableModels, setAvailableModels] = useState([
    "gemini-flash-latest",
    "gemini-2.5-flash",
    "gemini-2.5-pro"
  ]);
  const [testingKey, setTestingKey] = useState(false);
  const [savingKey, setSavingKey] = useState(false);
  const [keyValidation, setKeyValidation] = useState(null);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const data = await gemini.getIntegration();
        if (cancelled || !data) return;
        const hasTenantKey = Boolean(data?.apiKey?.hasKey && data?.enabled);
        setKeySourceMode(hasTenantKey ? "custom" : "system");
        setSavedKeyHint(data?.apiKey?.masked || (data?.apiKey?.last4 ? `••••${data.apiKey.last4}` : ""));
        if (data?.defaultModel) setModelId(data.defaultModel);
        if (Array.isArray(data?.availableModels) && data.availableModels.length > 0) {
          setAvailableModels(
            Array.from(
              new Set([
                "gemini-flash-latest",
                "gemini-2.5-flash",
                "gemini-2.5-pro",
                ...data.availableModels
              ])
            )
          );
        }
        if (data?.validation) setKeyValidation(data.validation);
      } catch {
        /* ignore */
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [gemini]);

  const handleTestKey = async () => {
    setTestingKey(true);
    try {
      const payload = { model: String(modelId || "gemini-flash-latest").trim() };
      if (customApiKey.trim()) payload.apiKey = customApiKey.trim();
      const res = await gemini.validateKey(payload);
      setKeyValidation(res);
      if (Array.isArray(res?.availableModels) && res.availableModels.length > 0) {
        setAvailableModels(
          Array.from(
            new Set(["gemini-flash-latest", "gemini-2.5-flash", "gemini-2.5-pro", ...res.availableModels])
          )
        );
      }
      if (res?.ok) {
        if (res.activeModel) setModelId(res.activeModel);
        if (res?.integration?.apiKey?.masked) setSavedKeyHint(res.integration.apiKey.masked);
        toast.success(res.message || "Conexão validada com sucesso!");
      } else {
        toast.error(res?.googleMessage || res?.message || "Falha ao validar chave.");
      }
    } catch (e) {
      toast.error(e?.response?.data?.error || e?.message || "Erro ao testar conexão.");
    } finally {
      setTestingKey(false);
    }
  };

  const handleSaveAiConnection = async () => {
    setSavingKey(true);
    try {
      const payload = {
        enabled: keySourceMode === "custom",
        scope: "Equipe",
        defaultModel: String(modelId || "gemini-flash-latest").trim()
      };
      if (customApiKey.trim()) payload.apiKey = customApiKey.trim();
      const data = await gemini.saveIntegration(payload);
      setSavedKeyHint(data?.apiKey?.masked || savedKeyHint);
      if (data?.validation) setKeyValidation(data.validation);
      setCustomApiKey("");
      toast.success(
        keySourceMode === "custom"
          ? "Chave própria e modelo do Brain.AI salvos!"
          : "Brain.AI configurado para usar a IA padrão do sistema."
      );
    } catch (e) {
      toast.error(e?.response?.data?.error || e?.message || "Erro ao salvar configuração de IA.");
    } finally {
      setSavingKey(false);
    }
  };

  useEffect(() => {
    setDraft(normalizeBrainPersonalization(personalization));
  }, [personalization]);

  useEffect(
    () => () => {
      if (instructionsTimerRef.current) clearTimeout(instructionsTimerRef.current);
    },
    []
  );

  const preview = useMemo(() => buildBrainPersonalizationPrompt(draft), [draft]);

  const persistDraft = useCallback(
    (next) => {
      const normalized = normalizeBrainPersonalization(next);
      setDraft(normalized);
      onPersist?.(normalized);
      return normalized;
    },
    [onPersist]
  );

  const update = (patch) => {
    persistDraft({ ...draft, ...patch });
  };

  const updateInstructions = (customInstructions) => {
    const next = normalizeBrainPersonalization({ ...draft, customInstructions });
    setDraft(next);
    if (instructionsTimerRef.current) clearTimeout(instructionsTimerRef.current);
    instructionsTimerRef.current = setTimeout(() => {
      onPersist?.(next);
    }, 400);
  };

  const handleSave = () => {
    const normalized = persistDraft(draft);
    onSave?.(normalized);
  };

  const handleReset = () => {
    const defaults = { ...DEFAULT_BRAIN_PERSONALIZATION };
    setDraft(defaults);
    onPersist?.(defaults);
    onReset?.();
  };

  return (
    <div className={s.root}>
      <div className={s.inner}>
        <div className={s.headerRow}>
          <div style={{ minWidth: 0, flex: 1 }}>
            <h2 className={s.title}>{ui("Personalizar")}</h2>
            <p className={s.lead}>
              Defina como o Brain.AI deve conversar e se comportar com você. As preferências valem
              para novas mensagens neste navegador.
            </p>
          </div>
          <div className={s.actions}>
            <button type="button" className={s.btnGhost} onClick={handleReset}>
              <RotateCcw size={14} />
              {ui("Restaurar padrão")}
            </button>
            <button type="button" className={s.btnPrimary} onClick={handleSave}>
              <Save size={14} />
              {ui("Salvar preferências")}
            </button>
          </div>
        </div>

        <OptionPicker
          title={ui("Tom de conversa")}
          options={BRAIN_TONE_OPTIONS}
          value={draft.toneStyle}
          onChange={(toneStyle) => update({ toneStyle })}
        />
        <OptionPicker
          title={ui("Nível de detalhe")}
          options={BRAIN_VERBOSITY_OPTIONS}
          value={draft.verbosity}
          onChange={(verbosity) => update({ verbosity })}
        />
        <OptionPicker
          title={ui("Proatividade")}
          options={BRAIN_PROACTIVITY_OPTIONS}
          value={draft.proactivity}
          onChange={(proactivity) => update({ proactivity })}
        />
        <OptionPicker
          title={ui("Estilo de conversa")}
          options={BRAIN_CONVERSATION_STYLE_OPTIONS}
          value={draft.conversationStyle}
          onChange={(conversationStyle) => update({ conversationStyle })}
        />
        <OptionPicker
          title={ui("Uso de emojis")}
          options={BRAIN_EMOJI_OPTIONS}
          value={draft.emojiUsage}
          onChange={(emojiUsage) => update({ emojiUsage })}
        />

        <div className={s.section}>
          <div className={s.sectionTitle}>{ui("Comportamento")}</div>
          <div className="brain-sub__toggles-card">
            <ToggleRow
              label={ui("Fazer perguntas quando faltar informação essencial")}
              checked={draft.askClarifyingQuestions}
              onChange={(askClarifyingQuestions) => update({ askClarifyingQuestions })}
            />
            <ToggleRow
              label={ui("Usar listas e tópicos para organizar respostas")}
              checked={draft.useBulletPoints}
              onChange={(useBulletPoints) => update({ useBulletPoints })}
            />
          </div>
        </div>

        <div className={s.section}>
          <div className={s.sectionTitle} style={{ display: "flex", alignItems: "center", gap: 6 }}>
            <KeyRound size={15} />
            {ui("Conexão de IA, Chave Própria & Modelo")}
          </div>
          <div className={s.optionGrid} style={{ marginBottom: 10 }}>
            <button
              type="button"
              className={`${s.optionCard} ${keySourceMode === "system" ? s.optionCardActive : ""}`}
              onClick={() => setKeySourceMode("system")}
            >
              <div className={s.optionLabel}>{ui("Usar IA Padrão do Sistema")}</div>
              <div className={s.optionHint}>
                {ui("Usa a chave global configurada pela plataforma (fallback SaaS).")}
              </div>
            </button>
            <button
              type="button"
              className={`${s.optionCard} ${keySourceMode === "custom" ? s.optionCardActive : ""}`}
              onClick={() => setKeySourceMode("custom")}
            >
              <div className={s.optionLabel}>{ui("Usar Minha Própria Chave API / Outro Modelo")}</div>
              <div className={s.optionHint}>
                {ui("Prioriza a chave da sua empresa (AQ.Ab..., AIzaSy...) e modelo escolhido.")}
              </div>
            </button>
          </div>

          <div style={{ display: "flex", flexWrap: "wrap", gap: 8, marginBottom: 8 }}>
            {keySourceMode === "custom" && (
              <input
                type="password"
                className={s.textarea}
                style={{ flex: "1 1 240px", minHeight: 38, padding: "8px 12px" }}
                placeholder={
                  savedKeyHint
                    ? `Chave salva (${savedKeyHint}) — digite só para alterar`
                    : "Cole sua API Key Google (AQ.Ab... ou AIzaSy...)"
                }
                value={customApiKey}
                onChange={(e) => setCustomApiKey(e.target.value)}
              />
            )}
            <select
              className={s.textarea}
              style={{ flex: "0 1 210px", minHeight: 38, padding: "8px 12px" }}
              value={availableModels.includes(modelId) ? modelId : "__custom__"}
              onChange={(e) => {
                if (e.target.value !== "__custom__") setModelId(e.target.value);
              }}
            >
              {availableModels.map((m) => (
                <option key={m} value={m}>
                  {m}
                </option>
              ))}
              {!availableModels.includes(modelId) && (
                <option value="__custom__">Personalizado ({modelId})</option>
              )}
            </select>
            <input
              type="text"
              className={s.textarea}
              style={{ flex: "1 1 180px", minHeight: 38, padding: "8px 12px" }}
              placeholder="Ou digite o ID de qualquer modelo (ex.: gemini-2.5-flash)"
              value={modelId}
              onChange={(e) => setModelId(e.target.value)}
            />
          </div>

          <div style={{ display: "flex", flexWrap: "wrap", alignItems: "center", gap: 8 }}>
            <button
              type="button"
              className={s.btnGhost}
              disabled={testingKey}
              onClick={handleTestKey}
            >
              <RefreshCw size={13} />
              {testingKey ? ui("Testando...") : ui("Testar conexão (1 clique)")}
            </button>
            <button
              type="button"
              className={s.btnPrimary}
              disabled={savingKey}
              onClick={handleSaveAiConnection}
            >
              <Save size={13} />
              {savingKey ? ui("Salvando...") : ui("Salvar Chave & Modelo")}
            </button>
            {keyValidation ? (
              <span
                style={{
                  display: "inline-flex",
                  alignItems: "center",
                  gap: 5,
                  fontSize: 12,
                  fontWeight: 600,
                  color: keyValidation.ok ? "#1E8A47" : "#C4283C"
                }}
              >
                {keyValidation.ok ? <CheckCircle2 size={14} /> : <AlertCircle size={14} />}
                {keyValidation.ok
                  ? keyValidation.message
                  : keyValidation.googleMessage || keyValidation.message}
              </span>
            ) : null}
          </div>
        </div>

        <div className={s.section}>
          <div className={s.sectionTitle}>{ui("Instruções personalizadas da empresa")}</div>
          <textarea
            className={s.textarea}
            rows={4}
            placeholder={ui(
              "Ex.: Sempre me chame pelo primeiro nome. Priorize ações do CRM. Evite jargões técnicos..."
            )}
            value={draft.customInstructions}
            onChange={(e) => updateInstructions(e.target.value)}
            onBlur={(e) => {
              if (instructionsTimerRef.current) clearTimeout(instructionsTimerRef.current);
              onPersist?.(
                normalizeBrainPersonalization({ ...draft, customInstructions: e.target.value })
              );
            }}
            maxLength={2000}
          />
        </div>

        <div className={s.preview}>
          <div style={{ display: "flex", alignItems: "center", gap: 6, marginBottom: 6 }}>
            <Sparkles size={14} />
            <strong style={{ fontSize: 12, color: "var(--brain-text)" }}>{ui("Resumo ativo")}</strong>
          </div>
          {preview.summary}
        </div>
      </div>
    </div>
  );
}
