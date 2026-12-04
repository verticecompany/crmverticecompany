import { assertBrainPlatformKey } from "../../../services/AiBrainServices/brainPlatformCredentials";
import { tryLoadGeminiApiKeyForCompany } from "../services/GeminiIntegrationService";
import { isGeminiModelId, normalizeGeminiModelId } from "./isGeminiModel";

export function geminiBrainProviderFromModel(model?: string | null): "gemini" | null {
  return isGeminiModelId(model) ? "gemini" : null;
}

/**
 * Gemini no Brain: chave da plataforma (preferida) ou integração Gemini da empresa (inclusive chave gratuita AI Studio).
 */
export async function assertGeminiBrainModelAvailable(
  companyId: number,
  model?: string | null
): Promise<{ provider: "gemini"; modelId: string; apiKey: string }> {
  const modelId = normalizeGeminiModelId(model);
  if (!isGeminiModelId(modelId)) {
    throw new Error("Modelo não é Gemini.");
  }
  try {
    const apiKey = assertBrainPlatformKey("gemini");
    return { provider: "gemini", modelId, apiKey };
  } catch {
    const companyKey = await tryLoadGeminiApiKeyForCompany(companyId);
    if (companyKey) {
      return { provider: "gemini", modelId, apiKey: companyKey };
    }
    throw new Error(
      "Chave Google Gemini não disponível. Cadastre sua chave gratuita do Google AI Studio em Conexões → Gemini ou configure BRAIN_PLATFORM_GEMINI_API_KEY no servidor."
    );
  }
}

export function resolveGeminiBrainApiKey(): string {
  return assertBrainPlatformKey("gemini");
}
