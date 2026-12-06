import OpenAI from "openai";

export type LlmProviderDescriptor = {
  id: string;
  label: string;
  requiresPaidKey: boolean;
  defaultBaseUrl?: string;
  supportsChat: boolean;
  supportsImage: boolean;
  supportsVision: boolean;
};

export const LLM_PROVIDER_REGISTRY: LlmProviderDescriptor[] = [
  { id: "openai", label: "OpenAI (GPT)", requiresPaidKey: true, supportsChat: true, supportsImage: true, supportsVision: true },
  { id: "anthropic", label: "Anthropic (Claude)", requiresPaidKey: true, supportsChat: true, supportsImage: false, supportsVision: true },
  { id: "gemini", label: "Google Gemini (Grátis/Pago)", requiresPaidKey: false, supportsChat: true, supportsImage: true, supportsVision: true },
  { id: "groq", label: "GroqCloud (Tier Grátis)", requiresPaidKey: false, defaultBaseUrl: "https://api.groq.com/openai/v1", supportsChat: true, supportsImage: false, supportsVision: true },
  { id: "grok", label: "xAI Grok", requiresPaidKey: true, defaultBaseUrl: "https://api.x.ai/v1", supportsChat: true, supportsImage: false, supportsVision: true },
  { id: "openrouter", label: "OpenRouter (Multi-Modelos)", requiresPaidKey: false, defaultBaseUrl: "https://openrouter.ai/api/v1", supportsChat: true, supportsImage: false, supportsVision: true },
  { id: "local_openai", label: "Modelo Local / Ollama (OpenAI-Compatível)", requiresPaidKey: false, defaultBaseUrl: process.env.LOCAL_LLM_BASE_URL || "http://localhost:11434/v1", supportsChat: true, supportsImage: false, supportsVision: true }
];

export function isOpenRouterModelId(model?: string | null): boolean {
  return String(model || "").trim().toLowerCase().startsWith("openrouter/");
}

export function isLocalOpenAiModelId(model?: string | null): boolean {
  const m = String(model || "").trim().toLowerCase();
  return m.startsWith("ollama/") || m.startsWith("local/");
}

export function resolveOpenAiCompatibleEndpoint(params: {
  model?: string | null;
  cerebro?: any;
}): { provider: string; modelForApi: string; baseURL?: string; defaultHeaders?: Record<string, string> } {
  const rawModel = String(params.model || "").trim();
  const customUrl = String(params.cerebro?.customLlmBaseUrl || "").trim();

  if (customUrl) {
    return {
      provider: "custom_openai",
      modelForApi: rawModel.replace(/^(openrouter|ollama|local)\//i, ""),
      baseURL: customUrl
    };
  }

  if (isOpenRouterModelId(rawModel)) {
    return {
      provider: "openrouter",
      modelForApi: rawModel.replace(/^openrouter\//i, ""),
      baseURL: "https://openrouter.ai/api/v1",
      defaultHeaders: {
        "HTTP-Referer": process.env.FRONTEND_URL || "https://crm.grupoverticecompany.com.br",
        "X-Title": "Vertice Company CRM"
      }
    };
  }

  if (isLocalOpenAiModelId(rawModel)) {
    return {
      provider: "local_openai",
      modelForApi: rawModel.replace(/^(ollama|local)\//i, ""),
      baseURL: process.env.LOCAL_LLM_BASE_URL || "http://localhost:11434/v1"
    };
  }

  return { provider: "openai", modelForApi: rawModel };
}

export async function generateImageViaOpenAiCompatible(params: {
  apiKey: string;
  prompt: string;
  model?: string;
  size?: "1024x1024" | "1024x1792" | "1792x1024";
  baseURL?: string;
}): Promise<{ b64Json?: string; url?: string; model: string }> {
  const model = params.model || "gpt-image-1";
  const client = new OpenAI({
    apiKey: params.apiKey || "local-key",
    ...(params.baseURL ? { baseURL: params.baseURL } : {})
  });
  const res = await client.images.generate({
    model,
    prompt: params.prompt,
    n: 1,
    size: params.size || "1024x1024"
  });
  const first = res?.data?.[0];
  return {
    b64Json: first?.b64_json,
    url: first?.url,
    model
  };
}
