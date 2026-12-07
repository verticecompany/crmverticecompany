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

  it("faz fallback para gemini-flash-latest quando o modelo inicial retorna 503", async () => {
    mockedGenerate
      .mockRejectedValueOnce(
        new Error(
          "[GoogleGenerativeAI Error]: Error fetching from https://generativelanguage.googleapis.com/v1beta/models/gemini-3.8-flash:generateContent: [503 Service Unavailable]"
        )
      )
      .mockResolvedValueOnce({ text: "ok" } as any);

    const result = await probeGeminiApiKey("AQ.Ab8RN6-fake-key", "gemini-3.8-flash");
    expect(result).toBeNull();
    expect(mockedGenerate).toHaveBeenCalledTimes(2);
    expect(mockedGenerate).toHaveBeenNthCalledWith(
      2,
      expect.objectContaining({
        apiKey: "AQ.Ab8RN6-fake-key",
        model: "gemini-flash-latest"
      })
    );
  });

  it("retorna a mensagem exata do Google quando a API retorna 403 PERMISSION_DENIED", async () => {
    mockedGenerate.mockRejectedValueOnce(
      new Error("Permission denied on the service.")
    );

    const result = await probeGeminiApiKey("AQ.Ab8RN6-fake-key", "gemini-flash-latest");
    expect(result).not.toBeNull();
    expect(result?.kind).toBe("invalid_key");
    expect(result?.userMessage).toContain("Permission denied on the service.");
    expect(mockedGenerate).toHaveBeenCalledTimes(1);
  });

  it("retorna kind network com a mensagem do Google quando todos os modelos retornam 503", async () => {
    mockedGenerate.mockRejectedValue(
      new Error("[503 Service Unavailable] This model is currently experiencing high demand.")
    );

    const result = await probeGeminiApiKey("AIza-fake-key", "gemini-flash-latest");
    expect(result).not.toBeNull();
    expect(result?.kind).toBe("network");
    expect(result?.userMessage).toContain("503");
  });
});
