import React from "react";

/**
 * Glifos exatos do modelo de referência (icons.js do pacote de redesign).
 * Mantidos em paths literais (não lucide-react) para bater pixel-a-pixel
 * com o visual aprovado. Nomes em português = chaves do ICONS do modelo.
 */
export const REFERENCE_ICON_PATHS = {
  inicio:
    '<path d="M3.5 10.8 12 3.8l8.5 7V19a1.5 1.5 0 0 1-1.5 1.5h-3.5V15h-7v5.5H5A1.5 1.5 0 0 1 3.5 19z"/>',
  pasta:
    '<path d="M3.5 7.5A1.5 1.5 0 0 1 5 6h4l2 2h8a1.5 1.5 0 0 1 1.5 1.5V18a1.5 1.5 0 0 1-1.5 1.5H5A1.5 1.5 0 0 1 3.5 18z"/>',
  filtro: '<path d="M4 6h16M7 12h10M10 18h4"/>',
  leads: '<path d="M4 17.5l5.2-5.2 3.4 3.4L20 8.3"/><path d="M15 8h5v5"/>',
  atividades:
    '<circle cx="12" cy="12" r="8.5"/><path d="M8.2 12.3l2.7 2.7 5-5.6"/>',
  calendario:
    '<rect x="4" y="5.5" width="16" height="14.5" rx="3"/><path d="M4 10h16M8.5 3.5v4M15.5 3.5v4"/>',
  contatos:
    '<circle cx="12" cy="8.5" r="3.5"/><path d="M5 20c0-3.6 3.1-6 7-6s7 2.4 7 6"/>',
  atendimento:
    '<path d="M20 11.5c0 3.9-3.6 7-8 7-1 0-2-.2-2.9-.5L5 19.5l1.2-3.3C4.8 15 4 13.3 4 11.5c0-3.9 3.6-7 8-7s8 3.1 8 7z"/>',
  email:
    '<rect x="3.5" y="5.5" width="17" height="13" rx="3"/><path d="M4.5 8.2l7.5 5.3 7.5-5.3"/>',
  agente:
    '<path d="M10 4.5l1.6 4.4 4.4 1.6-4.4 1.6L10 16.5l-1.6-4.4L4 10.5l4.4-1.6z"/><path d="M18 3.5v3M16.5 5h3M17.5 15v3.5M15.75 16.75h3.5"/>',
  integracoes:
    '<path d="M10 14a3.5 3.5 0 0 0 5 0l3-3a3.5 3.5 0 0 0-5-5l-1 1"/><path d="M14 10a3.5 3.5 0 0 0-5 0l-3 3a3.5 3.5 0 0 0 5 5l1-1"/>',
  automacoes: '<path d="M13 3.5 5.5 13.5H11.5l-1 7 7.5-10h-6z"/>',
  config:
    '<path d="M4 7h8M17 7h3M4 17h3M12 17h8"/><circle cx="14.5" cy="7" r="2.3"/><circle cx="9.5" cy="17" r="2.3"/>',
  mais:
    '<circle cx="6" cy="12" r="1.2" fill="currentColor"/><circle cx="12" cy="12" r="1.2" fill="currentColor"/><circle cx="18" cy="12" r="1.2" fill="currentColor"/>',
  empresas:
    '<rect x="5" y="3.5" width="14" height="17" rx="2"/><path d="M9 8h2M13 8h2M9 12h2M13 12h2M10.5 20.5V17h3v3.5"/>',
  inventario:
    '<path d="M12 3.5l8 4v9l-8 4-8-4v-9z"/><path d="M4 7.5l8 4 8-4M12 11.5v9"/>',
  api: '<path d="M8.5 8l-4 4 4 4M15.5 8l4 4-4 4M13.5 6l-3 12"/>',
  alerta: '<path d="M12 4 3.5 19h17z"/><path d="M12 10v4M12 16.6v.1"/>',
  dinheiro:
    '<circle cx="12" cy="12" r="8.5"/><path d="M14.5 9.3c-.4-1-1.3-1.4-2.5-1.4-1.4 0-2.4.7-2.4 1.8 0 2.6 5 1.4 5 4 0 1.1-1.1 1.9-2.6 1.9-1.3 0-2.3-.5-2.7-1.6M12 6.5v1.4M12 16.1v1.4"/>',
  atualizar: '<path d="M19 12a7 7 0 1 1-2.1-5"/><path d="M19 4.5V8h-3.5"/>',
  percentual:
    '<path d="M18 6 6 18"/><circle cx="8" cy="8" r="2.3"/><circle cx="16" cy="16" r="2.3"/>',
  play: '<path d="M8 5.5v13l11-6.5z"/>',
  relogio: '<circle cx="12" cy="12" r="8.5"/><path d="M12 7.5V12l3 2"/>',
  telefone:
    '<path d="M6.5 4h3l1.5 4-2 1.3a11 11 0 0 0 5.7 5.7L16 13l4 1.5v3a2 2 0 0 1-2 2A14.5 14.5 0 0 1 4.5 6a2 2 0 0 1 2-2z"/>',
};

/**
 * Renderiza o glifo exato do modelo (mesmo viewBox/stroke do helper
 * `ico(n,s)` do pacote de referência).
 */
export function ReferenceIcon({
  name,
  size = 15,
  strokeWidth = 1.6,
  className,
  style,
  ...props
}) {
  const inner = REFERENCE_ICON_PATHS[name];
  if (!inner) return null;
  return (
    <svg
      viewBox="0 0 24 24"
      width={size}
      height={size}
      fill="none"
      stroke="currentColor"
      strokeWidth={strokeWidth}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      className={className}
      style={{ display: "block", ...style }}
      dangerouslySetInnerHTML={{ __html: inner }}
      {...props}
    />
  );
}

export default ReferenceIcon;
