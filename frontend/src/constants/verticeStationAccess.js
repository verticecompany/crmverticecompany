/**
 * Estação Vértice — área interna restrita dentro do CRM (banco de projetos,
 * clientes, financeiro e agentes de IA dos sócios). Nenhuma empresa/cliente
 * vendido no CRM, nem outro usuário interno, enxerga essa área.
 * Manter igual ao backend (helpers/verticeStationAccess.ts).
 */
export const VERTICE_STATION_EXTERNAL_URL =
  process.env.REACT_APP_VERTICE_STATION_URL ||
  "https://gestao.grupoverticecompany.com.br";

export const VERTICE_STATION_ALLOWED_EMAILS = [
  "admin@local.dev",
  "comercialvertice@gmail.com",
  "luiz.fiaux.neves@gmail.com",
];

export function isVerticeStationAllowedEmail(email) {
  const e = String(email || "").trim().toLowerCase();
  return VERTICE_STATION_ALLOWED_EMAILS.includes(e);
}

export function isVerticeStationAllowed(user) {
  if (!user) return false;
  return isVerticeStationAllowedEmail(user.email);
}
