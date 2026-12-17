import { geminiGenerateContent } from "../runtime/GeminiRuntime";
import { GEMINI_DEFAULT_MODEL } from "./isGeminiModel";
import type { GeminiValidationState } from "./geminiCapabilities";

export type GeminiProbeResult =
  | null
  | {
      kind: "invalid_key" | "quota" | "model" | "network" | "unknown";
      userMessage: string;
      raw: string;
    };

export type GeminiDetailedValidation = GeminiValidationState & {
  availableModels: string[];
};

const PREFERRED_MODEL_ORDER = [
  "gemini-flash-latest",
  "gemini-3.5-flash-lite",
  "gemini-2.5-flash",
  "gemini-2.5-pro",
  "gemini-2.5-flash-lite",
  "gemini-2.0-flash",
  "gemini-1.5-flash"
];

/** Timeout curto para validação de chave/modelo — o usuário espera a resposta na tela. */
const VALIDATION_TIMEOUT_MS = Number(process.env.GEMINI_VALIDATION_TIMEOUT_MS || 15000);

/**
 * Google recusa alguns modelos para contas novas (ex.: gemini-2.5-flash
 * "no longer available to new users"). Isso não é um erro definitivo da chave,
 * então tratamos como "tenta o próximo candidato", igual a 404/indisponibilidade.
 */
function isModelUnavailableForAccount(lowerMessage: string): boolean {
  return (
    lowerMessage.includes("no longer available to new users") ||
    lowerMessage.includes("not available to new users") ||
    lowerMessage.includes("not available for your project") ||
    lowerMessage.includes("deprecated")
  );
}

export async function listAvailableGeminiModels(apiKey: string): Promise<string[]> {
  const key = String(apiKey || "").trim();
  if (!key) return [];
  try {
    const res = await fetch("https://generativelanguage.googleapis.com/v1beta/models", {
      method: "GET",
      headers: {
        "Content-Type": "application/json",
        "X-goog-api-key": key
      }
    });
    if (!res.ok) return [];
    const data: any = await res.json().catch(() => null);
    const rawModels: any[] = Array.isArray(data?.models) ? data.models : [];
    const filtered = rawModels
      .filter((m) => {
        const methods: string[] = Array.isArray(m?.supportedGenerationMethods)
          ? m.supportedGenerationMethods
          : [];
        return methods.includes("generateContent");
      })
      .map((m) => String(m?.name || "").replace(/^models\//, "").trim())
      .filter((name) => name.toLowerCase().startsWith("gemini"));

    const unique = Array.from(new Set(filtered));
    unique.sort((a, b) => {
      const ia = PREFERRED_MODEL_ORDER.indexOf(a);
      const ib = PREFERRED_MODEL_ORDER.indexOf(b);
      if (ia !== -1 && ib !== -1) return ia - ib;
      if (ia !== -1) return -1;
      if (ib !== -1) return 1;
      return a.localeCompare(b);
    });
    return unique;
  } catch {
    return [];
  }
}

export function classifyGeminiError(rawMessage: string, statusCode?: number): {
  code: string;
  message: string;
} {
  const raw = String(rawMessage || "");
  const lower = raw.toLowerCase();

  if (
    statusCode === 400 ||
    lower.includes("api_key_invalid") ||
    lower.includes("api key not valid") ||
    lower.includes("invalid api key")
  ) {
    return {
      code: "API_KEY_INVALID",
      message: "Chave de API inválida ou mal formatada. Verifique no Google AI Studio."
    };
  }
  if (
    statusCode === 403 ||
    lower.includes("permission_denied") ||
    lower.includes("permission denied") ||
    lower.includes("access_denied")
  ) {
    return {
      code: "PERMISSION_DENIED",
      message:
        "A chave não tem permissão para a Generative Language API ou há restrição de domínio/IP."
    };
  }
  if (statusCode === 404 || lower.includes("not_found") || lower.includes("not found")) {
    return {
      code: "NOT_FOUND",
      message:
        "Modelo não encontrado — selecione um dos modelos disponíveis listados para esta chave."
    };
  }
  if (
    statusCode === 429 ||
    lower.includes("resource_exhausted") ||
    lower.includes("quota") ||
    lower.includes("rate limit")
  ) {
    return {
      code: "RESOURCE_EXHAUSTED",
      message: "Cota/limite atingido na chave do Gemini."
    };
  }
  if (statusCode === 503 || lower.includes("503") || lower.includes("unavailable")) {
    return {
      code: "SERVICE_UNAVAILABLE",
      message: "Serviço do Gemini temporariamente indisponível (503). Tente novamente."
    };
  }
  return {
    code: "UNKNOWN_ERROR",
    message: raw || "Falha ao validar chave do Google Gemini."
  };
}

export async function validateGeminiKeyDetailed(
  apiKey: string,
  preferredModel?: string
): Promise<GeminiDetailedValidation> {
  const trimmedKey = String(apiKey || "").trim();
  const validatedAt = new Date().toISOString();
  if (!trimmedKey) {
    return {
      ok: false,
      status: "invalid",
      code: "API_KEY_INVALID",
      message: "Informe uma API Key do Google Gemini antes de validar.",
      availableModels: [],
      validatedAt
    };
  }

  const availableModels = await listAvailableGeminiModels(trimmedKey);
  const candidates = Array.from(
    new Set(
      [
        preferredModel,
        "gemini-3.5-flash-lite",
        ...availableModels.slice(0, 4),
        "gemini-flash-latest",
        "gemini-2.5-flash",
        "gemini-2.0-flash",
        "gemini-1.5-flash"
      ].filter(Boolean) as string[]
    )
  );

  let lastError: any = null;
  for (const candidate of candidates) {
    try {
      await geminiGenerateContent({
        apiKey: trimmedKey,
        model: candidate,
        messages: [{ role: "user", content: "ok" }],
        maxOutputTokens: 10,
        temperature: 0,
        timeoutMs: VALIDATION_TIMEOUT_MS
      });
      return {
        ok: true,
        status: "valid",
        message: `Chave Validada • Modelo Ativo (${candidate})`,
        activeModel: candidate,
        availableModels: availableModels.length ? availableModels : [candidate],
        validatedAt
      };
    } catch (e: any) {
      lastError = e;
      const lower = String(e?.message || e || "").toLowerCase();
      const shouldRetry =
        lower.includes("not found") ||
        lower.includes("404") ||
        lower.includes("503") ||
        lower.includes("unavailable") ||
        lower.includes("overloaded") ||
        lower.includes("high demand") ||
        lower.includes("timeout") ||
        isModelUnavailableForAccount(lower);
      if (shouldRetry) continue;
      break;
    }
  }

  const raw = String(lastError?.message || lastError || "");
  const classified = classifyGeminiError(raw, lastError?.status);
  return {
    ok: false,
    status: "invalid",
    code: classified.code,
    message: classified.message,
    googleMessage: raw,
    availableModels,
    validatedAt
  };
}

export async function probeGeminiApiKey(
  apiKey: string,
  model = GEMINI_DEFAULT_MODEL
): Promise<GeminiProbeResult> {
  const candidates = Array.from(
    new Set(
      [
        model || "gemini-flash-latest",
        "gemini-flash-latest",
        "gemini-3.5-flash-lite",
        "gemini-2.5-flash",
        "gemini-2.5-pro",
        "gemini-2.5-flash-lite",
        "gemini-2.0-flash",
        GEMINI_DEFAULT_MODEL
      ].filter(Boolean)
    )
  );
  let lastError: any = null;
  let allFailuresWereHighDemand = true;

  for (const candidate of candidates) {
    try {
      await geminiGenerateContent({
        apiKey,
        model: candidate,
        messages: [{ role: "user", content: "Responda apenas: ok" }],
        maxOutputTokens: 16,
        temperature: 0,
        timeoutMs: VALIDATION_TIMEOUT_MS
      });
      return null;
    } catch (e: any) {
      lastError = e;
      const lower = String(e?.message || e || "").toLowerCase();
      const isHighDemand =
        lower.includes("503") ||
        lower.includes("502") ||
        lower.includes("500") ||
        lower.includes("service unavailable") ||
        lower.includes("unavailable") ||
        lower.includes("overloaded") ||
        lower.includes("high demand") ||
        lower.includes("timeout");
      const isRetryableModelError =
        lower.includes("not found") ||
        lower.includes("404") ||
        lower.includes("is not supported") ||
        isModelUnavailableForAccount(lower) ||
        isHighDemand;
      if (!isHighDemand) allFailuresWereHighDemand = false;
      if (isRetryableModelError) {
        continue;
      }
      break;
    }
  }

  if (allFailuresWereHighDemand && lastError) {
    const rawHighDemand = String(lastError?.message || lastError || "");
    return {
      kind: "network",
      userMessage: `Google Gemini (503 • alta demanda temporária): ${rawHighDemand}. Tente salvar novamente em alguns instantes.`,
      raw: rawHighDemand
    };
  }

  const raw = String(lastError?.message || lastError || "");
  const lower = raw.toLowerCase();
  if (
    lower.includes("403") ||
    lower.includes("permission_denied") ||
    lower.includes("permission denied") ||
    lower.includes("access_denied")
  ) {
    return {
      kind: "invalid_key",
      userMessage: `Google Gemini (403): ${raw}`,
      raw
    };
  }
  if (lower.includes("api key") || lower.includes("api_key") || lower.includes("401")) {
    return {
      kind: "invalid_key",
      userMessage: `Google Gemini (Chave inválida): ${raw}`,
      raw
    };
  }
  if (lower.includes("quota") || lower.includes("429")) {
    return {
      kind: "quota",
      userMessage: `Google Gemini (Cota/Limite): ${raw}`,
      raw
    };
  }
  if (lower.includes("not found") || lower.includes("404")) {
    return {
      kind: "model",
      userMessage: `Google Gemini (Modelo indisponível): ${raw}`,
      raw
    };
  }
  if (
    lower.includes("503") ||
    lower.includes("service unavailable") ||
    lower.includes("unavailable") ||
    lower.includes("overloaded")
  ) {
    return {
      kind: "network",
      userMessage: `Google Gemini (503): ${raw}`,
      raw
    };
  }
  if (lower.includes("timeout") || lower.includes("network")) {
    return {
      kind: "network",
      userMessage: `Google Gemini (Rede): ${raw}`,
      raw
    };
  }
  return {
    kind: "unknown",
    userMessage: `Falha ao validar API Key: ${raw}`,
    raw
  };
}
