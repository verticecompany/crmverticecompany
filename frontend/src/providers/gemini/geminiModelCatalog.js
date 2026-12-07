/**
 * Catálogo central Gemini — Brain.AI, agentes e integrações.
 * API Key é sempre por organização (GeminiIntegrations), nunca global.
 */

/** Modelos principais no editor de agentes */
export const AGENT_GEMINI_PRIMARY_MODELS = [
  "gemini-flash-latest",
  "gemini-2.5-flash",
  "gemini-2.5-pro",
  "gemini-3.8-flash",
  "gemini-3.5-flash-lite",
  "gemini-4-hydrogen",
  "gemini-4-argon",
  "gemini-3.6-flash"
];

/** Todos os IDs suportados no CRM */
export const GEMINI_MODEL_IDS = [
  "gemini-flash-latest",
  "gemini-2.5-flash",
  "gemini-2.5-pro",
  "gemini-4-carbon",
  "gemini-4-neon",
  "gemini-4-argon",
  "gemini-4-hydrogen",
  "gemini-3.8-flash",
  "gemini-3.6-flash",
  "gemini-3.5-flash-lite",
  "gemini-3-flash-preview",
  "gemini-3.1-pro-preview",
  "gemini-2.5-flash-lite",
  "gemini-2.0-flash",
  "gemini-2.5-flash-image",
  "gemini-3.1-flash-image-preview",
  "gemini-3-pro-image-preview",
  "gemini-2.0-flash-live-preview-04-09",
  "gemini-live",
  "gemini-video",
  "gemini-vision"
];

export const GEMINI_MODEL_LABELS = {
  "gemini-flash-latest": "Gemini Flash Latest (Padrão)",
  "gemini-4-carbon": "Gemini 4 Carbon",
  "gemini-4-neon": "Gemini 4 Neon",
  "gemini-4-argon": "Gemini 4 Argon",
  "gemini-4-hydrogen": "Gemini 4 Hydrogen (Grátis limitado)",
  "gemini-3.8-flash": "Gemini 3.8 Flash (Cota gratuita)",
  "gemini-3.6-flash": "Gemini 3.6 Flash (Cota gratuita)",
  "gemini-3.5-flash-lite": "Gemini 3.5 Flash-Lite (Cota gratuita)",
  "gemini-3-flash-preview": "Gemini 3 Flash (preview)",
  "gemini-3.1-pro-preview": "Gemini 3.1 Pro (preview)",
  "gemini-2.5-pro": "Gemini 2.5 Pro",
  "gemini-2.5-flash": "Gemini 2.5 Flash",
  "gemini-2.5-flash-lite": "Gemini 2.5 Flash Lite",
  "gemini-2.0-flash": "Gemini 2.0 Flash",
  "gemini-2.5-flash-image": "Nano Banana (imagem)",
  "gemini-3.1-flash-image-preview": "Nano Banana 2 (imagem)",
  "gemini-3-pro-image-preview": "Nano Banana Pro (imagem)",
  "gemini-2.0-flash-live-preview-04-09": "Gemini 2.0 Live",
  "gemini-live": "Gemini Live",
  "gemini-video": "Gemini Video",
  "gemini-vision": "Gemini Vision"
};

const GEMINI_MODEL_DESCRIPTIONS = {
  "gemini-flash-latest": "Padrão oficial Google AI Studio — compatível com chaves AQ. e AIza",
  "gemini-4-carbon": "Frontier — raciocínio profundo, código avançado e auditorias",
  "gemini-4-neon": "Frontier rápido — codificação multiarquivo e workflows complexos",
  "gemini-4-argon": "Frontier eficiente — menor latência e menor consumo",
  "gemini-4-hydrogen": "Uso geral e agentes — disponível em cota gratuita no AI Studio",
  "gemini-3.8-flash": "Flash principal — equilibrado, rápido e elegível ao plano gratuito",
  "gemini-3.6-flash": "Flash estável — ideal para fluxos comerciais e atendimento",
  "gemini-3.5-flash-lite": "Ultrarrápido e econômico — alto volume no plano gratuito",
  "gemini-3-flash-preview": "Preview Gemini 3 Flash",
  "gemini-3.1-pro-preview": "Preview Gemini 3.1 Pro",
  "gemini-2.5-pro": "Geração 2.5 — raciocínio e multimodal (legado)",
  "gemini-2.5-flash": "Geração 2.5 — agentes e multimodal (legado)",
  "gemini-2.5-flash-lite": "Geração 2.5 — velocidade e baixo custo (legado)",
  "gemini-2.0-flash": "GA — contexto 1M, ferramentas e visão (legado)",
  "gemini-2.5-flash-image": "Geração/edição de imagem (Nano Banana)",
  "gemini-3.1-flash-image-preview": "Imagem Nano Banana 2 — até 4K",
  "gemini-3-pro-image-preview": "Imagem Nano Banana Pro — máxima fidelidade",
  "gemini-2.0-flash-live-preview-04-09": "Áudio/vídeo em tempo real",
  "gemini-live": "APIs Live (voz/tempo real)",
  "gemini-video": "Compreensão de vídeo",
  "gemini-vision": "OCR e análise visual"
};

/** Suporte real no CRM (UI) */
export const GEMINI_MODEL_SUPPORT = {
  "gemini-4-carbon": { tier: "full", tags: ["Frontier", "Código", "Raciocínio"] },
  "gemini-4-neon": { tier: "full", tags: ["Frontier", "Agentes"] },
  "gemini-4-argon": { tier: "full", tags: ["Frontier", "Rápido"] },
  "gemini-4-hydrogen": { tier: "full", tags: ["Grátis (AI Studio)", "Agentes", "Chat"] },
  "gemini-3.8-flash": { tier: "full", tags: ["Grátis (AI Studio)", "Visão", "Agentes"] },
  "gemini-3.6-flash": { tier: "full", tags: ["Grátis (AI Studio)", "Chat", "Agentes"] },
  "gemini-3.5-flash-lite": { tier: "full", tags: ["Grátis (AI Studio)", "Alta velocidade"] },
  "gemini-3-flash-preview": { tier: "full", tags: ["Preview", "Chat"] },
  "gemini-3.1-pro-preview": { tier: "full", tags: ["Preview", "Pro"] },
  "gemini-2.5-pro": { tier: "full", tags: ["Chat", "Visão", "Legado"] },
  "gemini-2.5-flash": { tier: "full", tags: ["Chat", "Visão", "Legado"] },
  "gemini-2.5-flash-lite": { tier: "full", tags: ["Chat", "Legado"] },
  "gemini-2.0-flash": { tier: "full", tags: ["Chat", "Legado"] },
  "gemini-2.5-flash-image": { tier: "image", tags: ["Gera imagem", "Brain", "Agente"] },
  "gemini-3.1-flash-image-preview": { tier: "image", tags: ["Gera imagem", "Preview"] },
  "gemini-3-pro-image-preview": { tier: "image", tags: ["Gera imagem", "Alta fidelidade"] },
  "gemini-2.0-flash-live-preview-04-09": { tier: "alias", tags: ["Live (preview)"] },
  "gemini-live": { tier: "alias", tags: ["Usa Flash 2.0"] },
  "gemini-video": { tier: "alias", tags: ["Usa Flash 2.5"] },
  "gemini-vision": { tier: "alias", tags: ["Usa Flash 2.5 + visão"] }
};

/** Entradas para o seletor do Brain.AI */
export const GEMINI_BRAIN_MODELS = GEMINI_MODEL_IDS.map((id) => {
  const support = GEMINI_MODEL_SUPPORT[id] || { tier: "full", tags: ["Gemini"] };
  return {
    id,
    name: GEMINI_MODEL_LABELS[id] || id,
    provider: "gemini",
    active: support.tier !== "disabled",
    description: GEMINI_MODEL_DESCRIPTIONS[id] || "Google Gemini",
    supportTier: support.tier,
    supportTags: support.tags
  };
});

export function geminiModelLabel(model) {
  const id = String(model || "").trim().replace(/^gemini:/, "");
  return GEMINI_MODEL_LABELS[id] || id;
}

export function isGeminiModelId(model) {
  const id = String(model || "").trim();
  if (!id) return false;
  if (id.startsWith("gemini:")) return true;
  if (/^gemini/i.test(id)) return true;
  return GEMINI_MODEL_IDS.includes(id);
}
