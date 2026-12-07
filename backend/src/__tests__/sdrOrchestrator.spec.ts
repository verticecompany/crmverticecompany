import { splitSdrResponseIntoBubbles } from "../services/PromptServices/SdrAgentOrchestratorService";
import { classifyGeminiError } from "../providers/gemini/utils/probeGeminiApiKey";

describe("SDR Orchestrator & Gemini Validation", () => {
  it("divide resposta em bolhas respeitando \\n\\n, - e —", () => {
    const raw =
      "Olá! Tudo bem?\n—\nVocê busca solução para clínica ou CPF?\n\nPerfeito, vou enviar nosso material.";
    const bubbles = splitSdrResponseIntoBubbles(raw);
    expect(bubbles).toHaveLength(2);
    expect(bubbles[0]).toContain("Olá! Tudo bem?");
    expect(bubbles[0]).toContain("—");
    expect(bubbles[1]).toBe("Perfeito, vou enviar nosso material.");
  });

  it("classifica erros 400, 403, 404 e 429 da API Gemini com mensagens acionáveis", () => {
    expect(classifyGeminiError("API key not valid", 400).code).toBe("API_KEY_INVALID");
    expect(classifyGeminiError("Permission denied", 403).code).toBe("PERMISSION_DENIED");
    expect(classifyGeminiError("Model not found", 404).code).toBe("NOT_FOUND");
    expect(classifyGeminiError("Quota exceeded", 429).code).toBe("RESOURCE_EXHAUSTED");
  });
});
