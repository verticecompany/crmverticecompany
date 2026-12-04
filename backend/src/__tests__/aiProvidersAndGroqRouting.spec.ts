jest.mock("axios", () => ({ __esModule: true, default: { create: jest.fn() } }));
jest.mock("../models/GeminiIntegration", () => ({
  __esModule: true,
  default: { findOne: jest.fn() }
}));
jest.mock("../models/GroqIntegration", () => ({
  __esModule: true,
  default: { findOne: jest.fn() }
}));
jest.mock("../models/GrokIntegration", () => ({
  __esModule: true,
  default: { findOne: jest.fn() }
}));
jest.mock("../providers/gemini/utils/geminiApiKeyCrypto", () => ({
  encryptGeminiApiKeySecret: jest.fn((v: string) => v),
  decryptGeminiApiKeySecret: jest.fn((v: string) => v)
}));
jest.mock("../providers/groq/utils/groqApiKeyCrypto", () => ({
  encryptGroqApiKeySecret: jest.fn((v: string) => v),
  decryptGroqApiKeySecret: jest.fn((v: string) => v)
}));
jest.mock("../providers/grok/utils/grokApiKeyCrypto", () => ({
  encryptGrokApiKeySecret: jest.fn((v: string) => v),
  decryptGrokApiKeySecret: jest.fn((v: string) => v)
}));

import GeminiIntegration from "../models/GeminiIntegration";
import GroqIntegration from "../models/GroqIntegration";
import { isGroqModelId, normalizeGroqModelId, resolveGroqModelId } from "../providers/groq/utils/isGroqModel";
import { isGrokModelId } from "../providers/grok/utils/isGrokModel";
import { isGeminiModelId } from "../providers/gemini/utils/isGeminiModel";
import { isClaudeModelId } from "../providers/anthropic/utils/isClaudeModel";
import { anthropicModelRequiresExclusiveSampling } from "../providers/anthropic/utils/anthropicSamplingParams";
import { assertGeminiBrainModelAvailable } from "../providers/gemini/utils/geminiBrainRouting";
import { assertGroqBrainModelAvailable } from "../providers/groq/utils/groqBrainRouting";
import { brainProviderFromModel } from "../services/AiBrainServices/brainModelRouting";
import { resolveBrainModelTier } from "../services/AiBrainServices/brainCreditsCatalog";

describe("AI Providers & GroqCloud routing", () => {
  const OLD_ENV = process.env;

  beforeEach(() => {
    process.env = { ...OLD_ENV };
    delete process.env.BRAIN_PLATFORM_GEMINI_API_KEY;
    delete process.env.GEMINI_BRAIN_API_KEY;
    delete process.env.BRAIN_PLATFORM_GROQ_API_KEY;
    delete process.env.GROQ_BRAIN_API_KEY;
    delete process.env.GROQ_API_KEY;
  });

  afterAll(() => {
    process.env = OLD_ENV;
  });

  it("detects GroqCloud models including openai/gpt-oss variants without colliding with OpenAI", () => {
    expect(isGroqModelId("llama-3.3-70b-versatile")).toBe(true);
    expect(isGroqModelId("llama-3.1-8b-instant")).toBe(true);
    expect(isGroqModelId("openai/gpt-oss-120b")).toBe(true);
    expect(isGroqModelId("openai/gpt-oss-20b")).toBe(true);
    expect(isGroqModelId("qwen/qwen3.8-27b")).toBe(true);
    expect(isGroqModelId("groq:llama-3.3-70b-versatile")).toBe(true);
    expect(isGroqModelId("gpt-6.2-sol")).toBe(false);
    expect(isGroqModelId("gpt-4o-mini")).toBe(false);

    expect(normalizeGroqModelId("groq:openai/gpt-oss-120b")).toBe("openai/gpt-oss-120b");
    expect(resolveGroqModelId("groq:qwen/qwen3.8-27b")).toBe("qwen/qwen3.8-27b");
  });

  it("routes updated 2026 models to the correct Brain provider", () => {
    expect(brainProviderFromModel("gpt-6.2-astra")).toBe("openai");
    expect(brainProviderFromModel("gpt-6.2-sol")).toBe("openai");
    expect(brainProviderFromModel("claude-sonnet-5-5")).toBe("anthropic");
    expect(brainProviderFromModel("claude-haiku-5-5")).toBe("anthropic");
    expect(brainProviderFromModel("claude-fable-5-2")).toBe("anthropic");
    expect(brainProviderFromModel("gemini-3.8-flash")).toBe("gemini");
    expect(brainProviderFromModel("gemini-4-hydrogen")).toBe("gemini");
    expect(brainProviderFromModel("grok-4.7")).toBe("grok");
    expect(brainProviderFromModel("grok-4.20-reasoning")).toBe("grok");
    expect(brainProviderFromModel("llama-3.3-70b-versatile")).toBe("groq");
    expect(brainProviderFromModel("openai/gpt-oss-120b")).toBe("groq");
  });

  it("recognizes updated Gemini, Claude and Grok IDs properly", () => {
    expect(isGeminiModelId("gemini-3.8-flash")).toBe(true);
    expect(isGeminiModelId("gemini-4-hydrogen")).toBe(true);
    expect(isClaudeModelId("claude-sonnet-5-5")).toBe(true);
    expect(isClaudeModelId("claude-fable-5-2")).toBe(true);
    expect(isGrokModelId("grok-4.7")).toBe(true);
    expect(isGrokModelId("grok-4.20-non-reasoning")).toBe(true);
  });

  it("enforces exclusive sampling params for Claude 5.x and Fable 5.2", () => {
    expect(anthropicModelRequiresExclusiveSampling("claude-sonnet-5-5")).toBe(true);
    expect(anthropicModelRequiresExclusiveSampling("claude-haiku-5-5")).toBe(true);
    expect(anthropicModelRequiresExclusiveSampling("claude-opus-5-5")).toBe(true);
    expect(anthropicModelRequiresExclusiveSampling("claude-fable-5-2")).toBe(true);
  });

  it("assigns economical Brain credit tiers to free/light models", () => {
    expect(resolveBrainModelTier("gemini-3.8-flash")).toBe("flash");
    expect(resolveBrainModelTier("gemini-4-hydrogen")).toBe("flash");
    expect(resolveBrainModelTier("llama-3.3-70b-versatile")).toBe("flash");
    expect(resolveBrainModelTier("openai/gpt-oss-120b")).toBe("flash");
    expect(resolveBrainModelTier("gpt-6.1-terra")).toBe("haiku");
    expect(resolveBrainModelTier("claude-haiku-5-5")).toBe("haiku");
    expect(resolveBrainModelTier("gpt-6.2-astra")).toBe("gpt5_5");
  });

  it("allows Brain.AI to reuse the company free Gemini key from Conexoes", async () => {
    (GeminiIntegration.findOne as jest.Mock).mockResolvedValue({
      enabled: true,
      apiKeyEncrypted: "AIzaFreeCompanyKey"
    });
    const out = await assertGeminiBrainModelAvailable(1, "gemini-3.8-flash");
    expect(out).toEqual({
      provider: "gemini",
      modelId: "gemini-3.8-flash",
      apiKey: "AIzaFreeCompanyKey"
    });
  });

  it("allows Brain.AI to reuse the company free Groq key from Conexoes", async () => {
    (GroqIntegration.findOne as jest.Mock).mockResolvedValue({
      enabled: true,
      apiKeyEncrypted: "gsk_free_company_key"
    });
    const out = await assertGroqBrainModelAvailable(1, "llama-3.3-70b-versatile");
    expect(out).toEqual({
      provider: "groq",
      modelId: "llama-3.3-70b-versatile",
      apiKey: "gsk_free_company_key"
    });
  });
});
