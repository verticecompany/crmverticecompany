/** Catálogo oficial de modelos GroqCloud (https://api.groq.com/openai/v1) suportados no CRM. */
export const GROQ_DEFAULT_MODEL = "llama-3.3-70b-versatile";

export const GROQ_ALLOWED_MODEL_IDS = [
  "llama-3.3-70b-versatile",
  "llama-3.1-8b-instant",
  "openai/gpt-oss-120b",
  "openai/gpt-oss-20b",
  "qwen/qwen3.8-27b"
] as const;

export type GroqAllowedModelId = (typeof GROQ_ALLOWED_MODEL_IDS)[number];

export const GROQ_MODEL_LABELS: Record<string, string> = {
  "llama-3.3-70b-versatile": "Llama 3.3 70B Versatile (Groq Grátis)",
  "llama-3.1-8b-instant": "Llama 3.1 8B Instant (Groq Grátis)",
  "openai/gpt-oss-120b": "GPT-OSS 120B (Groq Grátis)",
  "openai/gpt-oss-20b": "GPT-OSS 20B (Groq Grátis)",
  "qwen/qwen3.8-27b": "Qwen 3.8 27B (Groq Grátis)"
};

export const GROQ_API_BASE_URL = "https://api.groq.com/openai/v1";
