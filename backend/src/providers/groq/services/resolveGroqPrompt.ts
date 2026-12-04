import GroqIntegration from "../../../models/GroqIntegration";
import ShowPromptService from "../../../services/PromptServices/ShowPromptService";
import AppError from "../../../errors/AppError";
import { decryptGroqApiKeySecret } from "../utils/groqApiKeyCrypto";
import { isGroqModelId, resolveGroqModelId } from "../utils/isGroqModel";

export type ResolvedGroqPrompt = {
  prompt: Record<string, any>;
  llmProvider: "groq";
};

function promptToRuntimePlain(prompt: Record<string, any>): Record<string, any> {
  const row =
    prompt && typeof (prompt as any).get === "function"
      ? ((prompt as any).get({ plain: true }) as Record<string, any>)
      : ({ ...(prompt as any) } as Record<string, any>);
  const id = Number(row.id);
  if (!Number.isFinite(id)) {
    throw new AppError("Agente inválido: id do prompt ausente.", 422);
  }
  return { ...row, id };
}

async function loadGroqApiKey(companyId: number): Promise<string> {
  const row = await GroqIntegration.findOne({ where: { companyId } });
  if (!row?.enabled) {
    throw new AppError("Integração Groq não está ativa.", 422);
  }
  const key = decryptGroqApiKeySecret(row.apiKeyEncrypted || "") || "";
  if (!key.trim()) {
    throw new AppError("API Key Groq não configurada.", 422);
  }
  return key.trim();
}

/**
 * Resolve prompt quando o modelo é GroqCloud.
 * Retorna null se o modelo não for Groq.
 */
export async function tryResolveGroqPrompt(
  companyId: number,
  promptId: number
): Promise<ResolvedGroqPrompt | null> {
  const prompt = await ShowPromptService({ promptId, companyId });
  const rawModel = String((prompt as any).model || "").trim();
  if (!isGroqModelId(rawModel)) {
    return null;
  }
  const integration = await GroqIntegration.findOne({ where: { companyId } });
  const apiKey = await loadGroqApiKey(companyId);
  const model = resolveGroqModelId(rawModel);
  const plain = promptToRuntimePlain(prompt as any);
  return {
    prompt: {
      ...plain,
      apiKey,
      model: model || integration?.defaultModel || "llama-3.3-70b-versatile",
      temperature: plain.temperature ?? integration?.temperature ?? 0.7,
      topP: plain.topP ?? integration?.topP ?? 1,
      maxTokens: plain.maxTokens ?? integration?.maxOutputTokens ?? 4096,
      __llmProvider: "groq"
    },
    llmProvider: "groq"
  };
}
