import GroqIntegration from "../../../models/GroqIntegration";
import AppError from "../../../errors/AppError";
import logger from "../../../utils/logger";
import {
  encryptGroqApiKeySecret,
  decryptGroqApiKeySecret
} from "../utils/groqApiKeyCrypto";
import {
  GROQ_ALLOWED_MODEL_IDS,
  GROQ_DEFAULT_MODEL,
  GroqAllowedModelId,
  isGroqModelId
} from "../utils/isGroqModel";
import { probeGroqApiKey } from "../utils/probeGroqApiKey";
import { groqChatCompletions } from "../runtime/GroqRuntime";

function maskKeyHint(plain: string): { hasKey: boolean; last4: string } {
  const t = String(plain || "").trim();
  if (!t) return { hasKey: false, last4: "" };
  return { hasKey: true, last4: t.length <= 4 ? "****" : t.slice(-4) };
}

async function findOrCreateRow(companyId: number): Promise<GroqIntegration> {
  const existing = await GroqIntegration.findOne({ where: { companyId } });
  if (existing) return existing;
  return GroqIntegration.create({
    companyId,
    apiKeyEncrypted: "",
    enabled: false,
    defaultModel: GROQ_DEFAULT_MODEL,
    scope: "Pessoal",
    temperature: 0.7,
    topP: 1,
    maxOutputTokens: 4096,
    capabilitiesJson: null
  });
}

export async function getGroqIntegrationPublic(companyId: number) {
  const row = await GroqIntegration.findOne({ where: { companyId } });
  if (!row) {
    return {
      enabled: false,
      defaultModel: GROQ_DEFAULT_MODEL,
      scope: "Pessoal",
      temperature: 0.7,
      topP: 1,
      maxOutputTokens: 4096,
      apiKey: { hasKey: false, last4: "" },
      allowedModels: [...GROQ_ALLOWED_MODEL_IDS],
      health: { status: "unknown", latencyMs: null }
    };
  }
  let plain = "";
  try {
    plain = decryptGroqApiKeySecret(row.apiKeyEncrypted || "") || "";
  } catch {
    plain = "";
  }
  const hint = maskKeyHint(plain);
  return {
    enabled: row.enabled,
    defaultModel: row.defaultModel,
    scope: row.scope,
    temperature: row.temperature,
    topP: row.topP,
    maxOutputTokens: row.maxOutputTokens,
    apiKey: hint,
    allowedModels: [...GROQ_ALLOWED_MODEL_IDS],
    health: {
      status: row.enabled && hint.hasKey ? "ready" : "inactive",
      latencyMs: null
    }
  };
}

export async function saveGroqIntegration(params: {
  companyId: number;
  enabled: boolean;
  apiKey?: string;
  defaultModel: string;
  scope: string;
  temperature?: number;
  topP?: number;
  maxOutputTokens?: number;
}): Promise<
  Awaited<ReturnType<typeof getGroqIntegrationPublic>> & { saveWarning?: string }
> {
  const modelOk =
    GROQ_ALLOWED_MODEL_IDS.includes(params.defaultModel as GroqAllowedModelId) ||
    isGroqModelId(params.defaultModel);
  if (!modelOk) {
    throw new AppError("Modelo Groq inválido.", 422);
  }

  const row = await findOrCreateRow(params.companyId);

  let plainExisting = "";
  try {
    plainExisting = decryptGroqApiKeySecret(row.apiKeyEncrypted || "") || "";
  } catch {
    plainExisting = "";
  }

  const incomingKey = params.apiKey != null ? String(params.apiKey).trim() : "";
  const willHaveKey = incomingKey.length > 0 || plainExisting.length > 0;

  if (params.enabled && !willHaveKey) {
    throw new AppError(
      "Informe a API Key da GroqCloud para ativar a integração.",
      422
    );
  }

  let nextPlain = plainExisting;
  let saveWarning: string | undefined;
  if (incomingKey.length > 0) {
    const probe = await probeGroqApiKey(incomingKey, params.defaultModel);
    if (probe) {
      logger.warn({
        msg: "[GROQ-INTEGRATION] validação de API key",
        companyId: params.companyId,
        kind: probe.kind,
        err: probe.raw.slice(0, 300)
      });
      if (probe.kind === "quota") {
        saveWarning = probe.userMessage;
      } else {
        throw new AppError(probe.userMessage, 422);
      }
    }
    nextPlain = incomingKey;
    row.apiKeyEncrypted = encryptGroqApiKeySecret(nextPlain);
  }

  row.enabled = params.enabled && nextPlain.length > 0;
  row.defaultModel = params.defaultModel;
  row.scope = params.scope;
  if (typeof params.temperature === "number") row.temperature = params.temperature;
  if (typeof params.topP === "number") row.topP = params.topP;
  if (typeof params.maxOutputTokens === "number") {
    row.maxOutputTokens = params.maxOutputTokens;
  }

  if (!params.enabled && incomingKey.length === 0 && params.apiKey === "") {
    row.apiKeyEncrypted = "";
    nextPlain = "";
    row.enabled = false;
  }

  await row.save();
  logger.info({
    msg: "[GROQ-INTEGRATION] salva",
    companyId: params.companyId,
    enabled: row.enabled
  });
  const pub = await getGroqIntegrationPublic(params.companyId);
  if (saveWarning) {
    return { ...pub, saveWarning };
  }
  return pub;
}

export async function testGroqIntegration(params: {
  companyId: number;
  prompt: string;
  model: string;
  maxTokens: number;
  temperature: number;
  apiKeyOverride?: string;
}) {
  const row = await GroqIntegration.findOne({ where: { companyId: params.companyId } });
  let key = "";
  if (params.apiKeyOverride != null && String(params.apiKeyOverride).trim()) {
    key = String(params.apiKeyOverride).trim();
  } else if (row?.apiKeyEncrypted) {
    key = decryptGroqApiKeySecret(row.apiKeyEncrypted) || "";
  }
  if (!key) {
    throw new AppError("API Key Groq não configurada.", 422);
  }

  const started = Date.now();
  try {
    const result = await groqChatCompletions({
      apiKey: key,
      model: params.model,
      messages: [{ role: "user", content: params.prompt || "Olá" }],
      maxOutputTokens: Math.min(Math.max(params.maxTokens, 1), 8192),
      temperature: params.temperature,
      topP: row?.topP
    });
    return {
      ok: true,
      httpStatus: 200,
      latencyMs: result.latencyMs || Date.now() - started,
      model: result.model,
      response: result.text,
      tokens: result.usage || null
    };
  } catch (e: any) {
    return {
      ok: false,
      httpStatus: 502,
      latencyMs: Date.now() - started,
      model: params.model,
      response: "",
      error: String(e?.message || e).slice(0, 500),
      tokens: null
    };
  }
}

export async function loadGroqApiKeyForCompany(companyId: number): Promise<string> {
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

/** Chave da empresa se integração ativa; senão vazia (para Brain fallback). */
export async function tryLoadGroqApiKeyForCompany(
  companyId: number
): Promise<string> {
  try {
    return await loadGroqApiKeyForCompany(companyId);
  } catch {
    return "";
  }
}
