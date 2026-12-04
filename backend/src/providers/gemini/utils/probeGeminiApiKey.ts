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
        "gemini-3.5-flash-lite",
        "gemini-3.6-flash",
        "gemini-4-hydrogen",
        "gemini-3-flash-preview",
        "gemini-2.5-flash",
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
      if (lower.includes("not found") || lower.includes("404")) {
        continue;
      }
      break;
    }
  }

  const raw = String(lastError?.message || lastError || "");
  const lower = raw.toLowerCase();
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
