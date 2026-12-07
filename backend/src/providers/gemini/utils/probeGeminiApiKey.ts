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
        model || "gemini-flash-latest",
        "gemini-flash-latest",
        "gemini-2.5-flash",
        "gemini-2.5-pro",
        "gemini-2.5-flash-lite",
        "gemini-2.0-flash",
        GEMINI_DEFAULT_MODEL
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
