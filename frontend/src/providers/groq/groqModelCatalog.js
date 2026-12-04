export const GROQ_DEFAULT_MODEL = "llama-3.3-70b-versatile";

export const GROQ_MODEL_IDS = [
  "llama-3.3-70b-versatile",
  "llama-3.1-8b-instant",
  "openai/gpt-oss-120b",
  "openai/gpt-oss-20b",
  "qwen/qwen3.8-27b"
];

export const AGENT_GROQ_PRIMARY_MODELS = [...GROQ_MODEL_IDS];

export const GROQ_MODEL_LABELS = {
  "llama-3.3-70b-versatile": "Llama 3.3 70B Versatile (Groq Grátis)",
  "llama-3.1-8b-instant": "Llama 3.1 8B Instant (Groq Grátis)",
  "openai/gpt-oss-120b": "GPT-OSS 120B (Groq Grátis)",
  "openai/gpt-oss-20b": "GPT-OSS 20B (Groq Grátis)",
  "qwen/qwen3.8-27b": "Qwen 3.8 27B (Groq Grátis)"
};

export const GROQ_BRAIN_MODELS = [
  {
    id: "llama-3.3-70b-versatile",
    name: "Llama 3.3 70B (Groq)",
    provider: "groq",
    active: true,
    description: "Gratuito (cota console.groq.com) — equilibrado e muito veloz"
  },
  {
    id: "llama-3.1-8b-instant",
    name: "Llama 3.1 8B Instant (Groq)",
    provider: "groq",
    active: true,
    description: "Gratuito — baixíssima latência para atendimento rápido"
  },
  {
    id: "openai/gpt-oss-120b",
    name: "GPT-OSS 120B (Groq)",
    provider: "groq",
    active: true,
    description: "Gratuito — modelo aberto de raciocínio 120B na Groq"
  },
  {
    id: "openai/gpt-oss-20b",
    name: "GPT-OSS 20B (Groq)",
    provider: "groq",
    active: true,
    description: "Gratuito — compacto e ágil"
  },
  {
    id: "qwen/qwen3.8-27b",
    name: "Qwen 3.8 27B (Groq)",
    provider: "groq",
    active: true,
    description: "Gratuito — ferramentas e raciocínio"
  }
];

export function isGroqModelId(model) {
  const id = String(model || "").trim();
  if (!id) return false;
  if (id.toLowerCase().startsWith("groq:")) return true;
  if (GROQ_MODEL_IDS.includes(id)) return true;
  return /^(llama-|qwen\/|mixtral-|openai\/gpt-oss)/i.test(id);
}

export function groqModelLabel(modelId) {
  const id = String(modelId || "").trim().replace(/^groq:/i, "");
  return GROQ_MODEL_LABELS[id] || id || "GroqCloud";
}
