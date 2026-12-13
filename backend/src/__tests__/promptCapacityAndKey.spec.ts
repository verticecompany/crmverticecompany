import {
  inferProviderFromInput,
  resolveModelForCapacity
} from "../services/PromptServices/PromptCapacityAndKeyService";

describe("PromptCapacityAndKeyService", () => {
  it("reconhece chaves Google AQ. e AIzaSy como provedor gemini sem trava", () => {
    expect(inferProviderFromInput("", "", "AQ.Ab8RN6xyz")).toBe("gemini");
    expect(inferProviderFromInput("", "", "AIzaSyD12345")).toBe("gemini");
    expect(inferProviderFromInput("", "", "sk-ant-api03")).toBe("anthropic");
    expect(inferProviderFromInput("", "", "gsk_abc123")).toBe("groq");
  });

  it("resolve modelos automáticos por nível de raciocínio e custo", () => {
    expect(resolveModelForCapacity("gemini", "economico")).toBe("gemini-flash-latest");
    expect(resolveModelForCapacity("gemini", "equilibrado")).toBe("gemini-2.5-flash");
    expect(resolveModelForCapacity("gemini", "avancado")).toBe("gemini-2.5-pro");

    expect(resolveModelForCapacity("openai", "economico")).toBe("gpt-4o-mini");
    expect(resolveModelForCapacity("openai", "equilibrado")).toBe("gpt-4o");
  });

  it("filtra compatibilidade usando a lista real de modelos da chave", () => {
    const resolved = resolveModelForCapacity("gemini", "avancado", [
      "gemini-flash-latest",
      "gemini-2.0-flash"
    ]);
    expect(resolved).toBe("gemini-flash-latest");
  });
});
