import fs from "fs";
import path from "path";
import logger from "../../utils/logger";

let cachedMemoryBlock: string | null = null;
let cachedFileCount = 0;

function resolveBrainMemoryDir(): string {
  const candidates = [
    path.resolve(__dirname, "../../brain-memory"),
    path.resolve(process.cwd(), "src/brain-memory"),
    path.resolve(process.cwd(), "dist/brain-memory")
  ];
  for (const dir of candidates) {
    if (fs.existsSync(dir)) return dir;
  }
  return candidates[0];
}

/**
 * Carrega e concatena os arquivos .md/.txt de backend/src/brain-memory/ com cache em memória.
 * Garante que o Brain.AI tenha conhecimento completo do CRM mesmo sem MCP externo.
 */
export function loadBrainEmbeddedMemory(forceReload = false): string {
  if (cachedMemoryBlock !== null && !forceReload) {
    return cachedMemoryBlock;
  }

  const dir = resolveBrainMemoryDir();
  if (!fs.existsSync(dir)) {
    logger.warn({ msg: "[BRAIN-MEMORY] diretório não encontrado", dir });
    cachedMemoryBlock = "";
    cachedFileCount = 0;
    return cachedMemoryBlock;
  }

  try {
    const files = fs
      .readdirSync(dir)
      .filter((name) => /\.(md|txt)$/i.test(name))
      .sort((a, b) => a.localeCompare(b));

    const sections: string[] = [];
    for (const file of files) {
      const fullPath = path.join(dir, file);
      const stat = fs.statSync(fullPath);
      if (!stat.isFile()) continue;
      const content = fs.readFileSync(fullPath, "utf8").trim();
      if (content) {
        sections.push(`<!-- ${file} -->\n${content}`);
      }
    }

    cachedFileCount = sections.length;
    cachedMemoryBlock = sections.length
      ? `\n\n**MEMÓRIA EMBARCADA DO CRM (brain-memory — ${sections.length} arquivos):**\n${sections.join("\n\n")}`
      : "";

    logger.info({ msg: "[BRAIN-MEMORY] carregada", files: cachedFileCount, bytes: cachedMemoryBlock.length });
    return cachedMemoryBlock;
  } catch (err: any) {
    logger.warn({ msg: "[BRAIN-MEMORY] falha ao ler arquivos", err: String(err?.message || err) });
    cachedMemoryBlock = "";
    return "";
  }
}

export function clearBrainMemoryCache(): void {
  cachedMemoryBlock = null;
  cachedFileCount = 0;
}
