import { geminiGenerateContent } from "../../providers/gemini/runtime/GeminiRuntime";
import { tryLoadGeminiApiKeyForCompany } from "../../providers/gemini/services/GeminiIntegrationService";
import { isGeminiModelId } from "../../providers/gemini/utils/isGeminiModel";
import { validateGeminiKeyDetailed } from "../../providers/gemini/utils/probeGeminiApiKey";
import { tryLoadGrokApiKeyForCompany } from "../../providers/grok/services/GrokIntegrationService";
import { tryLoadGroqApiKeyForCompany } from "../../providers/groq/services/GroqIntegrationService";
import AnthropicIntegration from "../../models/AnthropicIntegration";
import { decryptAnthropicApiKeySecret } from "../../providers/anthropic/utils/anthropicApiKeyCrypto";
import { ANTHROPIC_ALLOWED_MODEL_IDS } from "../../providers/anthropic/utils/isClaudeModel";
import { getBrainPlatformGeminiKey } from "../AiBrainServices/brainPlatformCredentials";
import Company from "../../models/Company";
import Setting from "../../models/Setting";
import LeadPipelineStage from "../../models/LeadPipelineStage";
import Prompt from "../../models/Prompt";
import AppError from "../../errors/AppError";

export type PromptCapacityLevel = "economico" | "equilibrado" | "avancado";
export type PromptProviderKey = "gemini" | "openai" | "anthropic" | "grok" | "groq" | "openrouter";

const CAPACITY_MODEL_PREFERENCES: Record<
  PromptProviderKey,
  Record<PromptCapacityLevel, string[]>
> = {
  gemini: {
    economico: ["gemini-flash-latest", "gemini-2.5-flash-lite", "gemini-2.0-flash"],
    equilibrado: ["gemini-2.5-flash", "gemini-flash-latest", "gemini-2.0-flash"],
    avancado: ["gemini-2.5-pro", "gemini-2.5-flash", "gemini-flash-latest"]
  },
  openai: {
    economico: ["gpt-4o-mini"],
    equilibrado: ["gpt-4o", "gpt-4o-mini"],
    avancado: ["o3-mini", "gpt-4o"]
  },
  anthropic: {
    economico: ["claude-haiku-4-5-20251001", "claude-3-5-haiku-latest"],
    equilibrado: ["claude-sonnet-4-6", "claude-sonnet-4-5-20250929", "claude-3-5-sonnet-latest"],
    avancado: ["claude-opus-5-5", "claude-sonnet-4-6", "claude-sonnet-4-5-20250929"]
  },
  grok: {
    economico: ["grok-3-mini", "grok-2-latest"],
    equilibrado: ["grok-3", "grok-3-latest", "grok-2-latest"],
    avancado: ["grok-4", "grok-3", "grok-3-latest"]
  },
  groq: {
    economico: ["llama-3.1-8b-instant"],
    equilibrado: ["llama-3.3-70b-versatile"],
    avancado: ["deepseek-r1-distill-llama-70b", "llama-3.3-70b-versatile"]
  },
  openrouter: {
    economico: ["openai/gpt-4o-mini"],
    equilibrado: ["openai/gpt-4o"],
    avancado: ["anthropic/claude-3.7-sonnet", "openai/gpt-4o"]
  }
};

export function inferProviderFromInput(
  provider?: string | null,
  model?: string | null,
  apiKey?: string | null
): PromptProviderKey {
  const p = String(provider || "").toLowerCase().trim();
  if (p === "gemini" || p === "google") return "gemini";
  if (p === "anthropic" || p === "claude") return "anthropic";
  if (p === "grok" || p === "xai") return "grok";
  if (p === "groq") return "groq";
  if (p === "openrouter") return "openrouter";
  if (p === "openai") return "openai";

  const m = String(model || "").toLowerCase().trim();
  if (isGeminiModelId(m)) return "gemini";
  if (m.includes("claude")) return "anthropic";
  if (m.includes("grok")) return "grok";
  if (m.includes("llama") || m.includes("groq")) return "groq";
  if (m.includes("/")) return "openrouter";

  const k = String(apiKey || "").trim();
  if (k.startsWith("AQ.") || k.startsWith("AIza")) return "gemini";
  if (k.startsWith("sk-ant-")) return "anthropic";
  if (k.startsWith("xai-")) return "grok";
  if (k.startsWith("gsk_")) return "groq";
  if (k.startsWith("sk-or-")) return "openrouter";
  return "gemini";
}

export function resolveModelForCapacity(
  provider: PromptProviderKey,
  level: PromptCapacityLevel = "equilibrado",
  availableModels: string[] = []
): string {
  const prefs =
    CAPACITY_MODEL_PREFERENCES[provider]?.[level] ||
    CAPACITY_MODEL_PREFERENCES[provider]?.equilibrado ||
    ["gemini-flash-latest"];

  if (availableModels.length > 0) {
    for (const candidate of prefs) {
      const found = availableModels.find(
        (m) => m.toLowerCase() === candidate.toLowerCase()
      );
      if (found) return found;
    }
  }
  return prefs[0];
}

async function resolveEffectiveApiKey(params: {
  companyId: number;
  provider: PromptProviderKey;
  explicitKey?: string | null;
}): Promise<{ apiKey: string; source: "agent" | "company" | "platform" | "none" }> {
  const explicit = String(params.explicitKey || "").trim();
  if (explicit && explicit !== "__use_company_key__") {
    return { apiKey: explicit, source: "agent" };
  }

  if (params.provider === "gemini") {
    const companyKey = await tryLoadGeminiApiKeyForCompany(params.companyId);
    if (companyKey) return { apiKey: companyKey, source: "company" };
    const platformKey = getBrainPlatformGeminiKey();
    if (platformKey) return { apiKey: platformKey, source: "platform" };
  }

  if (params.provider === "openai") {
    try {
      const setting = await Setting.findOne({
        where: { companyId: params.companyId, key: "agent_integration" }
      });
      if (setting?.value) {
        const parsed =
          typeof setting.value === "string"
            ? JSON.parse(setting.value)
            : setting.value;
        const sk = String((parsed as any)?.apiKey || "").trim();
        if (sk) return { apiKey: sk, source: "company" };
      }
    } catch {
      // ignore
    }
    const company = await Company.findByPk(params.companyId);
    const k = String((company as any)?.openaiApiKey || process.env.OPENAI_API_KEY || "").trim();
    if (k) return { apiKey: k, source: "company" };
  }

  if (params.provider === "anthropic") {
    try {
      const row = await AnthropicIntegration.findOne({
        where: { companyId: params.companyId }
      });
      if (row?.apiKeyEncrypted) {
        const plain = decryptAnthropicApiKeySecret(row.apiKeyEncrypted) || "";
        if (plain.trim()) return { apiKey: plain.trim(), source: "company" };
      }
    } catch {
      // ignore
    }
  }

  if (params.provider === "grok") {
    const grokKey = await tryLoadGrokApiKeyForCompany(params.companyId);
    if (grokKey) return { apiKey: grokKey, source: "company" };
  }

  if (params.provider === "groq") {
    const groqKey = await tryLoadGroqApiKeyForCompany(params.companyId);
    if (groqKey) return { apiKey: groqKey, source: "company" };
  }

  return { apiKey: "", source: "none" };
}

export async function validatePromptApiKeyUnified(params: {
  companyId: number;
  provider?: string;
  apiKey?: string;
  model?: string;
  capacityLevel?: PromptCapacityLevel;
}) {
  const provider = inferProviderFromInput(params.provider, params.model, params.apiKey);
  const level: PromptCapacityLevel = params.capacityLevel || "equilibrado";
  const resolved = await resolveEffectiveApiKey({
    companyId: params.companyId,
    provider,
    explicitKey: params.apiKey
  });

  if (!resolved.apiKey) {
    return {
      ok: false,
      provider,
      source: resolved.source,
      message:
        "Nenhuma chave API encontrada. Informe uma chave para este agente ou configure em Conexões / Brain.AI.",
      availableModels: [] as string[],
      recommendedModel: resolveModelForCapacity(provider, level)
    };
  }

  if (provider === "gemini") {
    const preferred = resolveModelForCapacity("gemini", level);
    const v = await validateGeminiKeyDetailed(resolved.apiKey, preferred);
    const recommendedModel = resolveModelForCapacity(
      "gemini",
      level,
      v.availableModels || []
    );
    return {
      ok: v.ok,
      provider: "gemini",
      source: resolved.source,
      code: v.code,
      message: v.ok
        ? `Chave compatível • Modelo selecionado: ${recommendedModel}`
        : v.googleMessage || v.message,
      googleMessage: v.googleMessage,
      availableModels: v.availableModels || [],
      recommendedModel
    };
  }

  if (provider === "openai" || provider === "openrouter" || provider === "groq" || provider === "grok") {
    const baseUrl =
      provider === "openrouter"
        ? "https://openrouter.ai/api/v1/models"
        : provider === "groq"
          ? "https://api.groq.com/openai/v1/models"
          : provider === "grok"
            ? "https://api.x.ai/v1/models"
            : "https://api.openai.com/v1/models";

    try {
      const res = await fetch(baseUrl, {
        headers: {
          Authorization: `Bearer ${resolved.apiKey}`,
          "Content-Type": "application/json"
        }
      });
      if (!res.ok) {
        const raw = await res.text().catch(() => "");
        let msg = `HTTP ${res.status}`;
        try {
          const parsed = JSON.parse(raw);
          msg = parsed?.error?.message || raw || msg;
        } catch {
          if (raw) msg = raw;
        }
        return {
          ok: false,
          provider,
          source: resolved.source,
          message: msg,
          availableModels: [] as string[],
          recommendedModel: resolveModelForCapacity(provider, level)
        };
      }
      const data: any = await res.json().catch(() => ({}));
      const ids: string[] = Array.isArray(data?.data)
        ? data.data.map((m: any) => String(m?.id || "")).filter(Boolean).slice(0, 40)
        : [];
      const recommendedModel = resolveModelForCapacity(provider, level, ids);
      return {
        ok: true,
        provider,
        source: resolved.source,
        message: `Chave compatível • Modelo selecionado: ${recommendedModel}`,
        availableModels: ids,
        recommendedModel
      };
    } catch (e: any) {
      return {
        ok: false,
        provider,
        source: resolved.source,
        message: String(e?.message || e || "Erro ao validar chave."),
        availableModels: [] as string[],
        recommendedModel: resolveModelForCapacity(provider, level)
      };
    }
  }

  // Anthropic check via /v1/models
  try {
    const res = await fetch("https://api.anthropic.com/v1/models", {
      headers: {
        "x-api-key": resolved.apiKey,
        "anthropic-version": "2023-06-01",
        "Content-Type": "application/json"
      }
    });
    if (res.ok) {
      const data: any = await res.json().catch(() => ({}));
      const ids: string[] = Array.isArray(data?.data)
        ? data.data.map((m: any) => String(m?.id || "")).filter(Boolean)
        : Array.from(ANTHROPIC_ALLOWED_MODEL_IDS);
      const recommendedModel = resolveModelForCapacity("anthropic", level, ids);
      return {
        ok: true,
        provider: "anthropic",
        source: resolved.source,
        message: `Chave compatível • Modelo selecionado: ${recommendedModel}`,
        availableModels: ids.length ? ids : Array.from(ANTHROPIC_ALLOWED_MODEL_IDS),
        recommendedModel
      };
    }
  } catch {
    // fallback para lista local caso rede externa falhe
  }

  const recommendedModel = resolveModelForCapacity("anthropic", level);
  return {
    ok: Boolean(resolved.apiKey),
    provider,
    source: resolved.source,
    message: `Chave configurada • Modelo selecionado: ${recommendedModel}`,
    availableModels: Array.from(ANTHROPIC_ALLOWED_MODEL_IDS),
    recommendedModel
  };
}

export async function testPromptSandboxChat(params: {
  companyId: number;
  promptId?: number;
  provider?: string;
  apiKey?: string;
  model?: string;
  capacityLevel?: PromptCapacityLevel;
  systemPrompt?: string;
  functions?: { text?: boolean; audio?: boolean; kanban?: boolean };
  messages: Array<{ role: string; content: string }>;
}) {
  let promptRow: Prompt | null = null;
  if (params.promptId) {
    promptRow = await Prompt.findOne({
      where: { id: params.promptId, companyId: params.companyId }
    });
  }

  const explicitOrSavedKey =
    params.apiKey && params.apiKey !== "__use_company_key__"
      ? params.apiKey
      : promptRow?.apiKey || "";

  const provider = inferProviderFromInput(
    params.provider,
    params.model || promptRow?.model,
    explicitOrSavedKey
  );
  const level: PromptCapacityLevel = params.capacityLevel || "equilibrado";
  const resolved = await resolveEffectiveApiKey({
    companyId: params.companyId,
    provider,
    explicitKey: explicitOrSavedKey
  });

  if (!resolved.apiKey) {
    throw new AppError(
      "Nenhuma chave API disponível para testar este agente. Configure em Conexões/Brain ou informe na Etapa 1.",
      422
    );
  }

  const chosenModel =
    params.model || resolveModelForCapacity(provider, level);

  const stages = await LeadPipelineStage.findAll({
    where: { companyId: params.companyId },
    attributes: ["label"],
    order: [["order", "ASC"]],
    limit: 12
  }).catch(() => []);
  const stageLabels = stages.map((s) => s.label).filter(Boolean);

  const fnHints: string[] = [];
  if (params.functions?.text !== false) fnHints.push("Atendimento por texto");
  if (params.functions?.audio) fnHints.push("Respostas compatíveis com TTS/áudio (frases naturais)");
  if (params.functions?.kanban) {
    fnHints.push(
      `Qualificação e sugestão de etapa no funil (${stageLabels.join(" -> ") || "padrão"})`
    );
  }

  const systemInstruction = `${params.systemPrompt || promptRow?.prompt || "Você é um agente de atendimento cordial."}

Funções ativas: ${fnHints.join(" | ") || "Atendimento por texto"}
Nível de raciocínio selecionado: ${level}`;

  const started = Date.now();
  if (provider === "gemini") {
    const out = await geminiGenerateContent({
      apiKey: resolved.apiKey,
      model: chosenModel,
      systemInstruction,
      messages: params.messages,
      maxOutputTokens: level === "avancado" ? 4096 : 1536,
      temperature: level === "economico" ? 0.3 : 0.5
    });
    return {
      ok: true,
      provider,
      modelUsed: out.model,
      capacityLevel: level,
      reply: out.text,
      latencyMs: out.latencyMs || Date.now() - started
    };
  }

  if (provider === "anthropic") {
    const res = await fetch("https://api.anthropic.com/v1/messages", {
      method: "POST",
      headers: {
        "x-api-key": resolved.apiKey,
        "anthropic-version": "2023-06-01",
        "Content-Type": "application/json"
      },
      body: JSON.stringify({
        model: chosenModel,
        max_tokens: level === "avancado" ? 4096 : 1536,
        temperature: level === "economico" ? 0.3 : 0.5,
        system: systemInstruction,
        messages: params.messages.map((m) => ({
          role: m.role === "assistant" ? "assistant" : "user",
          content: m.content
        }))
      })
    });
    if (!res.ok) {
      const raw = await res.text().catch(() => "");
      let msg = `HTTP ${res.status}`;
      try {
        const parsed = JSON.parse(raw);
        msg = parsed?.error?.message || raw || msg;
      } catch {
        if (raw) msg = raw;
      }
      throw new AppError(msg, res.status >= 400 && res.status < 500 ? res.status : 502);
    }
    const data: any = await res.json();
    const reply = Array.isArray(data?.content)
      ? data.content.map((b: any) => b?.text || "").join("").trim()
      : "";
    return {
      ok: true,
      provider,
      modelUsed: chosenModel,
      capacityLevel: level,
      reply,
      latencyMs: Date.now() - started
    };
  }

  // OpenAI / OpenRouter / Groq / Grok (xAI)
  const endpoint =
    provider === "openrouter"
      ? "https://openrouter.ai/api/v1/chat/completions"
      : provider === "groq"
        ? "https://api.groq.com/openai/v1/chat/completions"
        : provider === "grok"
          ? "https://api.x.ai/v1/chat/completions"
          : "https://api.openai.com/v1/chat/completions";

  const res = await fetch(endpoint, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${resolved.apiKey}`,
      "Content-Type": "application/json"
    },
    body: JSON.stringify({
      model: chosenModel,
      messages: [
        { role: "system", content: systemInstruction },
        ...params.messages.map((m) => ({
          role: m.role === "assistant" ? "assistant" : "user",
          content: m.content
        }))
      ],
      temperature: level === "economico" ? 0.3 : 0.5
    })
  });

  if (!res.ok) {
    const raw = await res.text().catch(() => "");
    let msg = `HTTP ${res.status}`;
    try {
      const parsed = JSON.parse(raw);
      msg = parsed?.error?.message || raw || msg;
    } catch {
      if (raw) msg = raw;
    }
    throw new AppError(msg, res.status >= 400 && res.status < 500 ? res.status : 502);
  }

  const data: any = await res.json();
  const reply = String(data?.choices?.[0]?.message?.content || "").trim();
  return {
    ok: true,
    provider,
    modelUsed: chosenModel,
    capacityLevel: level,
    reply,
    latencyMs: Date.now() - started
  };
}
