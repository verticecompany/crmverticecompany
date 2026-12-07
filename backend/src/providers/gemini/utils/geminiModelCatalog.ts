/** IDs Gemini aceitos — alinhado ao catálogo do frontend (inclui modelos gratuitos 2026 e legados). */
export const GEMINI_ALLOWED_MODEL_IDS = [
  "gemini-4-carbon",
  "gemini-4-neon",
  "gemini-4-argon",
  "gemini-4-hydrogen",
  "gemini-3.8-flash",
  "gemini-3.6-flash",
  "gemini-3.5-flash-lite",
  "gemini-3-flash-preview",
  "gemini-3.1-pro-preview",
  "gemini-flash-latest",
  "gemini-2.5-pro",
  "gemini-2.5-flash",
  "gemini-2.5-flash-lite",
  "gemini-2.5-flash-preview-05-20",
  "gemini-2.0-flash",
  "gemini-2.0-flash-001",
  "gemini-2.0-flash-lite",
  "gemini-2.0-flash-thinking-exp",
  "gemini-1.5-pro",
  "gemini-1.5-flash",
  "gemini-2.5-flash-image",
  "gemini-3.1-flash-image-preview",
  "gemini-3-pro-image-preview",
  "gemini-2.0-flash-live-preview-04-09",
  "gemini-live",
  "gemini-video",
  "gemini-vision"
] as const;

export type GeminiAllowedModelId = (typeof GEMINI_ALLOWED_MODEL_IDS)[number];

export const GEMINI_DEFAULT_MODEL = "gemini-flash-latest";
