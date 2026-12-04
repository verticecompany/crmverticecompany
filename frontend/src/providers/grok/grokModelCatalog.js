export const GROK_DEFAULT_MODEL = "grok-4.7";

export const GROK_MODEL_IDS = [
  "grok-4.7",
  "grok-4.6",
  "grok-4.5",
  "grok-4.20-reasoning",
  "grok-4.20-non-reasoning",
  "grok-4.1-fast",
  "grok-4",
  "grok-4-latest",
  "grok-4-1-fast",
  "grok-4-1-fast-reasoning",
  "grok-3",
  "grok-3-mini",
  "grok-3-mini-fast",
  "grok-2-1212",
  "grok-2-vision-1212"
];

export const AGENT_GROK_PRIMARY_MODELS = [
  "grok-4.7",
  "grok-4.6",
  "grok-4.20-non-reasoning",
  "grok-4.20-reasoning",
  "grok-4.1-fast",
  "grok-3-mini"
];

export const GROK_MODEL_LABELS = {
  "grok-4.7": "Grok 4.7",
  "grok-4.6": "Grok 4.6",
  "grok-4.5": "Grok 4.5",
  "grok-4.20-reasoning": "Grok 4.20 Reasoning",
  "grok-4.20-non-reasoning": "Grok 4.20 Fast Support",
  "grok-4.1-fast": "Grok 4.1 Fast",
  "grok-4": "Grok 4",
  "grok-4-latest": "Grok 4 (latest)",
  "grok-4-1-fast": "Grok 4.1 Fast (legado)",
  "grok-4-1-fast-reasoning": "Grok 4.1 Fast (reasoning)",
  "grok-3": "Grok 3",
  "grok-3-mini": "Grok 3 Mini",
  "grok-3-mini-fast": "Grok 3 Mini Fast",
  "grok-2-1212": "Grok 2",
  "grok-2-vision-1212": "Grok 2 Vision"
};

export const GROK_BRAIN_MODELS = [
  { id: "grok-4.7", name: "Grok 4.7", provider: "grok", active: true, description: "Principal — multimodal, código e uso geral" },
  { id: "grok-4.6", name: "Grok 4.6", provider: "grok", active: true, description: "Frontier para código e tool calling" },
  { id: "grok-4.20-reasoning", name: "Grok 4.20 Reasoning", provider: "grok", active: true, description: "Raciocínio com baixa alucinação" },
  { id: "grok-4.20-non-reasoning", name: "Grok 4.20 Fast Support", provider: "grok", active: true, description: "Baixa latência para atendimento" },
  { id: "grok-4.1-fast", name: "Grok 4.1 Fast", provider: "grok", active: true, description: "Contexto 2M e respostas rápidas" },
  { id: "grok-4", name: "Grok 4", provider: "grok", active: true, description: "Geração anterior" },
  { id: "grok-3-mini", name: "Grok 3 Mini", provider: "grok", active: true, description: "Econômico" }
];

export function isGrokModelId(model) {
  const id = String(model || "").trim();
  if (!id) return false;
  if (id.startsWith("grok:") || id.startsWith("xai:")) return true;
  return /^grok/i.test(id) || GROK_MODEL_IDS.includes(id);
}

export function grokModelLabel(modelId) {
  const id = String(modelId || "").trim().replace(/^(grok:|xai:)/, "");
  return GROK_MODEL_LABELS[id] || id || "Grok";
}
