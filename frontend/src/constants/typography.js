/** Stack tipográfica — identidade Vértice.
 * Texto, tabelas e formulários: Manrope.
 * Títulos, números e rótulos de destaque: Space Grotesk.
 */
export const BODY_FONT_FAMILY =
  '"Manrope", -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif';

export const DISPLAY_FONT_FAMILY =
  '"Space Grotesk", -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif';

/** Mantido por compatibilidade: usado como fonte padrão de corpo em todo o tema. */
export const PREMIUM_FONT_FAMILY = BODY_FONT_FAMILY;

export const PREMIUM_FONT_STACK = PREMIUM_FONT_FAMILY.split(", ").map((f) =>
  f.trim()
);

export const DISPLAY_FONT_STACK = DISPLAY_FONT_FAMILY.split(", ").map((f) =>
  f.trim()
);
