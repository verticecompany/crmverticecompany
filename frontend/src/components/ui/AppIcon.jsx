import React from "react";
import { cn } from "../../lib/utils";
import { REFERENCE_ICON_PATHS, ReferenceIcon } from "./ReferenceIcons";

/**
 * Ícone padronizado.
 * Quando `name` corresponde a um glifo do modelo visual aprovado, renderiza
 * o path exato (SVG literal) em vez do ícone Lucide, para bater pixel-a-pixel
 * com a referência. Sem `name` (ou sem correspondência), cai no Lucide de
 * sempre — nenhum uso existente muda.
 * strokeWidth 1.6 = traço do modelo de referência.
 */
export function AppIcon({
  icon: Icon,
  name,
  size = 15,
  strokeWidth = 1.6,
  className,
  color,
  ...props
}) {
  if (name && REFERENCE_ICON_PATHS[name]) {
    return (
      <ReferenceIcon
        name={name}
        size={size}
        strokeWidth={strokeWidth}
        className={cn("shrink-0", className)}
        style={{ color: color ?? "currentColor" }}
        {...props}
      />
    );
  }
  if (!Icon) return null;
  return (
    <Icon
      size={size}
      strokeWidth={strokeWidth}
      color={color ?? "currentColor"}
      className={cn("shrink-0", className)}
      aria-hidden
      {...props}
    />
  );
}

export default AppIcon;
