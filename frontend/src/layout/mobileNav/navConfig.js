import {
  MessageSquare,
  CircleDollarSign,
  CalendarDays,
  Plug,
  Contact,
  GitBranch,
  Zap,
  Mail,
  Workflow,
  Megaphone,
  Building2,
  Package,
  CheckSquare,
  Home,
  LayoutDashboard,
  Bot,
  Sparkles,
  Settings,
  Webhook,
  Code,
  HelpCircle,
  ShieldCheck,
  Wallet,
} from "lucide-react";

export const MOBILE_NAV_ROUTES = {
  tickets: "/tickets",
  contacts: "/contacts",
  sales: "/leads-sales",
  integrations: "/connections",
};

/** Rotas que contam como "ativas" para cada item da barra inferior. */
const ACTIVE_PREFIXES = {
  tickets: ["/tickets"],
  contacts: ["/contacts"],
  sales: ["/leads-sales", "/leads-convertidos", "/inventory"],
  integrations: ["/connections", "/allConnections", "/integrations", "/queue-integration"],
};

export function isPathActive(pathname, prefixes) {
  const path = String(pathname || "");
  return prefixes.some((prefix) => path === prefix || path.startsWith(`${prefix}/`));
}

export function buildBottomItems(perms, t) {
  const items = [
    {
      key: "tickets",
      label: t("Atendimento"),
      to: MOBILE_NAV_ROUTES.tickets,
      icon: MessageSquare,
      refName: "atendimento",
      active: ACTIVE_PREFIXES.tickets,
      badgeKey: "tickets",
    },
    {
      key: "sales",
      label: t("Vendas"),
      to: MOBILE_NAV_ROUTES.sales,
      icon: CircleDollarSign,
      refName: "leads",
      active: ACTIVE_PREFIXES.sales,
    },
  ];
  if (perms.showContacts) {
    items.splice(1, 0, {
      key: "contacts",
      label: t("Contatos"),
      to: MOBILE_NAV_ROUTES.contacts,
      icon: Contact,
      refName: "contatos",
      active: ACTIVE_PREFIXES.contacts,
    });
  }
  items.push({
    key: "integrations",
    label: t("Integrações"),
    to: MOBILE_NAV_ROUTES.integrations,
    icon: Plug,
    refName: "integracoes",
    active: ACTIVE_PREFIXES.integrations,
  });
  return items;
}

/** Prefixos cobertos pela barra inferior — o restante acende o botão "Mais". */
export function isCoveredByBottomItems(pathname, items) {
  return items.some((item) => isPathActive(pathname, item.active));
}

export function buildMoreSections(perms, t) {
  const sections = [
    {
      key: "attendance",
      title: t("Atendimento"),
      items: [
        { to: "/tickets", label: t("Atendimentos"), icon: MessageSquare, refName: "atendimento" },
        perms.showContacts && { to: "/contacts", label: t("Contatos"), icon: Contact, refName: "contatos" },
        { to: "/quick-messages", label: t("Respostas Rápidas"), icon: Zap, refName: "atualizar" },
        { to: "/queues", label: t("Filas & Chatbot"), icon: GitBranch, refName: "filtro" },
        { to: "/email", label: t("Email"), icon: Mail, refName: "email" },
      ],
    },
    {
      key: "automation",
      title: t("Automação"),
      items: [
        perms.showFlow && { to: "/flowbuilders", label: t("Automações"), icon: Workflow, refName: "automacoes" },
        perms.showCampaigns && { to: "/campaigns", label: t("Campanhas"), icon: Megaphone, refName: "alerta" },
      ],
    },
    {
      key: "sales",
      title: t("Vendas"),
      items: [
        { to: "/leads-sales", label: t("Leads e Vendas"), icon: CircleDollarSign, refName: "leads" },
        { to: "/leads-convertidos", label: t("Empresas"), icon: Building2, refName: "empresas" },
        { to: "/inventory", label: t("Inventário"), icon: Package, refName: "inventario" },
      ],
    },
    {
      key: "work",
      title: t("Atividades"),
      items: [
        { to: "/activities", label: t("Atividades"), icon: CheckSquare, refName: "atividades" },
        // Projetos e Atividades são a mesma coisa (decisão de 06/12/2026):
        // item escondido do menu mobile; /projects redireciona para Atividades.
        perms.showSchedules && { to: "/schedules", label: t("Agenda"), icon: CalendarDays, refName: "calendario" },
      ],
    },
    {
      key: "analytics",
      title: t("Dashboards e análises"),
      items: [
        { to: "/", label: t("Início"), icon: Home, refName: "inicio", exact: true },
        { to: "/whatsapp-dashboard", label: t("Dashboard WhatsApp"), icon: LayoutDashboard, refName: "percentual" },
      ],
    },
    {
      key: "ai",
      title: t("Inteligência artificial"),
      items: [
        perms.showAgents && { to: "/prompts", label: t("Agentes de IA"), icon: Bot, refName: "agente" },
        { to: "/brain-ai", label: "Brain.AI", icon: Sparkles, refName: "agente" },
      ],
    },
    {
      key: "settings",
      title: t("Configurações"),
      items: [
        { to: "/connections", label: t("Integrações"), icon: Plug, refName: "integracoes" },
        { to: "/settings", label: t("Configurações"), icon: Settings, refName: "config" },
        perms.showPlatformApi && { to: "/platform-api", label: t("API & MCP"), icon: Webhook, refName: "api" },
        perms.showMessagesApi && { to: "/api", label: t("API de mensagens"), icon: Code, refName: "api" },
        perms.hasHelps && { to: "/helps", label: t("Ajuda"), icon: HelpCircle },
      ],
    },
    {
      key: "internal",
      title: t("Administração"),
      items: [
        perms.isInternalAutomationAdmin && {
          to: "/automacao-interna",
          label: t("Automação Interna"),
          icon: ShieldCheck,
        },
        perms.isInternalAutomationAdmin && {
          to: "/financeiro",
          label: t("Financeiro"),
          icon: Wallet,
        },
        // Estação Vértice: removida do menu mobile em 06/12/2026 — segue em
        // programa separado; nenhum dado foi apagado.
      ],
    },
  ];

  return sections
    .map((section) => ({ ...section, items: section.items.filter(Boolean) }))
    .filter((section) => section.items.length > 0);
}
