import { probeGeminiApiKey } from "../providers/gemini/utils/probeGeminiApiKey";
import { geminiGenerateContent } from "../providers/gemini/runtime/GeminiRuntime";

jest.mock("../providers/gemini/runtime/GeminiRuntime", () => ({
  geminiGenerateContent: jest.fn()
}));

const mockedGenerate = geminiGenerateContent as jest.MockedFunction<
  typeof geminiGenerateContent
>;

describe("probeGeminiApiKey", () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  it("faz fallback para gemini-2.5-flash quando gemini-3.8-flash retorna 503", async () => {
    mockedGenerate
      .mockRejectedValueOnce(
        new Error(
          "[GoogleGenerativeAI Error]: Error fetching from https://generativelanguage.googleapis.com/v1beta/models/gemini-3.8-flash:generateContent: [503 Service Unavailable]"
        )
      )
      .mockResolvedValueOnce({ text: "ok" } as any);

    const result = await probeGeminiApiKey("AIza-fake-key", "gemini-3.8-flash");
    expect(result).toBeNull();
    expect(mockedGenerate).toHaveBeenCalledTimes(2);
    expect(mockedGenerate).toHaveBeenNthCalledWith(
      2,
      expect.objectContaining({ model: "gemini-2.5-flash" })
    );
  });

  it("retorna orientação clara quando a API retorna 403 PERMISSION_DENIED", async () => {
    mockedGenerate.mockRejectedValueOnce(
      new Error(
        '{"error":{"code":403,"message":"Permission denied on the service.","status":"PERMISSION_DENIED"}}'
      )
    );

    const result = await probeGeminiApiKey("AIza-fake-key", "gemini-3.8-flash");
    expect(result).not.toBeNull();
    expect(result?.kind).toBe("invalid_key");
    expect(result?.userMessage).toContain("generativelanguage.googleapis.com");
    expect(mockedGenerate).toHaveBeenCalledTimes(1);
  });

  it("retorna kind network quando todos os modelos retornam 503", async () => {
    mockedGenerate.mockRejectedValue(
      new Error("[503 Service Unavailable] This model is currently experiencing high demand.")
    );

    const result = await probeGeminiApiKey("AIza-fake-key", "gemini-3.8-flash");
    expect(result).not.toBeNull();
    expect(result?.kind).toBe("network");
    expect(result?.userMessage).toContain("503");
  });
});
