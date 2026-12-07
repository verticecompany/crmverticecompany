import { geminiGenerateContent } from "../runtime/GeminiRuntime";
import { GEMINI_DEFAULT_MODEL } from "./isGeminiModel";

export type GeminiProbeResult =
  | null
  | {
      kind: "invalid_key" | "quota" | "model" | "network" | "unknown";
      userMessage: string;
      raw: string;
    };

export async function probeGeminiApiKey(
  apiKey: string,
  model = GEMINI_DEFAULT_MODEL
): Promise<GeminiProbeResult> {
  const candidates = Array.from(
    new Set(
      [
        model,
        GEMINI_DEFAULT_MODEL,
        "gemini-3.8-flash",
        "gemini-2.5-flash",
        "gemini-2.5-flash-lite",
        "gemini-2.0-flash",
        "gemini-3.5-flash-lite",
        "gemini-3.6-flash",
        "gemini-4-hydrogen",
        "gemini-3-flash-preview",
        "gemini-flash-latest"
      ].filter(Boolean)
    )
  );
  let lastError: any = null;

  for (const candidate of candidates) {
    try {
      await geminiGenerateContent({
        apiKey,
        model: candidate,
        messages: [{ role: "user", content: "Responda apenas: ok" }],
        maxOutputTokens: 16,
        temperature: 0
      });
      return null;
    } catch (e: any) {
      lastError = e;
      const lower = String(e?.message || e || "").toLowerCase();
      const isRetryableModelError =
        lower.includes("not found") ||
        lower.includes("404") ||
        lower.includes("is not supported") ||
        lower.includes("503") ||
        lower.includes("502") ||
        lower.includes("500") ||
        lower.includes("service unavailable") ||
        lower.includes("unavailable") ||
        lower.includes("overloaded") ||
        lower.includes("high demand");
      if (isRetryableModelError) {
        continue;
      }
      break;
    }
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
      userMessage:
        "Permissão negada na API Gemini (403). Habilite a 'Generative Language API' (generativelanguage.googleapis.com) no Google Cloud ou gere uma nova chave sem restrições no Google AI Studio.",
      raw
    };
  }
  if (lower.includes("api key") || lower.includes("api_key") || lower.includes("401")) {
    return {
      kind: "invalid_key",
      userMessage: "API Key Gemini inválida ou sem permissão.",
      raw
    };
  }
  if (lower.includes("quota") || lower.includes("429")) {
    return {
      kind: "quota",
      userMessage: "Cota ou limite da API Gemini excedido. Verifique o Google AI Studio.",
      raw
    };
  }
  if (lower.includes("not found") || lower.includes("404")) {
    return {
      kind: "model",
      userMessage: "Modelo Gemini não disponível para esta chave.",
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
      userMessage: "API Gemini temporariamente indisponível (503). Tente novamente em instantes.",
      raw
    };
  }
  if (lower.includes("timeout") || lower.includes("network")) {
    return {
      kind: "network",
      userMessage: "Não foi possível conectar à API Gemini. Tente novamente.",
      raw
    };
  }
  return {
    kind: "unknown",
    userMessage: `Falha ao validar API Key: ${raw.slice(0, 200)}`,
    raw
  };
}
