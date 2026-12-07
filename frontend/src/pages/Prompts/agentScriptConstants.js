/** Variáveis padrão do roteiro: inserir com * (menu) — substituídas no atendimento em tempo real. */
export const STANDARD_SCRIPT_VARIABLES = [
  { key: "nome_lead", label: "Nome do lead", sub: "*nome_lead", emoji: "👤" },
  { key: "telefone_lead", label: "Telefone do lead", sub: "*telefone_lead", emoji: "📱" },
  { key: "email_lead", label: "E-mail do lead", sub: "*email_lead", emoji: "✉️" },
  { key: "horario_escolhido", label: "Horário escolhido", sub: "*horario_escolhido", emoji: "🗓️" },
  { key: "horarios_disponiveis", label: "Horários disponíveis", sub: "*horarios_disponiveis", emoji: "🕒" },
  { key: "link_agendamento", label: "Link de agendamento", sub: "*link_agendamento", emoji: "🔗" },
  { key: "nome_clinica", label: "Nome da clínica / empresa", sub: "*nome_clinica", emoji: "🏥" },
  { key: "nome_contato", label: "Nome do contato", sub: "{nome_contato}", emoji: "👤" },
  { key: "nome_agente", label: "Nome do agente IA", sub: "{nome_agente}", emoji: "🤖" },
  { key: "nome_empresa", label: "Nome da empresa", sub: "{nome_empresa}", emoji: "🏢" },
  { key: "data_hora", label: "Data e hora", sub: "{data_hora}", emoji: "🕐" },
  { key: "telefone", label: "Telefone do contato", sub: "{telefone}", emoji: "📱" }
];

export const STANDARD_VARIABLE_KEYS = new Set(STANDARD_SCRIPT_VARIABLES.map((v) => v.key));

/** Para realce: chaves sem chaves ou prefixo * */
export function placeholderKeyFromToken(tokenText) {
  const s = String(tokenText || "");
  const brace = s.match(/^\{([a-zA-Z0-9_]+)\}$/);
  if (brace) return brace[1];
  const star = s.match(/^\*([a-zA-Z][a-zA-Z0-9_]*)$/);
  return star ? star[1] : null;
}
