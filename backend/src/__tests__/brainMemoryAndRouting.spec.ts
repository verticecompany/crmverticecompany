import {
  clearBrainMemoryCache,
  loadBrainEmbeddedMemory
} from "../services/AiBrainServices/BrainMemoryLoader";
import { assertGeminiBrainModelAvailable } from "../providers/gemini/utils/geminiBrainRouting";
import * as GeminiIntegrationService from "../providers/gemini/services/GeminiIntegrationService";
import * as BrainPlatformCredentials from "../services/AiBrainServices/brainPlatformCredentials";

describe("BrainMemoryLoader & Gemini Brain Key Hierarchy", () => {
  afterEach(() => {
    jest.restoreAllMocks();
    clearBrainMemoryCache();
  });

  it("carrega e concatena os arquivos de brain-memory/ com cache em memória", () => {
    clearBrainMemoryCache();
    const first = loadBrainEmbeddedMemory();
    expect(first).toContain("01-manual-sistema.md");
    expect(first).toContain("02-boas-praticas-operacao.md");
    expect(first).toContain("03-regras-mcp-ferramentas.md");

    const cached = loadBrainEmbeddedMemory();
    expect(cached).toBe(first);
  });

  it("prioriza a chave própria do tenant antes da chave global da plataforma", async () => {
    jest
      .spyOn(GeminiIntegrationService, "tryLoadGeminiApiKeyForCompany")
      .mockResolvedValue("AQ.Ab8RN6-TENANT-KEY");
    jest
      .spyOn(BrainPlatformCredentials, "assertBrainPlatformKey")
      .mockReturnValue("AIza-PLATFORM-KEY");

    const res = await assertGeminiBrainModelAvailable(42, "gemini-flash-latest");
    expect(res.apiKey).toBe("AQ.Ab8RN6-TENANT-KEY");
    expect(res.source).toBe("tenant");
  });

  it("usa chave global do SaaS como fallback quando tenant não tem chave própria", async () => {
    jest
      .spyOn(GeminiIntegrationService, "tryLoadGeminiApiKeyForCompany")
      .mockResolvedValue("");
    jest
      .spyOn(BrainPlatformCredentials, "assertBrainPlatformKey")
      .mockReturnValue("AIza-PLATFORM-KEY");

    const res = await assertGeminiBrainModelAvailable(42, "gemini-2.5-flash");
    expect(res.apiKey).toBe("AIza-PLATFORM-KEY");
    expect(res.source).toBe("platform");
  });
});
