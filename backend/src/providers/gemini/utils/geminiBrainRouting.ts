import { assertBrainPlatformKey } from "../../../services/AiBrainServices/brainPlatformCredentials";
import { tryLoadGeminiApiKeyForCompany } from "../services/GeminiIntegrationService";
import { isGeminiModelId, normalizeGeminiModelId } from "./isGeminiModel";

export function geminiBrainProviderFromModel(model?: string | null): "gemini" | null {
  return isGeminiModelId(model) ? "gemini" : null;
}

/**
 * Gemini no Brain — Hierarquia de chaves (SaaS vs. Cliente):
 * 1) Chave própria cadastrada pelo cliente/tenant (companyId) em Conexões / Brain (se ativa);
 * 2) Fallback para a chave global do SaaS configurada pelo SuperAdmin.
 */
export async function assertGeminiBrainModelAvailable(
  companyId: number,
  model?: string | null
): Promise<{ provider: "gemini"; modelId: string; apiKey: string; source: "tenant" | "platform" }> {
  const modelId = normalizeGeminiModelId(model);
  if (!isGeminiModelId(modelId)) {
    throw new Error("Modelo não é Gemini.");
  }
  const companyKey = await tryLoadGeminiApiKeyForCompany(companyId);
  if (companyKey) {
    return { provider: "gemini", modelId, apiKey: companyKey, source: "tenant" };
  }
  try {
    const platformKey = assertBrainPlatformKey("gemini");
    return { provider: "gemini", modelId, apiKey: platformKey, source: "platform" };
  } catch {
    throw new Error(
      "Chave Google Gemini não disponível. Cadastre sua própria chave API em Configurações do Brain.AI / Conexões ou configure BRAIN_PLATFORM_GEMINI_API_KEY no servidor."
    );
  }
}

export function resolveGeminiBrainApiKey(): string {
  return assertBrainPlatformKey("gemini");
}
