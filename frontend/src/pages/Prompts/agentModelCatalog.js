import { modelInfo } from "./openAiIntegrationConstants";
import { CLAUDE_MODEL_LABELS, claudeModelLabel, isClaudeModelId } from "../../providers/anthropic/models";
import {
  AGENT_GEMINI_PRIMARY_MODELS,
  GEMINI_MODEL_LABELS,
  geminiModelLabel,
  isGeminiModelId
} from "../../providers/gemini/models";
import {
  AGENT_GROK_PRIMARY_MODELS,
  GROK_MODEL_LABELS,
  grokModelLabel,
  isGrokModelId
} from "../../providers/grok/models";
import {
  AGENT_GROQ_PRIMARY_MODELS,
  GROQ_MODEL_LABELS,
  groqModelLabel,
  isGroqModelId
} from "../../providers/groq/models";
import { geminiModelInfo } from "./geminiIntegrationConstants";

/** Principais modelos OpenAI no editor de agentes (sem repetir famílias/versões). */
export const AGENT_OPENROUTER_PRIMARY_MODELS = [
  "openrouter/auto",
  "openrouter/meta-llama/llama-3.3-70b-instruct:free",
  "openrouter/deepseek/deepseek-r1:free"
];

export const AGENT_LOCAL_PRIMARY_MODELS = [
  "ollama/llama3.2",
  "ollama/qwen2.5"
];

export const AGENT_OPENAI_PRIMARY_MODELS = [
  "gpt-6.2-sol",
  "gpt-6.1-terra",
  "gpt-6.2-astra",
  "gpt-6-luna",
  "gpt-4o",
  "gpt-4o-mini"
];

export const AGENT_OPENAI_MODEL_GROUPS = [
  { label: "OpenAI", models: AGENT_OPENAI_PRIMARY_MODELS }
];

export const AGENT_OPENAI_MODEL_IDS = [...AGENT_OPENAI_PRIMARY_MODELS];

/**
 * Principais modelos Claude — listados no agente somente com integração Claude ativa em Conexões.
 */
export const AGENT_CLAUDE_PRIMARY_MODELS = [
  "claude-sonnet-5-5",
  "claude-haiku-5-5",
  "claude-opus-5-5",
  "claude-fable-5-2",
  "claude-sonnet-4-6",
  "claude-haiku-4-5-20251001"
];

export const AGENT_CLAUDE_MODEL_GROUPS = [
  { label: "Claude", models: AGENT_CLAUDE_PRIMARY_MODELS }
];

export const AGENT_CLAUDE_MODEL_IDS = [...AGENT_CLAUDE_PRIMARY_MODELS];

/** Principais modelos Gemini — integração isolada em Conexões. */
export { AGENT_GEMINI_PRIMARY_MODELS };
export const AGENT_GEMINI_MODEL_IDS = [...AGENT_GEMINI_PRIMARY_MODELS];

/** Principais modelos Grok (xAI). */
export { AGENT_GROK_PRIMARY_MODELS };
export const AGENT_GROK_MODEL_IDS = [...AGENT_GROK_PRIMARY_MODELS];

/** Principais modelos GroqCloud (plano gratuito). */
export { AGENT_GROQ_PRIMARY_MODELS };
export const AGENT_GROQ_MODEL_IDS = [...AGENT_GROQ_PRIMARY_MODELS];

/**
 * Monta grupos do select de modelo do agente (sem IDs duplicados).
 * Itens ficam desabilitados (cinza) se a integração correspondente não estiver pronta.
 */
export function buildAgentModelSelectGroups({
  provider = "auto",
  openAiReady = false,
  claudeReady = false,
  geminiReady = false,
  grokReady = false,
  groqReady = false,
  currentModelId = ""
}) {
  const groups = [];
  const seen = new Set();
  const cur = String(currentModelId || "").trim();
  const curIsClaude = isClaudeModelId(cur);
  const curIsGemini = isGeminiModelId(cur);
  const curIsGrok = isGrokModelId(cur);
  const curIsGroq = isGroqModelId(cur);

  const pushGroup = (label, models, prov, disabled = false) => {
    const uniq = models.filter((id) => {
      const key = String(id).trim();
      if (!key || seen.has(key)) return false;
      seen.add(key);
      return true;
    });
    if (uniq.length) groups.push({ label, models: uniq, provider: prov, disabled });
  };

  const showOpenAi = provider === "openai" || provider === "auto";
  const showClaude = provider === "anthropic" || provider === "auto";
  const showGemini = provider === "gemini" || provider === "auto";
  const showGroq = provider === "groq" || provider === "auto";
  const showGrok = provider === "grok" || provider === "auto";

  if (showOpenAi) {
    pushGroup("OpenAI", AGENT_OPENAI_PRIMARY_MODELS, "openai", !openAiReady);
  }
  if (showClaude) {
    pushGroup("Claude", AGENT_CLAUDE_PRIMARY_MODELS, "anthropic", !claudeReady);
  }
  if (showGemini) {
    pushGroup("Gemini (Google)", AGENT_GEMINI_PRIMARY_MODELS, "gemini", !geminiReady);
  }
  if (showGroq) {
    pushGroup("GroqCloud (Grátis)", AGENT_GROQ_PRIMARY_MODELS, "groq", !groqReady);
  }
  if (showGrok) {
    pushGroup("Grok", AGENT_GROK_PRIMARY_MODELS, "grok", !grokReady);
  }
  if (provider === "openrouter" || provider === "auto") {
    pushGroup("OpenRouter (Multi-LLM)", AGENT_OPENROUTER_PRIMARY_MODELS, "openrouter", false);
  }
  if (provider === "local_openai" || provider === "auto") {
    pushGroup("Local / Ollama", AGENT_LOCAL_PRIMARY_MODELS, "local_openai", false);
  }

  if (cur && !seen.has(cur)) {
    const curProvider = curIsGroq
      ? "groq"
      : curIsGrok
        ? "grok"
        : curIsGemini
          ? "gemini"
          : curIsClaude
            ? "anthropic"
            : "openai";
    const curLabel = curIsGroq
      ? "Modelo atual (Groq)"
      : curIsGrok
        ? "Modelo atual (Grok)"
        : curIsGemini
          ? "Modelo atual (Gemini)"
          : curIsClaude
            ? "Modelo atual (Claude)"
            : "Modelo atual";
    groups.unshift({
      label: curLabel,
      models: [cur],
      provider: curProvider
    });
  }

  return groups;
}

export const claudeModelInfo = {
  "claude-sonnet-5-5": {
    title: "Claude Sonnet 5.5",
    desc: "Equilíbrio ideal Anthropic 2026 — atendimento, ferramentas e thinking adaptativo.",
    context: "1M",
    speed: "Rápido",
    quality: "Muito alta",
    cost: "Médio",
    iconColor: "#D97757"
  },
  "claude-haiku-5-5": {
    title: "Claude Haiku 5.5",
    desc: "Ultrarrápido e baixíssimo custo para alto volume de tickets.",
    context: "1M",
    speed: "Muito rápido",
    quality: "Alta",
    cost: "Muito baixo",
    iconColor: "#D97757"
  },
  "claude-opus-5-5": {
    title: "Claude Opus 5.5",
    desc: "Máxima precisão para análises complexas e documentos extensos.",
    context: "1M",
    speed: "Moderado",
    quality: "Máxima",
    cost: "Alto",
    iconColor: "#D97757"
  },
  "claude-fable-5-2": {
    title: "Claude Fable 5.2",
    desc: "Frontier reasoning + engenharia autônoma com 1M de contexto.",
    context: "1M",
    speed: "Moderado",
    quality: "Frontier",
    cost: "Premium",
    iconColor: "#B45309"
  },
  "claude-fable-5": {
    title: "Claude Fable 5",
    desc: "Frontier Mythos-class — raciocínio longo, código autônomo e documentos de 1M tokens.",
    context: "1M",
    speed: "Moderado",
    quality: "Frontier",
    cost: "Premium",
    iconColor: "#B45309"
  },
  "claude-sonnet-4-6": {
    title: "Claude Sonnet 4.6",
    desc: "Equilíbrio entre inteligência, velocidade e custo.",
    context: "200K",
    speed: "Rápido",
    quality: "Muito alta",
    cost: "Médio",
    iconColor: "#D97757"
  },
  "claude-sonnet-4-5-20250929": {
    title: "Claude Sonnet 4.5",
    desc: "Sonnet estável — excelência geral.",
    context: "200K",
    speed: "Rápido",
    quality: "Muito alta",
    cost: "Médio",
    iconColor: "#D97757"
  },
  "claude-haiku-4-5-20251001": {
    title: "Claude Haiku 4.5",
    desc: "Rápido e econômico para alto volume.",
    context: "200K",
    speed: "Muito rápido",
    quality: "Alta",
    cost: "Baixo",
    iconColor: "#D97757"
  },
  "claude-opus-4-6": {
    title: "Claude Opus 4.6",
    desc: "Máxima qualidade Anthropic.",
    context: "200K",
    speed: "Moderado",
    quality: "Máxima",
    cost: "Alto",
    iconColor: "#D97757"
  }
};

export const grokModelInfo = {
  "grok-4.7": {
    title: "Grok 4.7",
    desc: "Flagship xAI — multimodal, código e uso geral.",
    context: "256K+",
    speed: "Rápido",
    quality: "Máxima",
    cost: "Médio/Alto",
    iconColor: "#1C1C1C"
  },
  "grok-4.6": {
    title: "Grok 4.6",
    desc: "Otimizado para agentes, código e tool calling.",
    context: "256K+",
    speed: "Rápido",
    quality: "Muito alta",
    cost: "Médio",
    iconColor: "#1C1C1C"
  },
  "grok-4.20-non-reasoning": {
    title: "Grok 4.20 Fast Support",
    desc: "Baixa latência pensado para atendimento ao cliente.",
    context: "256K+",
    speed: "Muito rápido",
    quality: "Alta",
    cost: "Médio",
    iconColor: "#1C1C1C"
  },
  "grok-4.20-reasoning": {
    title: "Grok 4.20 Reasoning",
    desc: "Raciocínio estruturado com baixa alucinação.",
    context: "256K+",
    speed: "Rápido",
    quality: "Muito alta",
    cost: "Médio",
    iconColor: "#1C1C1C"
  },
  "grok-4.1-fast": {
    title: "Grok 4.1 Fast",
    desc: "Janela 2M com velocidade alta para atendimento.",
    context: "2M",
    speed: "Muito rápido",
    quality: "Alta",
    cost: "Baixo/Médio",
    iconColor: "#1C1C1C"
  },
  "grok-4-1-fast": {
    title: "Grok 4.1 Fast",
    desc: "Rápido e recomendado para atendimento.",
    context: "128K+",
    speed: "Muito rápido",
    quality: "Alta",
    cost: "Médio",
    iconColor: "#1C1C1C"
  },
  "grok-4-1-fast-reasoning": {
    title: "Grok 4.1 Fast Reasoning",
    desc: "Fast com raciocínio reforçado.",
    context: "128K+",
    speed: "Rápido",
    quality: "Muito alta",
    cost: "Médio",
    iconColor: "#1C1C1C"
  },
  "grok-4": {
    title: "Grok 4",
    desc: "Modelo principal xAI.",
    context: "256K+",
    speed: "Moderado",
    quality: "Máxima",
    cost: "Alto",
    iconColor: "#1C1C1C"
  },
  "grok-3": {
    title: "Grok 3",
    desc: "Geração anterior estável.",
    context: "128K",
    speed: "Rápido",
    quality: "Alta",
    cost: "Médio",
    iconColor: "#1C1C1C"
  },
  "grok-3-mini": {
    title: "Grok 3 Mini",
    desc: "Econômico para alto volume.",
    context: "128K",
    speed: "Muito rápido",
    quality: "Boa",
    cost: "Baixo",
    iconColor: "#1C1C1C"
  },
  "grok-2-vision-1212": {
    title: "Grok 2 Vision",
    desc: "Compreensão de imagens.",
    context: "32K",
    speed: "Rápido",
    quality: "Alta",
    cost: "Médio",
    iconColor: "#1C1C1C"
  }
};

export const groqModelInfo = {
  "llama-3.3-70b-versatile": {
    title: "Llama 3.3 70B Versatile (Groq)",
    desc: "Gratuito (cota console.groq.com) — ótimo equilíbrio para atendimento e ferramentas.",
    context: "128K",
    speed: "Ultrarrápido",
    quality: "Muito alta",
    cost: "Grátis / Baixo",
    iconColor: "#F55036"
  },
  "llama-3.1-8b-instant": {
    title: "Llama 3.1 8B Instant (Groq)",
    desc: "Gratuito — respostas instantâneas e triagem de alto volume.",
    context: "128K",
    speed: "Ultrarrápido",
    quality: "Boa",
    cost: "Grátis / Muito baixo",
    iconColor: "#F55036"
  },
  "openai/gpt-oss-120b": {
    title: "GPT-OSS 120B (Groq)",
    desc: "Gratuito na Groq — modelo aberto de raciocínio avançado.",
    context: "128K",
    speed: "Muito rápido",
    quality: "Muito alta",
    cost: "Grátis / Baixo",
    iconColor: "#F55036"
  },
  "openai/gpt-oss-20b": {
    title: "GPT-OSS 20B (Groq)",
    desc: "Gratuito na Groq — leve e veloz para fluxos curtos.",
    context: "128K",
    speed: "Ultrarrápido",
    quality: "Alta",
    cost: "Grátis / Muito baixo",
    iconColor: "#F55036"
  },
  "qwen/qwen3.8-27b": {
    title: "Qwen 3.8 27B (Groq)",
    desc: "Gratuito na Groq — ótimo em raciocínio estruturado e ferramentas.",
    context: "128K",
    speed: "Muito rápido",
    quality: "Muito alta",
    cost: "Grátis / Baixo",
    iconColor: "#F55036"
  }
};

export function resolveModelMeta(modelId) {
  const id = String(modelId || "").trim();
  if (!id) return null;
  if (isGroqModelId(id)) {
    return (
      groqModelInfo[id] || {
        title: groqModelLabel(id),
        desc: "Modelo GroqCloud (plano gratuito em console.groq.com).",
        context: "128K",
        speed: "Ultrarrápido",
        quality: "Alta",
        cost: "Grátis / Baixo",
        iconColor: "#F55036"
      }
    );
  }
  if (isGrokModelId(id)) {
    return (
      grokModelInfo[id] || {
        title: grokModelLabel(id),
        desc: "Modelo Grok (xAI).",
        context: "—",
        speed: "—",
        quality: "—",
        cost: "—",
        iconColor: "#1C1C1C"
      }
    );
  }
  if (isGeminiModelId(id)) {
    return (
      geminiModelInfo[id] || {
        title: geminiModelLabel(id),
        desc: "Modelo Google Gemini.",
        context: "1M",
        speed: "—",
        quality: "—",
        cost: "—",
        iconColor: "#4285F4"
      }
    );
  }
  if (isClaudeModelId(id)) {
    return (
      claudeModelInfo[id] || {
        title: claudeModelLabel(id),
        desc: "Modelo Claude (Anthropic).",
        context: "200K",
        speed: "—",
        quality: "—",
        cost: "—",
        iconColor: "#D97757"
      }
    );
  }
  return (
    modelInfo[id] || {
      title: id,
      desc: "Modelo OpenAI.",
      context: "—",
      speed: "—",
      quality: "—",
      cost: "—",
      iconColor: "#10a37f"
    }
  );
}

export function labelForAgentModel(modelId) {
  const id = String(modelId || "").trim();
  if (isGroqModelId(id)) return GROQ_MODEL_LABELS[id] || groqModelLabel(id);
  if (isGrokModelId(id)) return GROK_MODEL_LABELS[id] || grokModelLabel(id);
  if (isGeminiModelId(id)) return GEMINI_MODEL_LABELS[id] || geminiModelLabel(id);
  if (isClaudeModelId(id)) return CLAUDE_MODEL_LABELS[id] || id;
  return modelInfo[id]?.title || id;
}
