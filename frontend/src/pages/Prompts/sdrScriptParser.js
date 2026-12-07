/**
 * Parser oficial do roteiro SDR em etapas e bolhas estilo WhatsApp.
 * Regras:
 * - Separador de etapas: linha "---" ou "# ETAPA X — NOME"
 * - Linha em branco ("\n\n"): cria uma nova bolha de mensagem
 * - Quebra simples ("\n"): permanece na mesma bolha
 * - Hífen sozinho ("-") em uma linha: mesma bolha com parágrafo
 * - Travessão sozinho ("—") em uma linha: mesma bolha com quebra visual
 * - Barra "/" tratada como texto puro
 */

const STAGE_HEADING_RE = /^#\s*ETAPA\s+\d+.*$/i;

export function parseBubblesFromBlock(blockText) {
  const normalized = String(blockText || "").replace(/\r\n/g, "\n").trim();
  if (!normalized) return [];

  // Divide por linha em branco (\n\n ou mais) -> cada bloco vira uma bolha separada
  const rawBubbles = normalized.split(/\n{2,}/);
  return rawBubbles
    .map((bubble) => {
      const lines = bubble.split("\n").map((line) => {
        const trimmed = line.trim();
        if (trimmed === "-") return "\n";
        if (trimmed === "—") return "\n—\n";
        return line;
      });
      return lines.join("\n").replace(/\n{3,}/g, "\n\n").trim();
    })
    .filter(Boolean);
}

export function parseSdrScriptStages(scriptText) {
  const normalized = String(scriptText || "").replace(/\r\n/g, "\n").trim();
  if (!normalized) return [];

  const lines = normalized.split("\n");
  const stages = [];
  let currentTitle = "Etapa Inicial";
  let currentLines = [];

  const flushStage = () => {
    const raw = currentLines.join("\n").trim();
    if (!raw) return;
    stages.push({
      id: stages.length + 1,
      title: currentTitle,
      raw,
      bubbles: parseBubblesFromBlock(raw)
    });
    currentLines = [];
  };

  for (const line of lines) {
    const trimmed = line.trim();
    if (trimmed === "---") {
      flushStage();
      currentTitle = `Etapa ${stages.length + 1}`;
      continue;
    }
    if (STAGE_HEADING_RE.test(trimmed)) {
      flushStage();
      currentTitle = trimmed.replace(/^#\s*/, "").trim();
      continue;
    }
    currentLines.push(line);
  }
  flushStage();

  return stages;
}

export function splitResponseIntoBubbles(replyText) {
  return parseBubblesFromBlock(replyText);
}

export function extractTokensFromScript(scriptText) {
  const s = String(scriptText || "");
  const variables = Array.from(
    new Set(
      [
        ...(s.match(/\*[a-zA-Z][a-zA-Z0-9_]*/g) || []),
        ...(s.match(/\{[a-zA-Z0-9_.]+\}/g) || [])
      ]
    )
  );
  const medias = Array.from(new Set(s.match(/#[a-zA-Z][a-zA-Z0-9_-]*/g) || []));
  return { variables, medias };
}
