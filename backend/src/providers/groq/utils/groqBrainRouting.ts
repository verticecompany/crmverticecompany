import { isGroqModelId, resolveGroqModelId } from "../utils/isGroqModel";
import { assertBrainPlatformKey } from "../../../services/AiBrainServices/brainPlatformCredentials";
import { tryLoadGroqApiKeyForCompany } from "../services/GroqIntegrationService";

export function groqBrainProviderFromModel(model?: string | null): "groq" | null {
  return isGroqModelId(model) ? "groq" : null;
}

/**
 * GroqCloud no Brain: chave da plataforma (preferida) ou integração Groq da empresa (gratuita).
 */
export async function assertGroqBrainModelAvailable(
  companyId: number,
  model?: string | null
): Promise<{ provider: "groq"; modelId: string; apiKey: string }> {
  const modelId = resolveGroqModelId(model);
  try {
    const apiKey = assertBrainPlatformKey("groq");
    return { provider: "groq", modelId, apiKey };
  } catch {
    const companyKey = await tryLoadGroqApiKeyForCompany(companyId);
    if (companyKey) {
      return { provider: "groq", modelId, apiKey: companyKey };
    }
    throw new Error(
      "Chave GroqCloud não disponível. Cadastre sua chave gratuita em Conexões → Groq ou configure BRAIN_PLATFORM_GROQ_API_KEY no servidor."
    );
  }
}
