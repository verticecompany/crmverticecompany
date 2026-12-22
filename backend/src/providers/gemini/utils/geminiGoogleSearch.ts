/**
 * Pesquisa Google (grounding) só para os agentes listados em GEMINI_GOOGLE_SEARCH_PROMPT_IDS
 * (ex.: "4"). Vazio = desligado. Nos modelos Gemini 3 a pesquisa não existe na cota grátis.
 */
export function isGeminiGoogleSearchEnabled(promptId: number): boolean {
  return String(process.env.GEMINI_GOOGLE_SEARCH_PROMPT_IDS || "")
    .split(",")
    .map((v) => Number(v.trim()))
    .includes(Number(promptId));
}
