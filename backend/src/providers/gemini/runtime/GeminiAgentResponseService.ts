import { Part } from "@google/generative-ai";
import { geminiGenerateContent } from "./GeminiRuntime";
import { GeminiParsedImage } from "../utils/parseGeminiResponse";
import logger from "../../../utils/logger";

/**
 * Resiliência do agente Gemini (ticket: "agente fica sem responder" — 503 "high demand",
 * 429 de cota e respostas vazias faziam o cliente ficar mudo). Antes de desistir de um
 * modelo, tenta de novo algumas vezes com uma pausa curta; se mesmo assim falhar, tenta
 * um segundo modelo de reserva (configurável por variável de ambiente).
 */
const GEMINI_AGENT_RETRY_ATTEMPTS = Math.max(
  1,
  Number(process.env.GEMINI_AGENT_RETRY_ATTEMPTS || 3)
);
const GEMINI_AGENT_RETRY_DELAY_MS = Math.max(
  0,
  Number(process.env.GEMINI_AGENT_RETRY_DELAY_MS || 700)
);
/**
 * Segundo modelo Gemini tentado quando o modelo principal falha mesmo após as tentativas.
 * ATENÇÃO: "gemini-2.5-flash" (usado aqui até 21/12/2026) foi descontinuado pelo Google
 * ("no longer available to new users") e passou a falhar 100% das vezes, inutilizando
 * o fallback exatamente quando ele era necessário (ticket 235, 22:40 — reason=gemini_direct_failed).
 * "gemini-3.5-flash" é um modelo diferente do principal (gemini-3.5-flash-lite), pago,
 * um degrau acima em custo por token, mas ainda da família "Flash" (não "Pro") — dá
 * redundância real sem repetir o mesmo modelo nem saltar para um tier muito mais caro.
 */
const GEMINI_AGENT_FALLBACK_MODEL = String(
  process.env.GEMINI_AGENT_FALLBACK_MODEL || "gemini-3.5-flash"
).trim();

function sleep(ms: number): Promise<void> {
  return ms > 0 ? new Promise((resolve) => setTimeout(resolve, ms)) : Promise.resolve();
}

/** 503 (sobrecarga/"high demand"), 429 (cota/rate limit) e erros momentâneos de rede/timeout. */
function isRetryableGeminiError(err: unknown): boolean {
  const status = Number((err as any)?.status);
  if (status === 503 || status === 429 || status === 500 || status === 502 || status === 504) {
    return true;
  }
  const lower = String((err as Error)?.message || err || "").toLowerCase();
  return (
    lower.includes("503") ||
    lower.includes("429") ||
    lower.includes("high demand") ||
    lower.includes("overloaded") ||
    lower.includes("unavailable") ||
    lower.includes("quota") ||
    lower.includes("rate limit") ||
    lower.includes("resource_exhausted") ||
    lower.includes("timeout") ||
    lower.includes("timed out") ||
    lower.includes("econnreset") ||
    lower.includes("etimedout")
  );
}

const ORCHESTRATOR_JSON_INSTRUCTION = `Responda APENAS com um objeto JSON válido (sem markdown, sem texto antes ou depois) no formato:
{
  "understanding": {
    "userIntent": "string",
    "currentObjective": "string",
    "currentStage": "string",
    "collectedData": [{"key":"string","value":"string"}],
    "missingData": ["string"]
  },
  "decision": {
    "type": "reply_only|ask_missing_info|execute_action|reply_and_execute_action|handoff|ignore_duplicate",
    "reason": "string",
    "nextQuestion": "string ou null",
    "actionSlug": "string ou null",
    "actionVariables": {}
  },
  "reply": "texto para o cliente em português do Brasil"
}

REGRAS CRÍTICAS:
- Somente o campo "reply" será enviado ao cliente no WhatsApp.
- Nunca envie understanding, decision, userIntent, currentStage ou qualquer JSON interno ao cliente.
- Não use markdown (sem \`\`\`json). Retorne apenas o objeto JSON puro.`;

export type GeminiAgentResponse = {
  model: string;
  content: string;
  images: GeminiParsedImage[];
  api: "gemini_generate";
};

export async function createGeminiAgentResponse(params: {
  apiKey: string;
  model: string;
  messages: Array<{ role: string; content: string }>;
  maxTokens: number;
  temperature?: number;
  topP?: number;
  topK?: number;
  structuredJson?: boolean;
  userParts?: Part[];
  googleSearch?: boolean;
}): Promise<GeminiAgentResponse> {
  const primaryModel = String(params.model || "").trim();
  const models = [primaryModel, GEMINI_AGENT_FALLBACK_MODEL]
    .map((m) => String(m || "").trim())
    .filter((m, idx, arr) => m.length > 0 && arr.indexOf(m) === idx);
  let lastErr: unknown;
  let googleSearch = params.googleSearch === true;
  for (const model of models) {
    const isLastModel = model === models[models.length - 1];
    for (let attempt = 1; attempt <= GEMINI_AGENT_RETRY_ATTEMPTS; attempt++) {
      try {
        const msgs = [...params.messages];
        if (params.structuredJson) {
          msgs.push({ role: "system", content: ORCHESTRATOR_JSON_INSTRUCTION });
        }
        const result = await geminiGenerateContent({
          apiKey: params.apiKey,
          model,
          messages: msgs,
          maxOutputTokens: params.maxTokens,
          temperature: params.temperature ?? 0.2,
          topP: params.topP,
          topK: params.topK,
          parts: params.userParts,
          googleSearch
        });
        const text = String(result.text || "").trim();
        const hasImages = !!(result.images && result.images.length);
        if (!text && !hasImages) {
          // Resposta vazia (empty_gemini_reply): trata como falha retomável, nunca
          // devolve "sucesso" sem conteúdo para o cliente.
          lastErr = new Error("Gemini retornou resposta vazia");
          logger.warn({
            msg: "[GEMINI-AGENT-RESPONSE] resposta vazia, tentando novamente",
            model,
            attempt
          });
          if (attempt < GEMINI_AGENT_RETRY_ATTEMPTS) {
            await sleep(GEMINI_AGENT_RETRY_DELAY_MS);
          }
          continue;
        }
        if (attempt > 1 || model !== primaryModel) {
          logger.info(
            `[GEMINI-AGENT-RESPONSE] sucesso após retry/fallback model=${model} attempt=${attempt}`
          );
        }
        return {
          model: result.model,
          content: result.text,
          images: result.images || [],
          api: "gemini_generate"
        };
      } catch (e) {
        lastErr = e;
        if (googleSearch) {
          // A pesquisa nunca pode derrubar a resposta: falhou, repete sem ela.
          logger.warn({
            msg: "[GEMINI-AGENT-RESPONSE] falha com pesquisa Google, repetindo sem pesquisa",
            model,
            err: String((e as Error)?.message || e)
          });
          googleSearch = false;
          attempt -= 1;
          continue;
        }
        const retryable = isRetryableGeminiError(e);
        logger.warn({
          msg: "[GEMINI-AGENT-RESPONSE] falha no modelo",
          model,
          attempt,
          retryable,
          err: String((e as Error)?.message || e)
        });
        if (!retryable) {
          // Erro não retomável (ex.: chave inválida, payload rejeitado): não adianta
          // insistir no mesmo modelo, mas ainda vale tentar o modelo de reserva.
          break;
        }
        if (attempt < GEMINI_AGENT_RETRY_ATTEMPTS) {
          await sleep(GEMINI_AGENT_RETRY_DELAY_MS);
        }
      }
    }
    if (!isLastModel) {
      logger.warn(
        `[GEMINI-AGENT-RESPONSE] esgotadas as tentativas em ${model}; tentando modelo de reserva ${
          models[models.indexOf(model) + 1]
        }`
      );
    }
  }
  throw lastErr instanceof Error ? lastErr : new Error("Gemini agent response failed");
}
