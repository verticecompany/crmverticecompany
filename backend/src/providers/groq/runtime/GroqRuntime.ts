import OpenAI from "openai";
import { GROQ_API_BASE_URL } from "../utils/groqModelCatalog";
import { resolveGroqModelId } from "../utils/isGroqModel";
import logger from "../../../utils/logger";

export type GroqChatMessage = { role: string; content: string };

export type GroqGenerateParams = {
  apiKey: string;
  model: string;
  messages: GroqChatMessage[];
  maxOutputTokens?: number;
  temperature?: number;
  topP?: number;
};

export type GroqGenerateResult = {
  text: string;
  model: string;
  latencyMs: number;
  usage?: {
    promptTokens?: number;
    completionTokens?: number;
    totalTokens?: number;
  };
};

export function createGroqClient(apiKey: string): OpenAI {
  return new OpenAI({
    apiKey: String(apiKey || "").trim(),
    baseURL: GROQ_API_BASE_URL,
    timeout: 90000
  });
}

export async function groqChatCompletions(
  params: GroqGenerateParams
): Promise<GroqGenerateResult> {
  const started = Date.now();
  const model = resolveGroqModelId(params.model);
  const client = createGroqClient(params.apiKey);

  const messages = (params.messages || [])
    .filter((m) => m && String(m.content || "").length >= 0)
    .map((m) => ({
      role: (m.role === "assistant" || m.role === "system" ? m.role : "user") as
        | "system"
        | "user"
        | "assistant",
      content: String(m.content || "")
    }));

  try {
    const response = await client.chat.completions.create({
      model,
      messages,
      temperature:
        typeof params.temperature === "number" ? params.temperature : 0.7,
      top_p: typeof params.topP === "number" ? params.topP : undefined,
      max_tokens: params.maxOutputTokens ?? 4096
    });

    const text = String(response.choices?.[0]?.message?.content || "").trim();
    return {
      text,
      model: response.model || model,
      latencyMs: Date.now() - started,
      usage: {
        promptTokens: response.usage?.prompt_tokens,
        completionTokens: response.usage?.completion_tokens,
        totalTokens: response.usage?.total_tokens
      }
    };
  } catch (e: any) {
    const status = e?.status || e?.response?.status;
    const msg =
      e?.error?.message ||
      e?.message ||
      (typeof e === "string" ? e : "Falha na API Groq");
    logger.warn({
      msg: "[GROQ-RUNTIME] chat.completions falhou",
      model,
      status,
      err: String(msg).slice(0, 300)
    });
    throw new Error(String(msg));
  }
}
