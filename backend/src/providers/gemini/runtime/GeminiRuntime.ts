import { Content, Part } from "@google/generative-ai";
import { withGeminiTimeout } from "./GeminiClient";
import {
  isGeminiImageGenerationModel,
  resolveGeminiRuntimeModelId
} from "../utils/geminiModelCapabilities";
import { parseGeminiResponsePayload, GeminiParsedImage } from "../utils/parseGeminiResponse";
import logger from "../../../utils/logger";

export type GeminiGenerateParams = {
  googleSearch?: boolean;
  apiKey: string;
  model: string;
  systemInstruction?: string;
  messages: Array<{ role: string; content: string }>;
  maxOutputTokens?: number;
  temperature?: number;
  topP?: number;
  topK?: number;
  parts?: Part[];
  /** Timeout específico para esta chamada (ex.: validação de chave, mais curto que o runtime normal). */
  timeoutMs?: number;
};

export type GeminiGenerateResult = {
  text: string;
  images: GeminiParsedImage[];
  model: string;
  latencyMs: number;
  usage?: {
    promptTokens?: number;
    completionTokens?: number;
    totalTokens?: number;
  };
};

function buildHistory(
  messages: Array<{ role: string; content: string }>
): { history: Content[]; lastUserText: string } {
  const history = messages
    .filter((m) => m.role !== "system")
    .map((m) => ({
      role: m.role === "assistant" ? ("model" as const) : ("user" as const),
      parts: [{ text: String(m.content || "") }] as Part[]
    }));

  const lastUserIdx = [...history].map((h) => h.role).lastIndexOf("user");
  const lastUser = lastUserIdx >= 0 ? history[lastUserIdx] : null;
  const prior = lastUserIdx >= 0 ? history.slice(0, lastUserIdx) : history.slice(0, -1);
  const userText = lastUser?.parts?.[0]?.text || "Olá";
  return { history: prior, lastUserText: userText };
}

function buildSystemInstruction(
  params: GeminiGenerateParams
): string | undefined {
  const systemParts = params.messages
    .filter((m) => m.role === "system")
    .map((m) => String(m.content || "").trim())
    .filter(Boolean);
  const merged = [params.systemInstruction || "", ...systemParts].filter(Boolean).join("\n\n");
  return merged || undefined;
}

async function geminiGenerateViaRest(
  params: GeminiGenerateParams,
  modelId: string,
  userParts: Part[],
  prior: Content[],
  imageModel: boolean
): Promise<any> {
  const apiKey = String(params.apiKey || "").trim();
  const targetModel = modelId || "gemini-flash-latest";
  const url = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(
    targetModel
  )}:generateContent`;

  const contents: Content[] = [
    ...prior,
    { role: "user", parts: userParts }
  ];

  const generationConfig: Record<string, unknown> = {
    maxOutputTokens: params.maxOutputTokens ?? 8192,
    temperature: params.temperature ?? 1
  };
  if (params.topP !== undefined) generationConfig.topP = params.topP;
  if (params.topK !== undefined) generationConfig.topK = params.topK;
  if (imageModel) {
    generationConfig.responseModalities = ["TEXT", "IMAGE"];
  }

  const body: Record<string, unknown> = {
    contents,
    generationConfig
  };

  if (params.googleSearch && !imageModel) {
    body.tools = [{ google_search: {} }];
  }

  const systemInstruction = buildSystemInstruction(params);
  if (systemInstruction) {
    body.systemInstruction = { parts: [{ text: systemInstruction }] };
  }

  const response = await fetch(url, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "X-goog-api-key": apiKey
    },
    body: JSON.stringify(body)
  });

  if (!response.ok) {
    const rawText = await response.text().catch(() => "");
    let parsedErr: any = null;
    try {
      parsedErr = rawText ? JSON.parse(rawText) : null;
    } catch {
      parsedErr = null;
    }
    const googleMessage =
      parsedErr?.error?.message || rawText || `HTTP ${response.status} ${response.statusText}`;
    logger.warn({
      msg: "[GEMINI-RUNTIME] HTTP error from Google API",
      status: response.status,
      model: targetModel,
      googleError: googleMessage
    });
    const err = new Error(googleMessage) as Error & { status?: number };
    err.status = response.status;
    throw err;
  }

  return response.json();
}

export async function geminiGenerateContent(
  params: GeminiGenerateParams
): Promise<GeminiGenerateResult> {
  const started = Date.now();
  const modelId = resolveGeminiRuntimeModelId(params.model) || "gemini-flash-latest";
  const imageModel = isGeminiImageGenerationModel(modelId);
  const { history: prior, lastUserText } = buildHistory(params.messages);

  const userParts: Part[] = params.parts?.length
    ? [...params.parts, { text: lastUserText }]
    : [{ text: lastUserText }];

  try {
    const data = await withGeminiTimeout(
      geminiGenerateViaRest(params, modelId, userParts, prior, imageModel),
      params.timeoutMs
    );
    const parsed = parseGeminiResponsePayload(data);

    return {
      text: parsed.text,
      images: parsed.images,
      model: modelId,
      latencyMs: Date.now() - started
    };
  } catch (e) {
    logger.warn({
      msg: "[GEMINI-RUNTIME] generate failed",
      model: modelId,
      err: String((e as Error)?.message || e).slice(0, 400)
    });
    throw e;
  }
}
