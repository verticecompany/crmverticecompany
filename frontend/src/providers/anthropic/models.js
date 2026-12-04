/** Modelos exibidos no seletor (geração 5.5/5.2 + legados mantidos para registros antigos no banco). */
export const CLAUDE_MODEL_IDS = [
  "claude-sonnet-5-5",
  "claude-haiku-5-5",
  "claude-opus-5-5",
  "claude-fable-5-2",
  "claude-sonnet-4-5-20250929",
  "claude-fable-5",
  "claude-sonnet-4-6",
  "claude-haiku-4-5-20251001",
  "claude-opus-4-6",
  "claude-3-5-sonnet-20241022",
  "claude-3-7-sonnet-latest",
  "claude-sonnet-4-20250514",
  "claude-opus-4-20250514"
];

export const CLAUDE_DEFAULT_MODEL = "claude-sonnet-5-5";

export const CLAUDE_MODEL_LABELS = {
  "claude-sonnet-5-5": "Claude Sonnet 5.5 (recomendado)",
  "claude-haiku-5-5": "Claude Haiku 5.5 (ultrarrápido)",
  "claude-opus-5-5": "Claude Opus 5.5",
  "claude-fable-5-2": "Claude Fable 5.2 (frontier)",
  "claude-fable-5": "Claude Fable 5 (legado)",
  "claude-sonnet-4-5-20250929": "Claude Sonnet 4.5 (legado)",
  "claude-sonnet-4-6": "Claude Sonnet 4.6",
  "claude-haiku-4-5-20251001": "Claude Haiku 4.5",
  "claude-opus-4-6": "Claude Opus 4.6",
  "claude-3-5-sonnet-20241022": "Claude 3.5 Sonnet",
  "claude-3-7-sonnet-latest": "Claude 3.7 Sonnet (legado)",
  "claude-sonnet-4-20250514": "Claude Sonnet 4",
  "claude-opus-4-20250514": "Claude Opus 4"
};

export function normalizeAgentModelId(model) {
  const raw = String(model || "").trim();
  if (!raw) return "";
  if (raw.toLowerCase().startsWith("anthropic:")) {
    return raw.slice("anthropic:".length).trim();
  }
  return raw;
}

export function isClaudeModelId(model) {
  return normalizeAgentModelId(model).toLowerCase().startsWith("claude");
}

export function claudeModelLabel(model) {
  return CLAUDE_MODEL_LABELS[model] || model;
}
