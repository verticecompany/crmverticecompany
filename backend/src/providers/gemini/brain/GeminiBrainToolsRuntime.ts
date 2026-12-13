import { Content, Part } from "@google/generative-ai";
import { withGeminiTimeout } from "../runtime/GeminiClient";
import { resolveGeminiRuntimeModelId } from "../utils/geminiModelCapabilities";
import {
  extractFunctionCallsFromGeminiParts,
  extractTextFromGeminiParts,
  GeminiFunctionCall
} from "./geminiBrainToolAdapter";
import logger from "../../../utils/logger";

export type GeminiBrainContent = Content;

export type GeminiBrainTurnResult = {
  text: string;
  functionCalls: GeminiFunctionCall[];
  modelParts: Part[];
  model: string;
};

function collectPartsFromPayload(payload: unknown): Part[] {
  const candidates = (payload as any)?.candidates || (payload as any)?.response?.candidates || [];
  const parts: Part[] = [];
  for (const c of candidates) {
    if (Array.isArray(c?.content?.parts)) {
      parts.push(...c.content.parts);
    }
  }
  return parts;
}

export async function geminiBrainMessagesTurn(params: {
  apiKey: string;
  model: string;
  maxOutputTokens: number;
  temperature: number;
  topP?: number;
  topK?: number;
  system?: string;
  tools: { functionDeclarations: import("@google/generative-ai").FunctionDeclaration[] };
  contents: GeminiBrainContent[];
}): Promise<GeminiBrainTurnResult> {
  const modelId = resolveGeminiRuntimeModelId(params.model) || "gemini-flash-latest";
  const apiKey = String(params.apiKey || "").trim();
  const url = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(
    modelId
  )}:generateContent`;

  const generationConfig: Record<string, unknown> = {
    maxOutputTokens: params.maxOutputTokens,
    temperature: params.temperature
  };
  if (params.topP !== undefined) generationConfig.topP = params.topP;
  if (params.topK !== undefined) generationConfig.topK = params.topK;

  const body: Record<string, unknown> = {
    contents: params.contents,
    generationConfig
  };
  if (params.system) {
    body.systemInstruction = { parts: [{ text: params.system }] };
  }
  if (params.tools?.functionDeclarations?.length) {
    body.tools = [{ functionDeclarations: params.tools.functionDeclarations }];
  }

  const responsePayload = await withGeminiTimeout(
    (async () => {
      const res = await fetch(url, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "X-goog-api-key": apiKey
        },
        body: JSON.stringify(body)
      });

      if (!res.ok) {
        const rawText = await res.text().catch(() => "");
        let parsedErr: any = null;
        try {
          parsedErr = rawText ? JSON.parse(rawText) : null;
        } catch {
          parsedErr = null;
        }
        const googleMessage =
          parsedErr?.error?.message || rawText || `HTTP ${res.status} ${res.statusText}`;
        logger.warn({
          msg: "[GEMINI-BRAIN-TOOLS] HTTP error from Google API",
          status: res.status,
          model: modelId,
          googleError: googleMessage
        });
        const err = new Error(`HTTP ${res.status}: ${googleMessage}`) as Error & { status?: number };
        err.status = res.status;
        throw err;
      }

      return res.json();
    })()
  );

  const parts = collectPartsFromPayload(responsePayload);

  return {
    text: extractTextFromGeminiParts(parts),
    functionCalls: extractFunctionCallsFromGeminiParts(parts),
    modelParts: parts,
    model: modelId
  };
}

export function appendGeminiModelTurn(contents: GeminiBrainContent[], parts: Part[]): void {
  contents.push({ role: "model", parts });
}

export function appendGeminiFunctionResponses(
  contents: GeminiBrainContent[],
  responses: { name: string; resultJson: string }[]
): void {
  const parts: Part[] = responses.map((r) => {
    let responsePayload: Record<string, unknown> = { content: r.resultJson };
    try {
      const parsed = JSON.parse(r.resultJson);
      if (parsed && typeof parsed === "object") {
        responsePayload = parsed as Record<string, unknown>;
      }
    } catch {
      /* string bruta */
    }
    return {
      functionResponse: {
        name: r.name,
        response: responsePayload
      }
    };
  });
  contents.push({ role: "user", parts });
}

export function logGeminiBrainToolError(err: unknown): void {
  logger.warn({
    msg: "[GEMINI-BRAIN-TOOLS] turn failed",
    err: String((err as Error)?.message || err).slice(0, 400)
  });
}
