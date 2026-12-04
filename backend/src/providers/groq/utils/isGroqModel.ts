import {
  GROQ_ALLOWED_MODEL_IDS,
  GROQ_DEFAULT_MODEL,
  GroqAllowedModelId
} from "./groqModelCatalog";

export {
  GROQ_ALLOWED_MODEL_IDS,
  GROQ_DEFAULT_MODEL,
  GROQ_MODEL_LABELS,
  GROQ_API_BASE_URL
} from "./groqModelCatalog";
export type { GroqAllowedModelId } from "./groqModelCatalog";

const GROQ_MODEL_PREFIX_RE = /^(groq:|llama-|qwen\/|mixtral-|openai\/gpt-oss)/i;

export function isGroqModelId(model?: string | null): boolean {
  const id = String(model || "").trim();
  if (!id) return false;
  if (id.toLowerCase().startsWith("groq:")) return true;
  if (GROQ_ALLOWED_MODEL_IDS.includes(id as GroqAllowedModelId)) return true;
  return GROQ_MODEL_PREFIX_RE.test(id);
}

export function normalizeGroqModelId(model?: string | null): string {
  const raw = String(model || "").trim();
  if (!raw) return GROQ_DEFAULT_MODEL;
  if (raw.toLowerCase().startsWith("groq:")) {
    return raw.slice("groq:".length).trim() || GROQ_DEFAULT_MODEL;
  }
  return raw;
}

export function resolveGroqModelId(model?: string | null): string {
  const id = normalizeGroqModelId(model);
  if (GROQ_ALLOWED_MODEL_IDS.includes(id as GroqAllowedModelId)) {
    return id;
  }
  if (GROQ_MODEL_PREFIX_RE.test(id)) {
    return id;
  }
  return GROQ_DEFAULT_MODEL;
}
