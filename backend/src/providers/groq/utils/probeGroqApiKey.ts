import { groqChatCompletions } from "../runtime/GroqRuntime";
import { GROQ_DEFAULT_MODEL } from "./groqModelCatalog";

export type GroqProbeResult =
  | null
  | {
      kind: "invalid_key" | "quota" | "model" | "network" | "unknown";
      userMessage: string;
      raw: string;
    };

export async function probeGroqApiKey(
  apiKey: string,
  model = GROQ_DEFAULT_MODEL
): Promise<GroqProbeResult> {
  const candidates = Array.from(
    new Set([model, GROQ_DEFAULT_MODEL, "llama-3.1-8b-instant", "openai/gpt-oss-20b"].filter(Boolean))
  );
  let lastError: any = null;

  for (const candidate of candidates) {
    try {
      await groqChatCompletions({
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
      if (lower.includes("not found") || lower.includes("does not exist") || lower.includes("404")) {
        continue;
      }
      break;
    }
  }

  const raw = String(lastError?.message || lastError || "");
  const lower = raw.toLowerCase();
  if (
    lower.includes("api key") ||
    lower.includes("incorrect api key") ||
    lower.includes("invalid") ||
    lower.includes("unauthorized") ||
    lower.includes("401") ||
    lower.includes("403")
  ) {
    return {
      kind: "invalid_key",
      userMessage:
        "API Key Groq inválida ou sem permissão. Gere gratuitamente em https://console.groq.com/keys",
      raw
    };
  }
  if (lower.includes("quota") || lower.includes("429") || lower.includes("rate")) {
    return {
      kind: "quota",
      userMessage: "Limite por minuto/dia (TPM/RPD) da Groq atingido. Aguarde instantes ou teste outro modelo.",
      raw
    };
  }
  if (lower.includes("not found") || lower.includes("404") || lower.includes("model")) {
    return {
      kind: "model",
      userMessage: "Modelo Groq não disponível para esta chave.",
      raw
    };
  }
  if (lower.includes("timeout") || lower.includes("network") || lower.includes("econn")) {
    return {
      kind: "network",
      userMessage: "Não foi possível conectar à API Groq. Tente novamente.",
      raw
    };
  }
  return {
    kind: "unknown",
    userMessage: `Falha ao validar API Key Groq: ${raw.slice(0, 200)}`,
    raw
  };
}
