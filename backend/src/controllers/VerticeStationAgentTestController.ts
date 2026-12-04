import { Request, Response } from "express";
import AppError from "../errors/AppError";

/**
 * Testa um agente do banco da Estação Vértice chamando a Anthropic API
 * diretamente com a chave colada na hora pelo sócio (não fica salva em texto
 * puro em lugar nenhum fora do que ele mesmo decidir gravar no doc do agente).
 */
export async function testAgent(req: Request, res: Response): Promise<Response> {
  const { apiKey, model, systemPrompt, userMessage, maxTokens, temperature } = req.body || {};

  if (!apiKey || typeof apiKey !== "string") {
    throw new AppError("ERR_API_KEY_REQUIRED", 400);
  }
  if (!userMessage || typeof userMessage !== "string") {
    throw new AppError("ERR_USER_MESSAGE_REQUIRED", 400);
  }

  const payload = {
    model: String(model || "claude-sonnet-4-5-20250929"),
    max_tokens: Number(maxTokens || 1024),
    temperature: typeof temperature === "number" ? temperature : 1,
    system: String(systemPrompt || ""),
    messages: [{ role: "user", content: userMessage }]
  };

  const response = await fetch("https://api.anthropic.com/v1/messages", {
    method: "POST",
    headers: {
      "content-type": "application/json",
      "x-api-key": apiKey,
      "anthropic-version": "2023-06-01"
    },
    body: JSON.stringify(payload)
  });

  const json: any = await response.json().catch(() => ({}));

  if (!response.ok) {
    const message = json?.error?.message || `Erro da Anthropic (HTTP ${response.status})`;
    throw new AppError(message, 502);
  }

  const text = Array.isArray(json?.content)
    ? json.content
        .filter((block: any) => block?.type === "text")
        .map((block: any) => block.text)
        .join("\n")
    : "";

  return res.json({
    text,
    model: json?.model,
    usage: json?.usage,
    raw: json
  });
}
