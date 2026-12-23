import React, { useContext, useEffect, useReducer, useState } from "react";
import ReactDOM from "react-dom";
import clsx from "clsx";
import { Link as RouterLink, useLocation, useHistory } from "react-router-dom";
import { makeStyles } from "@material-ui/core/styles";
import useHelps from "../hooks/useHelps";
import ListItem from "@material-ui/core/ListItem";
import Collapse from "@material-ui/core/Collapse";
import ButtonBase from "@material-ui/core/ButtonBase";

import AppIcon from "../components/ui/AppIcon";
import {
  Home,
  CircleDollarSign,
  CheckSquare,
  FolderKanban,
  Calendar,
  Building2,
  Contact,
  MoreHorizontal,
  Package,
  Code,
  HelpCircle,
  MessageSquare,
  GitBranch,
  Megaphone,
  Zap,
  LayoutDashboard,
  Mail,
  Workflow,
  Settings,
  Bot,
  Plug,
  Webhook,
  ChevronRight,
  Plus,
  Sparkles,
  Magnet,
} from "lucide-react";

import { WhatsAppsContext } from "../context/WhatsApp/WhatsAppsContext";
import { AuthContext } from "../context/Auth/AuthContext";
import { isFreeTrialUser } from "../helpers/trialIntegrationFilter";
import { isInternalAutomationUser } from "../hooks/useNavPermissions";
import { useActiveMenu } from "../context/ActiveMenuContext";

import { isArray } from "lodash";
import api from "../services/api";
import { resolveSocketCompanyId } from "../services/socket";
import toastError from "../errors/toastError";
import usePlans from "../hooks/usePlans";
import { i18n } from "../translate/i18n";
import useAppTranslation from "../hooks/useAppTranslation";

import useCompanySettings from "../hooks/useSettings/companySettings";
import {
  getSidebarTokens,
  sidebarFocusRing,
  SIDEBAR_EASING,
  SIDEBAR_DURATION_MS,
  SIDEBAR_ICON_SIZE,
  SIDEBAR_ITEM_H,
  SIDEBAR_ITEM_INSET,
  SIDEBAR_ICON_INSET,
} from "./sidebarTokens";
import SidebarTooltip from "./SidebarTooltip";

const useStyles = makeStyles((theme) => {
  const t = getSidebarTokens(theme);
  return {
    sidebarList: {
      width: "100%",
      minHeight: "100%",
      boxSizing: "border-box",
      padding: "0 0 6px",
      display: "flex",
      flexDirection: "column",
      gap: 1,
    },
    item: {
      height: SIDEBAR_ITEM_H,
      minHeight: SIDEBAR_ITEM_H,
      width: `calc(100% - ${SIDEBAR_ITEM_INSET * 2}px)`,
      margin: `0 ${SIDEBAR_ITEM_INSET}px`,
      padding: `0 10px 0 ${SIDEBAR_ICON_INSET}px !important`,
      justifyContent: "flex-start",
      gap: 10,
      borderRadius: 10,
      boxSizing: "border-box",
      overflow: "hidden",
      flexShrink: 0,
      color: t.text,
      transition: `background-color 0.14s ease, color 0.14s ease, padding ${SIDEBAR_DURATION_MS}ms ${SIDEBAR_EASING}`,
      "&:hover": {
        backgroundColor: t.hoverBg,
        color: t.textStrong,
      },
      "&:hover $iconSlot": {
        color: t.iconStrong,
      },
      "&.Mui-focusVisible": {
        backgroundColor: t.hoverBg,
        ...sidebarFocusRing(t),
      },
    },
    itemActive: {
      backgroundColor: t.activeBg,
      color: t.textStrong,
      "& $label": {
        fontWeight: 500,
      },
      "& $iconSlot": {
        color: t.iconStrong,
      },
      "&:hover": {
        backgroundColor: t.activeBg,
      },
      "&.Mui-focusVisible": {
        backgroundColor: t.activeBg,
      },
    },
    itemSubmenu: {
      paddingLeft: (props) =>
        props.collapsed
          ? `${SIDEBAR_ICON_INSET}px !important`
          : `${SIDEBAR_ICON_INSET + 14}px !important`,
      "& $iconSlot svg": {
        width: 15,
        height: 15,
      },
    },
    iconSlot: {
      position: "relative",
      display: "inline-flex",
      alignItems: "center",
      justifyContent: "center",
      width: SIDEBAR_ICON_SIZE,
      height: SIDEBAR_ICON_SIZE,
      flexShrink: 0,
      color: t.icon,
      lineHeight: 0,
      "& svg": {
        display: "block",
        width: SIDEBAR_ICON_SIZE,
        height: SIDEBAR_ICON_SIZE,
      },
    },
    alertDot: {
      position: "absolute",
      top: -2,
      right: -3,
      width: 7,
      height: 7,
      borderRadius: "50%",
      backgroundColor: "#ef4444",
      boxShadow: `0 0 0 2px ${t.panel}`,
    },
    label: {
      flex: "1 1 auto",
      minWidth: 0,
      fontSize: 13,
      fontWeight: 400,
      lineHeight: `${SIDEBAR_ITEM_H}px`,
      letterSpacing: "-0.008em",
      color: "inherit",
      whiteSpace: "nowrap",
      overflow: "hidden",
      textOverflow: "ellipsis",
      transition: `opacity ${SIDEBAR_DURATION_MS}ms ${SIDEBAR_EASING}`,
    },
    /** Recolhido: some visualmente, mas continua como nome acessível do item. */
    fadeOut: {
      opacity: 0,
      pointerEvents: "none",
    },
    count: {
      flexShrink: 0,
      minWidth: 20,
      height: 18,
      padding: "0 6px",
      borderRadius: 9,
      backgroundColor: t.badgeBg,
      color: t.textStrong,
      fontSize: 11,
      fontWeight: 600,
      lineHeight: "18px",
      textAlign: "center",
      boxSizing: "border-box",
      fontVariantNumeric: "tabular-nums",
      transition: `opacity ${SIDEBAR_DURATION_MS}ms ${SIDEBAR_EASING}`,
    },
    sideNew: {
      height: SIDEBAR_ITEM_H,
      width: `calc(100% - ${SIDEBAR_ITEM_INSET * 2}px)`,
      margin: `2px ${SIDEBAR_ITEM_INSET}px 6px`,
      padding: "0 12px",
      justifyContent: "flex-start",
      gap: 8,
      borderRadius: 10,
      overflow: "hidden",
      backgroundColor: theme.palette.primary.main,
      color: theme.palette.primary.contrastText,
      fontFamily: "inherit",
      fontWeight: 500,
      fontSize: 13,
      transition: "filter 0.14s ease",
      "&:hover": { filter: "brightness(0.96)" },
    },
    sideBrain: {
      height: SIDEBAR_ITEM_H,
      width: `calc(100% - ${SIDEBAR_ITEM_INSET * 2}px)`,
      margin: `6px ${SIDEBAR_ITEM_INSET}px 2px`,
      marginTop: "auto",
      padding: `0 10px 0 ${SIDEBAR_ICON_INSET}px`,
      justifyContent: "flex-start",
      gap: 10,
      borderRadius: 10,
      border: `1px solid ${t.border}`,
      color: t.text,
      fontFamily: "inherit",
      fontSize: 13,
      transition: "background-color 0.14s ease, color 0.14s ease",
      "&:hover": {
        backgroundColor: t.hoverBg,
        color: t.textStrong,
      },
    },
    countCollapsed: {
      position: "absolute",
      top: -6,
      right: -9,
      minWidth: 16,
      height: 16,
      padding: "0 4px",
      borderRadius: 8,
      backgroundColor: "#ef4444",
      color: "#fff",
      fontSize: 9.5,
      fontWeight: 600,
      lineHeight: "16px",
      textAlign: "center",
      boxSizing: "border-box",
    },
    chevron: {
      flexShrink: 0,
      display: "inline-flex",
      color: t.muted,
      transition: `transform 0.2s ${SIDEBAR_EASING}, opacity ${SIDEBAR_DURATION_MS}ms ${SIDEBAR_EASING}`,
    },
    chevronOpen: {
      transform: "rotate(90deg)",
    },
    groupGap: {
      height: 6,
      flexShrink: 0,
    },
    collapse: {
      flexShrink: 0,
      "& .MuiCollapse-wrapperInner": {
        display: "flex",
        flexDirection: "column",
        gap: 1,
        paddingTop: 1,
      },
    },
  };
});

const formatCount = (n) => (n > 99 ? "99+" : String(n));

function ItemBody({ classes, icon, primary, collapsed, count, showBadge, trailing }) {
  const hasCount = Number(count) > 0;
  return (
    <>
      <span className={classes.iconSlot} aria-hidden>
        {icon}
        {showBadge && <span className={classes.alertDot} />}
        {collapsed && hasCount && (
          <span className={classes.countCollapsed}>{formatCount(Number(count))}</span>
        )}
      </span>
      <span className={clsx(classes.label, collapsed && classes.fadeOut)}>{primary}</span>
      {hasCount && (
        <span className={clsx(classes.count, collapsed && classes.fadeOut)}>
          {formatCount(Number(count))}
        </span>
      )}
      {trailing}
    </>
  );
}

function withIconSize(icon) {
  if (!React.isValidElement(icon)) return icon;
  return React.cloneElement(icon, {
    size: SIDEBAR_ICON_SIZE,
    strokeWidth: icon.props?.strokeWidth ?? 1.7,
  });
}

function ListItemLink({ icon, primary, to, href, showBadge, submenu, collapsed, count }) {
  const classes = useStyles({ collapsed });
  const { activeMenu } = useActiveMenu();
  const location = useLocation();
  const isExternal = Boolean(href);
  const isActive = !isExternal && (activeMenu === to || location.pathname === to);

  const renderLink = React.useMemo(
    () =>
      React.forwardRef((itemProps, ref) =>
        isExternal ? (
          <a href={href} target="_blank" rel="noopener noreferrer" ref={ref} {...itemProps} />
        ) : (
          <RouterLink to={to} ref={ref} {...itemProps} />
        )
      ),
    [to, href, isExternal]
  );

  return (
    <SidebarTooltip title={collapsed ? primary : ""} placement="right">
      <ListItem
        button
        dense
        disableGutters
        component={renderLink}
        aria-current={isActive ? "page" : undefined}
        className={clsx(
          classes.item,
          isActive && classes.itemActive,
          submenu && classes.itemSubmenu
        )}
      >
        <ItemBody
          classes={classes}
          icon={withIconSize(icon)}
          primary={primary}
          collapsed={collapsed}
          count={count}
          showBadge={showBadge}
        />
      </ListItem>
    </SidebarTooltip>
  );
}

function ListItemGroup({ icon, primary, open, onClick, collapsed, active, count }) {
  const classes = useStyles({ collapsed });
  return (
    <SidebarTooltip title={collapsed ? primary : ""} placement="right">
      <ListItem
        button
        dense
        disableGutters
        onClick={onClick}
        aria-expanded={open}
        className={clsx(classes.item, active && classes.itemActive)}
      >
        <ItemBody
          classes={classes}
          icon={withIconSize(icon)}
          primary={primary}
          collapsed={collapsed}
          count={count}
          trailing={
            <span
              className={clsx(
                classes.chevron,
                open && classes.chevronOpen,
                collapsed && classes.fadeOut
              )}
              aria-hidden
            >
              <ChevronRight size={14} strokeWidth={1.8} />
            </span>
          }
        />
      </ListItem>
    </SidebarTooltip>
  );
}

const reducer = (state, action) => {
  if (action.type === "LOAD_CHATS") {
    const chats = action.payload;
    const newChats = [];

    if (isArray(chats)) {
      chats.forEach((chat) => {
        const chatIndex = state.findIndex((u) => u.id === chat.id);
        if (chatIndex !== -1) {
          state[chatIndex] = chat;
        } else {
          newChats.push(chat);
        }
      });
    }

    return [...state, ...newChats];
  }

  if (action.type === "UPDATE_CHATS") {
    const chat = action.payload;
    const chatIndex = state.findIndex((u) => u.id === chat.id);

    if (chatIndex !== -1) {
      state[chatIndex] = chat;
      return [...state];
    } else {
      return [chat, ...state];
    }
  }

  if (action.type === "DELETE_CHAT") {
    const chatId = action.payload;

    const chatIndex = state.findIndex((u) => u.id === chatId);
    if (chatIndex !== -1) {
      state.splice(chatIndex, 1);
    }
    return [...state];
  }

  if (action.type === "RESET") {
    return [];
  }

  if (action.type === "CHANGE_CHAT") {
    const changedChats = state.map((chat) => {
      if (chat.id === action.payload.chat.id) {
        return action.payload.chat;
      }
      return chat;
    });
    return changedChats;
  }
};

const MainListItems = ({ collapsed, drawerClose, section, ticketsCount = 0, onOpenBrainAi }) => {
  const { ui: translateUi } = useAppTranslation();
  const classes = useStyles({ collapsed });
  const { whatsApps } = useContext(WhatsAppsContext);
  const { user, socket } = useContext(AuthContext);
  const history = useHistory();

  const { setActiveMenu } = useActiveMenu();
  const location = useLocation();

  const [, setConnectionWarning] = useState(false);
  const [openVBZappySubmenu, setOpenVBZappySubmenu] = useState(false);
  const [openMoreSubmenu, setOpenMoreSubmenu] = useState(false);

  const cachedPlanFlags = (() => {
    try {
      const cid = user?.companyId;
      if (!cid) return {};
      const raw = localStorage.getItem(`vb_plan_flags_${cid}`);
      return raw ? JSON.parse(raw) || {} : {};
    } catch {
      return {};
    }
  })();

  const [showCampaigns, setShowCampaigns] = useState(Boolean(cachedPlanFlags.useCampaigns));
  const [showOpenAi, setShowOpenAi] = useState(Boolean(cachedPlanFlags.useOpenAi));

  const [showSchedules, setShowSchedules] = useState(Boolean(cachedPlanFlags.useSchedules));
  const [showExternalApi, setShowExternalApi] = useState(Boolean(cachedPlanFlags.useExternalApi));
  const [draggedKey, setDraggedKey] = useState(null);
  const orderStorageKey = `vb_sidebar_order_${user?.id || "default"}`;
  const [mainOrder, setMainOrder] = useState(() => {
    try {
      const raw = localStorage.getItem(`vb_sidebar_order_${user?.id || "default"}`);
      const parsed = raw ? JSON.parse(raw) : null;
      return Array.isArray(parsed) ? parsed : null;
    } catch {
      return null;
    }
  });

  useEffect(() => {
    try {
      const raw = localStorage.getItem(orderStorageKey);
      const parsed = raw ? JSON.parse(raw) : null;
      setMainOrder(Array.isArray(parsed) ? parsed : null);
    } catch {
      setMainOrder(null);
    }
  }, [orderStorageKey]);

  const [, setInvisible] = useState(true);
  const [pageNumber, setPageNumber] = useState(1);
  const [searchParam] = useState("");
  const [chats, dispatch] = useReducer(reducer, []);

  const { list } = useHelps();
  const [hasHelps, setHasHelps] = useState(false);

  const { get: getSetting } = useCompanySettings();
  const [, setShowWallets] = useState(false);

  const isTicketsRouteActive = location.pathname.startsWith("/tickets");
  const isMoreRouteActive = [
    "/leads-convertidos",
    "/inventory",
    "/platform-api",
    "/api",
  ].includes(location.pathname);

  const handleVBZappyClick = () => {
    history.push("/tickets");
    setOpenVBZappySubmenu((prev) => !prev);
  };

  useEffect(() => {
    async function checkHelps() {
      try {
        const helps = await list();
        setHasHelps(helps.length > 0);
      } catch (err) {
      }
    }
    checkHelps();
  }, []);

  useEffect(() => {
    const fetchSettings = async () => {
      try {
        const setting = await getSetting(
          {
            "column": "DirectTicketsToWallets"
          }
        );
        setShowWallets(setting.DirectTicketsToWallets);
      } catch (err) {
        toastError(err);
      }
    }
    fetchSettings();
  }, [setShowWallets]);

  useEffect(() => {
    if (location.pathname.startsWith("/tickets")) {
      setActiveMenu("/tickets");
    } else {
      setActiveMenu("");
    }
  }, [location, setActiveMenu]);

  const { getPlanCompany } = usePlans();

  useEffect(() => {
    dispatch({ type: "RESET" });
    setPageNumber(1);
  }, [searchParam]);

  useEffect(() => {
    const batchUpdates = ReactDOM.unstable_batchedUpdates || ((fn) => fn());
    let cancelled = false;
    async function fetchData() {
      try {
        const companyId = user.companyId;
        if (!companyId) return;
        const planConfigs = await getPlanCompany(undefined, companyId);

        if (!planConfigs || !planConfigs.plan || cancelled) return;

        batchUpdates(() => {
          setShowCampaigns(Boolean(planConfigs.plan.useCampaigns));
          setShowOpenAi(Boolean(planConfigs.plan.useOpenAi));
          setShowSchedules(Boolean(planConfigs.plan.useSchedules));
          setShowExternalApi(Boolean(planConfigs.plan.useExternalApi));
        });
        try {
          localStorage.setItem(
            `vb_plan_flags_${companyId}`,
            JSON.stringify({
              useCampaigns: Boolean(planConfigs.plan.useCampaigns),
              useKanban: Boolean(planConfigs.plan.useKanban),
              useOpenAi: Boolean(planConfigs.plan.useOpenAi),
              useIntegrations: Boolean(planConfigs.plan.useIntegrations),
              useSchedules: Boolean(planConfigs.plan.useSchedules),
              useInternalChat: Boolean(planConfigs.plan.useInternalChat),
              useExternalApi: Boolean(planConfigs.plan.useExternalApi),
            })
          );
        } catch {
          /* ignore */
        }
      } catch (err) {
      }
    }
    fetchData();
    return () => { cancelled = true; };
  }, [user.companyId]);

  useEffect(() => {
    const delayDebounceFn = setTimeout(() => {
      fetchChats();
    }, 500);
    return () => clearTimeout(delayDebounceFn);
  }, [searchParam, pageNumber]);

  useEffect(() => {
    const socketCompanyId = resolveSocketCompanyId({ user });
    if (user.id && socketCompanyId != null && socket && typeof socket.on === 'function') {
      const onCompanyChatMainListItems = (data) => {
        if (data.action === "new-message") {
          dispatch({ type: "CHANGE_CHAT", payload: data });
        }
        if (data.action === "update") {
          dispatch({ type: "CHANGE_CHAT", payload: data });
        }
      };

      const eventName = `company-${socketCompanyId}-chat`;
      socket.on(eventName, onCompanyChatMainListItems);

      return () => {
        if (socket && typeof socket.off === 'function') {
          socket.off(eventName, onCompanyChatMainListItems);
        }
      };
    }
  }, [socket, user.id, user.companyId]);

  useEffect(() => {
    let unreadsCount = 0;
    if (chats.length > 0) {
      for (let chat of chats) {
        for (let chatUser of chat.users) {
          if (chatUser.userId === user.id) {
            unreadsCount += chatUser.unreads;
          }
        }
      }
    }
    if (unreadsCount > 0) {
      setInvisible(false);
    } else {
      setInvisible(true);
    }
  }, [chats, user.id]);

  useEffect(() => {
    const delayDebounceFn = setTimeout(() => {
      if (Array.isArray(whatsApps) && whatsApps.length > 0) {
        const offlineWhats = whatsApps.filter((whats) => {
          return (
            whats.status === "qrcode" ||
            whats.status === "PAIRING" ||
            whats.status === "DISCONNECTED" ||
            whats.status === "TIMEOUT" ||
            whats.status === "OPENING"
          );
        });
        if (offlineWhats.length > 0) {
          setConnectionWarning(true);
        } else {
          setConnectionWarning(false);
        }
      }
    }, 2000);
    return () => clearTimeout(delayDebounceFn);
  }, [whatsApps]);

  const fetchChats = async () => {
    try {
      const { data } = await api.get("/chats/", {
        params: { searchParam, pageNumber },
      });
      dispatch({ type: "LOAD_CHATS", payload: data.records });
    } catch (err) {
      toastError(err);
    }
  };

  return (
    <div
      onClick={(e) => {
        if (!drawerClose) return;
        const target = e.target;
        if (!(target instanceof Element)) return;
        // Fecha só ao navegar (link); submenus expansíveis não fecham o drawer
        if (target.closest("a")) {
          drawerClose();
        }
      }}
      className={classes.sidebarList}
    >
      {section === "main" && (() => {
        const mainItems = [
          {
            key: "start",
            visible: true,
            node: (
              <ListItemLink
                to="/"
                primary={i18n.t("mainDrawer.listItems.start")}
                icon={<AppIcon icon={Home} name="inicio" />}
                collapsed={collapsed}
              />
            ),
          },
          {
            key: "leads-sales",
            visible: true,
            node: <ListItemLink to="/leads-sales" primary={translateUi("Leads e Vendas")} icon={<AppIcon icon={CircleDollarSign} name="leads" />} collapsed={collapsed} />,
          },
          {
            key: "crm-pro",
            visible: true,
            node: <ListItemLink to="/crm-pro" primary={translateUi("CRM Pro")} icon={<AppIcon icon={Sparkles} name="crm-pro" />} collapsed={collapsed} />,
          },
          {
            key: "captacao",
            visible: true,
            node: <ListItemLink to="/captacao" primary={translateUi("Captação")} icon={<AppIcon icon={Magnet} name="captacao" />} collapsed={collapsed} />,
          },
          {
            key: "activities",
            visible: true,
            node: <ListItemLink to="/activities" primary={translateUi("Atividades")} icon={<AppIcon icon={CheckSquare} name="atividades" />} collapsed={collapsed} />,
          },
          {
            // Projetos e Atividades são a mesma coisa (decisão de 06/12/2026):
            // item de menu escondido, /projects redireciona para Atividades.
            key: "projects",
            visible: false,
            node: <ListItemLink to="/projects" primary={translateUi("Projetos")} icon={<AppIcon icon={FolderKanban} name="pasta" />} collapsed={collapsed} />,
          },
          {
            key: "schedules",
            visible: Boolean(showSchedules),
            node: (
              <ListItemLink
                to="/schedules"
                primary={i18n.t("mainDrawer.listItems.schedules")}
                icon={<AppIcon icon={Calendar} name="calendario" />}
                collapsed={collapsed}
              />
            ),
          },
          {
            key: "agendamentos-pro",
            visible: Boolean(showSchedules),
            node: (
              <ListItemLink
                to="/agendamentos-pro"
                primary={translateUi("Agendamentos Pro")}
                icon={<AppIcon icon={Calendar} name="calendario" />}
                collapsed={collapsed}
              />
            ),
          },
          {
            key: "contacts",
            visible: user.showContacts === "enabled",
            node: (
              <ListItemLink
                to="/contacts"
                primary={i18n.t("mainDrawer.listItems.contacts")}
                icon={<AppIcon icon={Contact} name="contatos" />}
                collapsed={collapsed}
              />
            ),
          },
        ].filter((it) => it.visible);

        const orderMap = new Map((mainOrder || []).map((k, idx) => [k, idx]));
        const orderedMainItems = [...mainItems].sort((a, b) => {
          const ia = orderMap.has(a.key) ? orderMap.get(a.key) : 999;
          const ib = orderMap.has(b.key) ? orderMap.get(b.key) : 999;
          return ia - ib;
        });

        const handleDropItem = (targetKey) => {
          if (!draggedKey || draggedKey === targetKey) return;
          const keys = orderedMainItems.map((it) => it.key);
          const fromIdx = keys.indexOf(draggedKey);
          const toIdx = keys.indexOf(targetKey);
          if (fromIdx === -1 || toIdx === -1) return;
          keys.splice(fromIdx, 1);
          keys.splice(toIdx, 0, draggedKey);
          setMainOrder(keys);
          setDraggedKey(null);
          try {
            localStorage.setItem(orderStorageKey, JSON.stringify(keys));
          } catch {
            /* ignore */
          }
        };

        return (
        <>
          <SidebarTooltip title={collapsed ? translateUi("Nova atividade") : ""} placement="right">
            <ButtonBase
              className={classes.sideNew}
              onClick={() => history.push("/activities")}
            >
              <span style={{ display: "inline-flex", flexShrink: 0 }}><Plus size={SIDEBAR_ICON_SIZE} strokeWidth={1.8} /></span>
              {!collapsed && <span className={classes.label}>{translateUi("Nova atividade")}</span>}
            </ButtonBase>
          </SidebarTooltip>
          {orderedMainItems.map((it) => (
            <div
              key={it.key}
              draggable
              onDragStart={() => setDraggedKey(it.key)}
              onDragOver={(e) => e.preventDefault()}
              onDrop={() => handleDropItem(it.key)}
              onDragEnd={() => setDraggedKey(null)}
              title={!collapsed ? "Arraste para reordenar" : undefined}
              style={draggedKey === it.key ? { opacity: 0.5 } : undefined}
            >
              {it.node}
            </div>
          ))}
          {mainOrder && !collapsed && (
            <button
              type="button"
              onClick={() => {
                setMainOrder(null);
                try {
                  localStorage.removeItem(orderStorageKey);
                } catch {
                  /* ignore */
                }
              }}
              style={{
                background: "none",
                border: "none",
                color: "inherit",
                opacity: 0.55,
                fontSize: 10.5,
                cursor: "pointer",
                textAlign: "left",
                padding: "2px 16px 4px",
              }}
            >
              Restaurar ordem do menu
            </button>
          )}

          <ListItemGroup
            icon={<AppIcon icon={MoreHorizontal} name="mais" />}
            primary={translateUi("Mais")}
            open={openMoreSubmenu}
            active={isMoreRouteActive && !openMoreSubmenu}
            onClick={() => setOpenMoreSubmenu((prev) => !prev)}
            collapsed={collapsed}
          />
          <Collapse in={openMoreSubmenu} timeout="auto" unmountOnExit className={classes.collapse}>
            <ListItemLink to="/leads-convertidos" primary={translateUi("Empresas")} icon={<AppIcon icon={Building2} name="empresas" />} collapsed={collapsed} submenu />
            <ListItemLink
              to="/inventory"
              primary={translateUi("Inventário")}
              icon={<AppIcon icon={Package} name="inventario" />}
              collapsed={collapsed}
              submenu
            />
            {!isFreeTrialUser(user) && (
              <ListItemLink
                to="/platform-api"
                primary={translateUi("API & MCP")}
                icon={<AppIcon icon={Webhook} name="api" />}
                collapsed={collapsed}
                submenu
              />
            )}
            {isFreeTrialUser(user) && showExternalApi && (
              <ListItemLink
                to="/api"
                primary={translateUi("API de mensagens")}
                icon={<AppIcon icon={Code} name="api" />}
                collapsed={collapsed}
                submenu
              />
            )}
          </Collapse>

          {hasHelps && (
            <ListItemLink
              to="/helps"
              primary={i18n.t("mainDrawer.listItems.helps")}
              icon={<AppIcon icon={HelpCircle} />}
              collapsed={collapsed}
            />
          )}

          <div className={classes.groupGap} aria-hidden />

          <ListItemGroup
            icon={<AppIcon icon={MessageSquare} name="atendimento" />}
            primary={translateUi("Atendimento")}
            open={openVBZappySubmenu}
            active={isTicketsRouteActive}
            onClick={handleVBZappyClick}
            collapsed={collapsed}
            count={ticketsCount}
          />
          <Collapse in={openVBZappySubmenu} timeout="auto" unmountOnExit className={classes.collapse}>
            <ListItemLink to="/conversas-pro" primary={translateUi("Conversas Pro")} icon={<AppIcon icon={LayoutDashboard} name="conversas-pro" />} collapsed={collapsed} submenu />
            <ListItemLink to="/queues" primary={translateUi("Filas & Chatbot")} icon={<AppIcon icon={GitBranch} name="filtro" />} collapsed={collapsed} submenu />
            {showCampaigns && <ListItemLink to="/campaigns" primary={translateUi("Campanhas")} icon={<AppIcon icon={Megaphone} name="alerta" />} collapsed={collapsed} submenu />}
            <ListItemLink to="/quick-messages" primary={translateUi("Respostas Rápidas")} icon={<AppIcon icon={Zap} name="atualizar" />} collapsed={collapsed} submenu />
            <ListItemLink to="/whatsapp-dashboard" primary={translateUi("Dashboard")} icon={<AppIcon icon={LayoutDashboard} name="percentual" />} collapsed={collapsed} submenu />
          </Collapse>

          <ListItemLink to="/email" primary={translateUi("Email")} icon={<AppIcon icon={Mail} name="email" />} collapsed={collapsed} />
          <ListItemLink to="/chats" primary={translateUi("Chat Interno")} icon={<AppIcon icon={MessageSquare} name="atendimento" />} collapsed={collapsed} />

          <div className={classes.groupGap} aria-hidden />

          {(showOpenAi || user.profile !== "user") && (
            <ListItemLink to="/prompts" primary={translateUi("Agente IA")} icon={<AppIcon icon={Bot} name="agente" />} collapsed={collapsed} />
          )}

          <ListItemLink
            to="/connections"
            primary={translateUi("Integrações")}
            icon={<AppIcon icon={Plug} name="integracoes" />}
            collapsed={collapsed}
          />
          <ListItemLink
            to="/instancias-pro"
            primary={translateUi("Instâncias Pro")}
            icon={<AppIcon icon={Plug} name="integracoes" />}
            collapsed={collapsed}
          />

          {user.showFlow === "enabled" && (
            <ListItemLink to="/flowbuilders" primary={translateUi("Automações")} icon={<AppIcon icon={Workflow} name="automacoes" />} collapsed={collapsed} />
          )}

          {isInternalAutomationUser(user) && (
            <ListItemLink to="/automacao-interna" primary={translateUi("Automação Interna")} icon={<AppIcon icon={Zap} name="automacoes" />} collapsed={collapsed} />
          )}

          {/* Estação Vértice: removida do menu do CRM em 06/12/2026 — continua
              em programa separado (gestao.grupoverticecompany.com.br); nenhum
              dado foi apagado, apenas deixou de ser exibida aqui. */}

          {onOpenBrainAi && (
            <SidebarTooltip title={collapsed ? "Brain.AI" : ""} placement="right">
              <ButtonBase className={classes.sideBrain} onClick={onOpenBrainAi}>
                <span className={classes.iconSlot}><AppIcon icon={Sparkles} name="agente" size={SIDEBAR_ICON_SIZE} strokeWidth={1.8} /></span>
                {!collapsed && <span className={classes.label}>Brain.AI</span>}
              </ButtonBase>
            </SidebarTooltip>
          )}

          <div className={classes.groupGap} aria-hidden />

          <ListItemLink to="/financeiro-pro" primary={translateUi("Financeiro")} icon={<AppIcon icon={CircleDollarSign} name="leads" />} collapsed={collapsed} />
          {(user.profile === "admin" || user.super) && (
            <ListItemLink to="/billing-wl" primary={translateUi("Billing WL")} icon={<AppIcon icon={CircleDollarSign} name="leads" />} collapsed={collapsed} />
          )}
          <ListItemLink to="/plataforma" primary={translateUi("Plataforma")} icon={<AppIcon icon={Webhook} name="api" />} collapsed={collapsed} />

          <ListItemLink to="/settings" primary={translateUi("Configurações")} icon={<AppIcon icon={Settings} name="config" />} collapsed={collapsed} />
        </>
        );
      })()}
    </div>
  );
};

export default MainListItems;
