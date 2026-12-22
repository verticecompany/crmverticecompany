/** Ações que dependem do inventário do agente. */
export function isInventoryActionTool(action: { slug?: string | null; type?: string | null }): boolean {
  const norm = (v: unknown) => String(v || "").toLowerCase().replace(/[_-]/g, "");
  return [norm(action.slug), norm(action.type)].some(v =>
    /consultarprodutos?|consultarestoque|passarpreco|enviarlinkproduto|registrarintencaocompra|^preco$|^inventario$/.test(v)
  );
}
