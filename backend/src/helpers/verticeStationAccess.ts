/**
 * Estação Vértice — área interna restrita dentro do CRM.
 * Banco de dados/projetos/agentes dos sócios, isolado de qualquer empresa (tenant)
 * vendida no CRM. Só estas contas enxergam e acessam essa área.
 * Manter igual ao frontend (constants/verticeStationAccess.js).
 */
export const VERTICE_STATION_ALLOWED_EMAILS = [
  "admin@local.dev",
  "comercialvertice@gmail.com",
  "luiz.fiaux.neves@gmail.com"
];

export function isVerticeStationAllowedEmail(email?: string | null): boolean {
  const e = String(email || "").trim().toLowerCase();
  return VERTICE_STATION_ALLOWED_EMAILS.includes(e);
}
