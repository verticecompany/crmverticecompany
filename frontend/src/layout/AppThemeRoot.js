import React, { useState, useEffect, useMemo, useContext, useRef } from "react";
import ReactDOM from "react-dom";
import api from "../services/api";
import "react-toastify/dist/ReactToastify.css";
import { QueryClient, QueryClientProvider } from "react-query";
import { ptBR } from "@material-ui/core/locale";
import {
  createTheme,
  ThemeProvider,
  useTheme,
} from "@material-ui/core/styles";
import {
  ThemeProvider as MuiV5ThemeProvider,
  createTheme as createMuiV5Theme,
} from "@mui/material/styles";
import { useMediaQuery } from "@material-ui/core";
import ColorModeContext from "./themeContext";
import { ActiveMenuProvider } from "../context/ActiveMenuContext";
import { PageTitleProvider } from "../context/PageTitleContext";
import Favicon from "react-favicon";
import { getBackendUrl, resolvePublicUploadUrl } from "../config";
import { AuthContext } from "../context/Auth/AuthContext";
import { DEFAULT_LOGO_DARK, DEFAULT_LOGO_LIGHT, OFFICIAL_LOGO } from "../constants/defaultLogos";
import defaultLogoFavicon from "../assets/favicon.ico";
import useSettings from "../hooks/useSettings";
import {
  getContrastTextForBackground,
  getSidebarContrast,
} from "../utils/colorContrast";

import { buildChartPalette } from "../utils/chartColors";

import "../styles/animations.css";
import { PREMIUM_FONT_FAMILY, DISPLAY_FONT_FAMILY } from "../constants/typography";
import { getUiTokens, getUiCssVariables } from "../styles/uiTokens";

const defaultLogoLight = DEFAULT_LOGO_LIGHT;
const defaultLogoDark = DEFAULT_LOGO_DARK;

const batchUpdates = ReactDOM.unstable_batchedUpdates || ((fn) => fn());

const queryClient = new QueryClient();

/**
 * Componentes @mui/material leem o tema do ThemeProvider v5.
 * Sem esta ponte, `sx` e tokens como `text.secondary` caem no tema padrão (visual “cru”).
 */
const MuiV5ThemeBridge = ({ children }) => {
  const t = useTheme();
  const v5Theme = useMemo(() => {
    const p = t.palette;
    return createMuiV5Theme({
      palette: {
        mode: p.type === "dark" ? "dark" : "light",
        primary: { ...p.primary },
        secondary: { ...p.secondary },
        error: { ...p.error },
        background: { ...p.background },
        text: { ...p.text },
        divider: p.divider,
      },
      typography: t.typography,
      shape: t.shape,
    });
  }, [t]);
  return (
    <MuiV5ThemeProvider theme={v5Theme}>{children}</MuiV5ThemeProvider>
  );
};

const isValidHex = (color) => {
  return /^#([A-Fa-f0-9]{6}|[A-Fa-f0-9]{3}|[A-Fa-f0-9]{8})$/.test(color);
};

/** Fundos neutros — identidade Vértice (azul, nunca preto puro). */
const LIGHT_BG_DEFAULT = "#FFFFFF";
const LIGHT_BG_PAPER = "#ffffff";
/** Seção alternada (claro) */
const LIGHT_BG_ALT = "#F4F6FB";
/** Modo escuro: azul-marinho profundo (shell do CRM). */
const DARK_BG_DEFAULT = "#121A2E";
const DARK_BG_PAPER = "#1B2A4A";
const DARK_BG_ELEVATED = "#223560";
/** Cards de KPI / quadros no escuro */
const DARK_DASHBOARD_CARD = "#1B2A4A";
/** Topbar padrão modo escuro */
const DARK_TOPBAR_DEFAULT = "#121A2E";
/** Painel do menu lateral desktop quando a empresa não definiu cor própria. */
const SIDEBAR_PANEL_LIGHT = "#121A2E";
const SIDEBAR_PANEL_DARK = "#121A2E";
/** Identidade Vértice */
const BRAND_PRIMARY = "#1B2A4A";
const BRAND_PRIMARY_DARK = "#121A2E";
const BRAND_ACCENT = "#2F4A85";
const BRAND_SOFT = "#7F96C9";
const LINE_COLOR_LIGHT = "rgba(18,26,46,.14)";
const LINE_COLOR_DARK = "rgba(255,255,255,.18)";
const TEXT_LIGHT = "#121A2E";
const TEXT_SUPPORT_LIGHT = "rgba(18,26,46,.62)";

const AppThemeRoot = ({ children }) => {
  const { user, isAuth } = useContext(AuthContext);
  const [locale, setLocale] = useState();

  const getSafeColor = (color) => {
    if (color && isValidHex(color)) return color;
    return BRAND_PRIMARY;
  };

  const appColorLocalStorage = getSafeColor(
    localStorage.getItem("primaryColorLight") ||
    localStorage.getItem("primaryColorDark")
  );
  const btnLightStored = localStorage.getItem("buttonPrimaryColorLight");
  const btnDarkStored = localStorage.getItem("buttonPrimaryColorDark");
  const btnSecLightStored = localStorage.getItem("buttonSecondaryColorLight");
  const btnSecDarkStored = localStorage.getItem("buttonSecondaryColorDark");
  const appNameLocalStorage = localStorage.getItem("appName") || "";
  const prefersDarkMode = useMediaQuery("(prefers-color-scheme: dark)");
  const preferredTheme = window.localStorage.getItem("preferredTheme");
  const [mode, setMode] = useState(
    preferredTheme ? preferredTheme : prefersDarkMode ? "dark" : "light"
  );
  const [primaryColorLight, setPrimaryColorLight] =
    useState(appColorLocalStorage);
  const [primaryColorDark, setPrimaryColorDark] =
    useState(appColorLocalStorage);
  const [buttonPrimaryColorLight, setButtonPrimaryColorLight] = useState(
    btnLightStored && isValidHex(btnLightStored) ? btnLightStored : ""
  );
  const [buttonPrimaryColorDark, setButtonPrimaryColorDark] = useState(
    btnDarkStored && isValidHex(btnDarkStored) ? btnDarkStored : ""
  );
  const btnTextLightStored = localStorage.getItem("buttonPrimaryTextColorLight");
  const btnTextDarkStored = localStorage.getItem("buttonPrimaryTextColorDark");
  const [buttonPrimaryTextColorLight, setButtonPrimaryTextColorLight] = useState(
    btnTextLightStored && isValidHex(btnTextLightStored) ? btnTextLightStored : ""
  );
  const [buttonPrimaryTextColorDark, setButtonPrimaryTextColorDark] = useState(
    btnTextDarkStored && isValidHex(btnTextDarkStored) ? btnTextDarkStored : ""
  );
  const [buttonSecondaryColorLight, setButtonSecondaryColorLight] = useState(
    btnSecLightStored && isValidHex(btnSecLightStored) ? btnSecLightStored : ""
  );
  const [buttonSecondaryColorDark, setButtonSecondaryColorDark] = useState(
    btnSecDarkStored && isValidHex(btnSecDarkStored) ? btnSecDarkStored : ""
  );
  const [topbarColorLight, setTopbarColorLight] = useState(
    () => localStorage.getItem("topbarColorLight") || ""
  );
  const [topbarColorDark, setTopbarColorDark] = useState(
    () => localStorage.getItem("topbarColorDark") || ""
  );
  const [sidebarColorLight, setSidebarColorLight] = useState(
    () => localStorage.getItem("sidebarColorLight") || ""
  );
  const [sidebarColorDark, setSidebarColorDark] = useState(
    () => localStorage.getItem("sidebarColorDark") || ""
  );
  const [chartColorLight, setChartColorLight] = useState(
    () => localStorage.getItem("chartColorLight") || ""
  );
  const [chartColorDark, setChartColorDark] = useState(
    () => localStorage.getItem("chartColorDark") || ""
  );
  const [appLogoLight, setAppLogoLight] = useState(defaultLogoLight);
  const [appLogoDark, setAppLogoDark] = useState(defaultLogoDark);
  const [appLogoFavicon, setAppLogoFavicon] = useState(defaultLogoFavicon);
  const [appLogoTickets, setAppLogoTickets] = useState("");
  const [appName, setAppName] = useState(appNameLocalStorage);
  const { getPublicSetting } = useSettings();
  const getPublicSettingRef = useRef(getPublicSetting);
  getPublicSettingRef.current = getPublicSetting;

  const colorModeActions = useMemo(
    () => ({
      toggleColorMode: () => {
        setMode((prevMode) => {
          const newMode = prevMode === "light" ? "dark" : "light";
          window.localStorage.setItem("preferredTheme", newMode);
          return newMode;
        });
      },
      setPrimaryColorLight,
      setPrimaryColorDark,
      setButtonPrimaryColorLight,
      setButtonPrimaryColorDark,
      setButtonPrimaryTextColorLight,
      setButtonPrimaryTextColorDark,
      setButtonSecondaryColorLight,
      setButtonSecondaryColorDark,
      setTopbarColorLight,
      setTopbarColorDark,
      setSidebarColorLight,
      setSidebarColorDark,
      setChartColorLight,
      setChartColorDark,
      setAppLogoLight,
      setAppLogoDark,
      setAppLogoFavicon,
      setAppLogoTickets,
      setAppName,
    }),
    []
  );

  const colorModeDataRef = useRef({
    appLogoLight, appLogoDark, appLogoFavicon, appLogoTickets, appName, mode,
  });
  colorModeDataRef.current = {
    appLogoLight, appLogoDark, appLogoFavicon, appLogoTickets, appName, mode,
  };

  const colorMode = useMemo(
    () => ({
      ...colorModeActions,
      appLogoLight,
      appLogoDark,
      appLogoFavicon,
      appLogoTickets,
      appName,
      mode,
    }),
    [colorModeActions, appLogoLight, appLogoDark, appLogoFavicon, appLogoTickets, appName, mode]
  );

  const theme = useMemo(() => {
    const brandLight = getSafeColor(primaryColorLight);
    const brandDark = getSafeColor(primaryColorDark);

    /** Topbar: whitelabel ou fallback da marca — a primária do sistema DEVE ser a mesma cor. */
    const topbarLightEff =
      topbarColorLight && isValidHex(topbarColorLight)
        ? getSafeColor(topbarColorLight)
        : brandLight;
    const topbarDarkEff =
      topbarColorDark && isValidHex(topbarColorDark)
        ? getSafeColor(topbarColorDark)
        : DARK_TOPBAR_DEFAULT;

    /** Primária única (botões, links, foco, progresso) = cor efetiva da top bar */
    const systemPrimaryLight = topbarLightEff;
    const systemPrimaryDark = topbarDarkEff;

    const navbarAccentLight = getContrastTextForBackground(topbarLightEff);
    const navbarAccentDark = getContrastTextForBackground(topbarDarkEff);
    const navbarAccent =
      mode === "light" ? navbarAccentLight : navbarAccentDark;

    /** Abas e destaques de página: mesma primária da top bar (design system único). */
    const pageTabsAccent =
      mode === "light" ? systemPrimaryLight : "#ffffff";
    const sidebarLightEff =
      sidebarColorLight && isValidHex(sidebarColorLight)
        ? getSafeColor(sidebarColorLight)
        : LIGHT_BG_PAPER;
    const sidebarDarkEff =
      sidebarColorDark && isValidHex(sidebarColorDark)
        ? getSafeColor(sidebarColorDark)
        : DARK_BG_DEFAULT;

    const chartPalette = buildChartPalette(
      mode === "light" ? chartColorLight : chartColorDark,
      mode === "light" ? systemPrimaryLight : systemPrimaryDark
    );

    const currentSidebarCustom =
      mode === "light" ? sidebarColorLight : sidebarColorDark;
    const sidebarPanelBg =
      currentSidebarCustom && isValidHex(currentSidebarCustom)
        ? currentSidebarCustom
        : mode === "light"
          ? SIDEBAR_PANEL_LIGHT
          : SIDEBAR_PANEL_DARK;
    const sidebarCx = getSidebarContrast(sidebarPanelBg);

    const primaryButtonBgLight =
      buttonPrimaryColorLight && isValidHex(buttonPrimaryColorLight)
        ? buttonPrimaryColorLight
        : brandLight;
    const primaryButtonBgDark =
      buttonPrimaryColorDark && isValidHex(buttonPrimaryColorDark)
        ? buttonPrimaryColorDark
        : BRAND_PRIMARY;

    const primaryButtonTextLight =
      buttonPrimaryTextColorLight && isValidHex(buttonPrimaryTextColorLight)
        ? buttonPrimaryTextColorLight
        : getContrastTextForBackground(primaryButtonBgLight);
    const primaryButtonTextDark =
      buttonPrimaryTextColorDark && isValidHex(buttonPrimaryTextColorDark)
        ? buttonPrimaryTextColorDark
        : getContrastTextForBackground(primaryButtonBgDark);

    const ui = getUiTokens(mode);

    return createTheme(
        {
          /** Tokens de borda, estados, raios e espaçamentos (styles/uiTokens). */
          ui,
          // Scrollbar styles melhorados mas usando cores do tema
          scrollbarStyles: {
            "&::-webkit-scrollbar": {
              width: "8px",
              height: "8px",
            },
            "&::-webkit-scrollbar-thumb": {
              boxShadow: "inset 0 0 6px rgba(0, 0, 0, 0.3)",
              backgroundColor:
                mode === "light" ? systemPrimaryLight : systemPrimaryDark,
              borderRadius: "4px",
            },
            "&::-webkit-scrollbar-track": {
              backgroundColor:
                mode === "light" ? LIGHT_BG_DEFAULT : DARK_BG_ELEVATED,
              borderRadius: "4px",
            },
          },

          scrollbarStylesSoft: {
            scrollbarWidth: "thin",
            scrollbarColor: `${mode === "light" ? "#BDBDBD" : "#888888"} ${mode === "light" ? "transparent" : "rgba(255,255,255,0.04)"}`,
            "&::-webkit-scrollbar": {
              width: "6px",
              height: "6px",
            },
            "&::-webkit-scrollbar-thumb": {
              backgroundColor: mode === "light" ? "#E0E0E0" : "rgba(255,255,255,0.4)",
              borderRadius: "3px",
              "&:hover": {
                backgroundColor: mode === "light" ? "#BDBDBD" : "#8a8a8a",
              }
            },
            "&::-webkit-scrollbar-track": {
              backgroundColor: mode === "light" ? "transparent" : "rgba(255,255,255,0.04)",
            },
          },

          palette: {
            type: mode,
            background:
              mode === "light"
                ? { default: LIGHT_BG_DEFAULT, paper: LIGHT_BG_PAPER }
                : { default: DARK_BG_DEFAULT, paper: DARK_BG_PAPER },
            text:
              mode === "light"
                ? {
                    primary: TEXT_LIGHT,
                    secondary: "rgba(0, 0, 0, 0.6)",
                    disabled: "rgba(0, 0, 0, 0.38)",
                  }
                : {
                    primary: "#ffffff",
                    secondary: "#e5e5e5",
                    disabled: "rgba(255, 255, 255, 0.38)",
                  },
            divider: ui.border,
            primary: {
              main: mode === "light" ? systemPrimaryLight : systemPrimaryDark,
              light: mode === "light"
                ? `${systemPrimaryLight}80`
                : `${systemPrimaryDark}80`,
              dark: mode === "light"
                ? `${systemPrimaryLight}CC`
                : `${systemPrimaryDark}CC`,
              contrastText: "#ffffff",
            },
            secondary: {
              main: mode === "light" ? BRAND_SOFT : "#A9BBE0",
              contrastText: "#ffffff",
            },
            error: {
              main: mode === "light" ? "#C97B7B" : "#D98C8C",
              contrastText: "#ffffff",
            },
            textPrimary:
              mode === "light" ? systemPrimaryLight : "#ffffff",
            borderPrimary:
              mode === "light" ? systemPrimaryLight : "rgba(255, 255, 255, 0.35)",
            dark: { main: mode === "light" ? "#333333" : "#F3F3F3" },
            light: { main: mode === "light" ? "#F3F3F3" : "#333333" },
            fontColor: mode === "light" ? systemPrimaryLight : "#ffffff",
            tabHeaderBackground:
              mode === "light" ? "#EEE" : DARK_BG_DEFAULT,
            optionsBackground:
              mode === "light" ? "#fafafa" : DARK_BG_PAPER,
            fancyBackground:
              mode === "light" ? "#fafafa" : DARK_BG_DEFAULT,
            total: mode === "light" ? "#fff" : DARK_BG_DEFAULT,
            messageIcons: mode === "light" ? "grey" : "#F3F3F3",
            inputBackground:
              mode === "light" ? "#FFFFFF" : DARK_BG_ELEVATED,
            barraSuperior:
              mode === "light" ? topbarLightEff : topbarDarkEff,
            sidebarMenuBackground:
              mode === "light" ? sidebarLightEff : sidebarDarkEff,
            /** Painel flutuante do menu lateral desktop (azul da marca ou cor da identidade visual). */
            sidebarPanelBackground: sidebarPanelBg,
            /** Menu lateral: textos sempre legíveis; ícones seguem botões. */
            sidebarMenuTextPrimary: sidebarCx.isDark
              ? sidebarCx.textPrimary
              : mode === "light"
                ? TEXT_LIGHT
                : "rgba(255, 255, 255, 0.92)",
            sidebarMenuTextSecondary: sidebarCx.isDark
              ? sidebarCx.textSecondary
              : mode === "light"
                ? "rgba(0, 0, 0, 0.55)"
                : "rgba(255, 255, 255, 0.65)",
            sidebarMenuIcon: sidebarCx.isDark
              ? sidebarCx.icon
              : mode === "light"
                ? systemPrimaryLight
                : systemPrimaryDark,
            sidebarMenuItemHoverBg: sidebarCx.hoverBg,
            sidebarMenuItemActiveBg: sidebarCx.activeBg,
            sidebarMenuHoverAccent:
              sidebarCx.isDark
                ? "#ffffff"
                : mode === "light"
                  ? systemPrimaryLight
                  : systemPrimaryDark,
            /** Menu lateral com fundo escuro (cor custom) → logo branca */
            sidebarMenuIsDarkLogo: sidebarCx.isDark,
            chart: chartPalette,
            /** Navbar secundária, faixa de filtros e cabeçalho Activities — alinhado ao menu lateral no escuro */
            chromeSurface:
              mode === "light" ? LIGHT_BG_PAPER : DARK_BG_DEFAULT,
            /** Área dos dashboards: seção alternada no claro, cartões no escuro */
            dashboardCanvas:
              mode === "light" ? LIGHT_BG_ALT : DARK_BG_PAPER,
            dashboardCard:
              mode === "light" ? LIGHT_BG_PAPER : DARK_DASHBOARD_CARD,
            /** Listagens em tela cheia: no escuro = cinza shell (#1e1e1e), não paper preto */
            listScrollArea:
              mode === "light" ? LIGHT_BG_PAPER : DARK_BG_DEFAULT,
          },

          typography: {
            fontFamily: PREMIUM_FONT_FAMILY,
            fontWeightLight: 300,
            fontWeightRegular: 400,
            fontWeightMedium: 500,
            fontSize: 13,
            body1: {
              fontFamily: PREMIUM_FONT_FAMILY,
              fontWeight: 400,
              fontSize: "0.875rem",
              lineHeight: 1.5,
              letterSpacing: "-0.005em",
            },
            body2: {
              fontFamily: PREMIUM_FONT_FAMILY,
              fontWeight: 400,
              fontSize: "0.8125rem",
              lineHeight: 1.45,
            },
            h1: {
              fontFamily: DISPLAY_FONT_FAMILY,
              fontWeight: 700,
              fontSize: "2.25rem",
              letterSpacing: "-0.04em",
              lineHeight: 1.05,
            },
            h2: {
              fontFamily: DISPLAY_FONT_FAMILY,
              fontWeight: 500,
              fontSize: "1.75rem",
              letterSpacing: "-0.035em",
              lineHeight: 1.1,
            },
            h3: {
              fontFamily: DISPLAY_FONT_FAMILY,
              fontWeight: 500,
              fontSize: "1.375rem",
              letterSpacing: "-0.03em",
              lineHeight: 1.1,
            },
            h4: {
              fontFamily: DISPLAY_FONT_FAMILY,
              fontWeight: 500,
              fontSize: "1.125rem",
              letterSpacing: "-0.028em",
              lineHeight: 1.15,
            },
            h5: {
              fontFamily: DISPLAY_FONT_FAMILY,
              fontWeight: 500,
              fontSize: "1rem",
              letterSpacing: "-0.026em",
            },
            h6: {
              fontFamily: DISPLAY_FONT_FAMILY,
              fontWeight: 500,
              fontSize: "0.9375rem",
              letterSpacing: "-0.025em",
            },
            button: {
              fontFamily: PREMIUM_FONT_FAMILY,
              fontWeight: 700,
              fontSize: "0.75rem",
              textTransform: "uppercase",
              letterSpacing: "0.1em",
            },
            caption: {
              fontFamily: PREMIUM_FONT_FAMILY,
              fontSize: "0.6875rem",
              fontWeight: 500,
              letterSpacing: "0.1em",
              textTransform: "uppercase",
              color: mode === "light" ? TEXT_SUPPORT_LIGHT : "rgba(255,255,255,.62)",
            },
            subtitle1: {
              fontFamily: PREMIUM_FONT_FAMILY,
              fontSize: "0.875rem",
              fontWeight: 500,
              letterSpacing: "-0.005em",
            },
            subtitle2: {
              fontFamily: PREMIUM_FONT_FAMILY,
              fontSize: "0.8125rem",
              fontWeight: 500,
            },
          },

          shape: {
            borderRadius: 8,
          },
          overrides: {
            MuiCssBaseline: {
              "@global": {
                ":root": getUiCssVariables(mode),
                body: {
                  backgroundColor:
                    mode === "light" ? LIGHT_BG_DEFAULT : DARK_BG_DEFAULT,
                  color:
                    mode === "light"
                      ? TEXT_LIGHT
                      : "#ffffff",
                  overflowX: "hidden",
                  overflowY: "hidden",
                  fontFamily: PREMIUM_FONT_FAMILY,
                  fontWeight: 400,
                },
                // Labels e bordas em Modais (Drawer/Dialog)
                ".MuiDrawer-paper .MuiFormLabel-root, .MuiDialog-paper .MuiFormLabel-root, .MuiDrawer-paper .MuiInputLabel-root, .MuiDialog-paper .MuiInputLabel-root": {
                  color: mode === "light" ? "#000" : "#e4e4e7",
                  fontWeight: 400,
                  textTransform: "none",
                  fontSize: "13px"
                },
                ".MuiDrawer-paper .MuiOutlinedInput-root .MuiOutlinedInput-notchedOutline, .MuiDialog-paper .MuiOutlinedInput-root .MuiOutlinedInput-notchedOutline": {
                  borderColor:
                    mode === "light" ? "#E5E7EB" : "rgba(255, 255, 255, 0.12)",
                  borderWidth: "1px"
                },
                ".MuiDrawer-paper .MuiOutlinedInput-root.Mui-focused .MuiOutlinedInput-notchedOutline, .MuiDialog-paper .MuiOutlinedInput-root.Mui-focused .MuiOutlinedInput-notchedOutline": {
                  borderColor:
                    mode === "light" ? "#E5E7EB" : "rgba(255, 255, 255, 0.12)",
                  borderWidth: "1px",
                  boxShadow: "none"
                },
                ".MuiDrawer-paper .MuiOutlinedInput-root:hover .MuiOutlinedInput-notchedOutline, .MuiDialog-paper .MuiOutlinedInput-root:hover .MuiOutlinedInput-notchedOutline": {
                  borderColor:
                    mode === "light" ? "#E5E7EB" : "rgba(255, 255, 255, 0.16)"
                },
                ".MuiDrawer-paper .MuiSelect-root, .MuiDialog-paper .MuiSelect-root, .MuiDrawer-paper .MuiInputBase-input, .MuiDialog-paper .MuiInputBase-input": {
                  color: mode === "light" ? TEXT_LIGHT : "#f4f4f5"
                },
                ".MuiDrawer-paper .MuiFormHelperText-root, .MuiDialog-paper .MuiFormHelperText-root": {
                  color: mode === "light" ? "rgba(0, 0, 0, 0.6)" : "rgba(255, 255, 255, 0.65)"
                },
                ".MuiDrawer-root > .MuiBackdrop-root": {
                  backgroundColor: 'rgba(18, 26, 46, 0.6)',
                  backdropFilter: 'blur(3px)',
                },
                ".MuiDialog-root > .MuiBackdrop-root": {
                  backgroundColor: 'rgba(18, 26, 46, 0.6)',
                  backdropFilter: 'blur(3px)',
                },
                ".MuiDrawer-paper *, .MuiDialog-paper *, .MuiPopover-paper *": {
                  scrollbarWidth: "thin",
                  scrollbarColor: mode === "light" ? "#BDBDBD transparent" : "rgba(255,255,255,0.4) rgba(255,255,255,0.04)",
                },
                ".MuiDrawer-paper *::-webkit-scrollbar, .MuiDialog-paper *::-webkit-scrollbar, .MuiPopover-paper *::-webkit-scrollbar": {
                  width: 6,
                  height: 6,
                },
                ".MuiDrawer-paper *::-webkit-scrollbar-thumb, .MuiDialog-paper *::-webkit-scrollbar-thumb, .MuiPopover-paper *::-webkit-scrollbar-thumb": {
                  backgroundColor: mode === "light" ? "#d1d5db" : "rgba(255,255,255,0.4)",
                  borderRadius: 3,
                },
                ".MuiDrawer-paper *::-webkit-scrollbar-thumb:hover, .MuiDialog-paper *::-webkit-scrollbar-thumb:hover, .MuiPopover-paper *::-webkit-scrollbar-thumb:hover": {
                  backgroundColor: mode === "light" ? "#BDBDBD" : "#8a8a8a",
                },
                ".MuiDrawer-paper *::-webkit-scrollbar-track, .MuiDialog-paper *::-webkit-scrollbar-track, .MuiPopover-paper *::-webkit-scrollbar-track": {
                  backgroundColor: mode === "light" ? "transparent" : "rgba(255,255,255,0.04)",
                },
                ...(mode === "dark"
                  ? {
                      "input:not([type='checkbox']):not([type='radio']), textarea, select": {
                        color: "#f4f4f5",
                      },
                      "input::placeholder, textarea::placeholder": {
                        color: "rgba(255, 255, 255, 0.72)",
                        opacity: 1,
                      },
                    }
                  : {}),
              },
            },
            // Botões — identidade Vértice: pílula, caixa alta, peso 700
            MuiButton: {
              root: {
                borderRadius: 999,
                textTransform: "uppercase",
                fontWeight: 700,
                fontSize: "0.75rem",
                minHeight: 32,
                padding: "10px 22px",
                letterSpacing: "0.08em",
                transition:
                  "background-color .25s ease, border-color .25s ease, color .25s ease",
                boxShadow: "none",
              },
              contained: {
                boxShadow: "none",
                backgroundColor:
                  mode === "dark" ? DARK_BG_ELEVATED : undefined,
                color: mode === "dark" ? "#ffffff" : undefined,
                "&:hover": {
                  boxShadow: "none",
                  backgroundColor: mode === "dark" ? BRAND_ACCENT : undefined,
                },
              },
              containedPrimary: {
                backgroundColor:
                  mode === "light" ? primaryButtonBgLight : primaryButtonBgDark,
                color:
                  mode === "light" ? primaryButtonTextLight : primaryButtonTextDark,
                border: `1px solid ${
                  mode === "light" ? primaryButtonBgLight : primaryButtonBgDark
                }`,
                "&:hover": {
                  boxShadow: "none",
                  backgroundColor: mode === "light" ? "#ffffff" : DARK_BG_DEFAULT,
                  color:
                    mode === "light"
                      ? primaryButtonBgLight
                      : "#ffffff",
                },
              },
              outlined: {
                borderWidth: 1,
                borderColor: mode === "light" ? LINE_COLOR_LIGHT : LINE_COLOR_DARK,
                "&:hover": {
                  borderColor: mode === "light" ? BRAND_ACCENT : "#ffffff",
                  backgroundColor: "transparent",
                },
              },
              sizeSmall: {
                minHeight: 26,
                fontSize: "0.6875rem",
                padding: "6px 14px",
                letterSpacing: "0.06em",
              },
              outlinedPrimary: {
                color: mode === "dark" ? "#ffffff" : BRAND_ACCENT,
                borderColor: mode === "dark" ? "rgba(255, 255, 255, 0.4)" : BRAND_ACCENT,
                "&:hover": {
                  borderColor: mode === "dark" ? "#ffffff" : BRAND_ACCENT,
                  backgroundColor:
                    mode === "dark" ? "rgba(255, 255, 255, 0.06)" : "rgba(47,74,133,0.06)",
                },
              },
              textPrimary: {
                color: mode === "dark" ? "#ffffff" : BRAND_ACCENT,
                textTransform: "none",
                letterSpacing: "normal",
                fontWeight: 500,
              },
            },
          
            // ✅ VOLTAR: Papers com largura total
            MuiPaper: {
              root: {
                backgroundImage: "none",
                marginLeft: 0,
                marginRight: 0,
                width: "100%",
              },
              rounded: {
                borderRadius: 10,
              },
              elevation1: {
                boxShadow: "0 1px 2px rgba(15, 23, 42, 0.04)",
              },
              elevation2: {
                boxShadow: "0 1px 3px rgba(15, 23, 42, 0.06)",
              },
              elevation3: {
                boxShadow: "0 2px 8px rgba(15, 23, 42, 0.08)",
              },
            },
            MuiCard: {
              root: {
                borderRadius: 10,
                boxShadow: "0 1px 2px rgba(15, 23, 42, 0.04)",
                border: `1px solid ${ui.border}`,
              },
            },

            // ⭐ ADICIONAR: Proteção específica para menus
            MuiMenu: {
              paper: {
                width: 'auto !important',
                maxWidth: '300px !important',
                minWidth: '180px !important',
                scrollbarWidth: "thin",
                scrollbarColor: mode === "light" ? "#BDBDBD transparent" : "rgba(255,255,255,0.4) rgba(255,255,255,0.04)",
                "&::-webkit-scrollbar": { width: 6, height: 6 },
                "&::-webkit-scrollbar-thumb": {
                  backgroundColor: mode === "light" ? "#d1d5db" : "rgba(255,255,255,0.4)",
                  borderRadius: 3,
                },
                "&::-webkit-scrollbar-track": {
                  backgroundColor: mode === "light" ? "transparent" : "rgba(255,255,255,0.04)",
                },
              }
            },

            MuiPopover: {
              paper: {
                width: 'auto !important',
                maxWidth: '300px !important',
                minWidth: 'auto !important',
                scrollbarWidth: "thin",
                scrollbarColor: mode === "light" ? "#BDBDBD transparent" : "rgba(255,255,255,0.4) rgba(255,255,255,0.04)",
                "&::-webkit-scrollbar": { width: 6, height: 6 },
                "&::-webkit-scrollbar-thumb": {
                  backgroundColor: mode === "light" ? "#d1d5db" : "rgba(255,255,255,0.4)",
                  borderRadius: 3,
                },
                "&::-webkit-scrollbar-track": {
                  backgroundColor: mode === "light" ? "transparent" : "rgba(255,255,255,0.04)",
                },
              }
            },

            MuiMenuItem: {
              root: {
                color: mode === "light" ? TEXT_LIGHT : "#f4f4f5",
              },
            },
            MuiInputLabel: {
              root: {
                color: mode === "light" ? TEXT_SUPPORT_LIGHT : "rgba(255, 255, 255, 0.78)",
                fontSize: "0.6875rem",
                textTransform: "uppercase",
                letterSpacing: "0.08em",
                fontWeight: 500,
                "&.Mui-focused": {
                  color: mode === "light" ? BRAND_ACCENT : "rgba(255, 255, 255, 0.9)",
                },
              },
              outlined: {
                transform: "translate(0, -14px) scale(0.92)",
                "&.MuiInputLabel-shrink": {
                  transform: "translate(0, -14px) scale(0.92)",
                },
              },
            },
            MuiFormLabel: {
              root: {
                color: mode === "light" ? TEXT_SUPPORT_LIGHT : "rgba(255, 255, 255, 0.78)",
                fontSize: "0.6875rem",
                textTransform: "uppercase",
                letterSpacing: "0.08em",
                fontWeight: 500,
              },
            },
            MuiInputBase: {
              root: {
                color: mode === "dark" ? "#f4f4f5" : undefined,
              },
              input: {
                "&::placeholder": {
                  color: mode === "dark" ? "rgba(255, 255, 255, 0.72)" : undefined,
                  opacity: 1,
                },
                "&::-webkit-input-placeholder": {
                  color: mode === "dark" ? "rgba(255, 255, 255, 0.72)" : undefined,
                  opacity: 1,
                },
              },
            },

            // Campos de formulário — sem caixa, só linha embaixo (identidade Vértice)
            MuiOutlinedInput: {
              root: {
                borderRadius: 0,
                fontSize: "0.875rem",
                fontFamily: PREMIUM_FONT_FAMILY,
                "& .MuiOutlinedInput-notchedOutline": {
                  border: "none",
                  borderBottom: `1px solid ${
                    mode === "light" ? LINE_COLOR_LIGHT : LINE_COLOR_DARK
                  }`,
                  borderRadius: 0,
                },
                "&.Mui-focused .MuiOutlinedInput-notchedOutline": {
                  border: "none",
                  borderBottom: `2px solid ${
                    mode === "light" ? BRAND_ACCENT : "#ffffff"
                  }`,
                  boxShadow: "none",
                },
                "&:hover .MuiOutlinedInput-notchedOutline": {
                  border: "none",
                  borderBottom: `1px solid ${
                    mode === "light" ? BRAND_ACCENT : "rgba(255,255,255,.4)"
                  }`,
                },
                outline: "none",
              },
            },
            MuiTextField: {
              root: {
                '& .MuiOutlinedInput-root': {
                  borderRadius: 0,
                  transition: 'all 0.3s ease',
                  outline: 'none',
                  '&:hover': {
                    '& .MuiOutlinedInput-notchedOutline': {
                      border: "none",
                      borderBottom: `1px solid ${mode === "light" ? BRAND_ACCENT : "rgba(255,255,255,.4)"}`,
                    }
                  },
                  '&.Mui-focused': {
                    outline: 'none',
                    '& .MuiOutlinedInput-notchedOutline': {
                      border: "none",
                      borderBottom: `2px solid ${mode === "light" ? BRAND_ACCENT : "#ffffff"}`,
                      boxShadow: 'none',
                    }
                  }
                }
              }
            },

            // Tabs — rótulo pequeno: caixa alta, letter-spacing .1em
            MuiTab: {
              root: {
                textTransform: 'uppercase',
                fontWeight: 500,
                fontSize: '0.6875rem',
                letterSpacing: '0.1em',
                borderRadius: 0,
                transition: 'background-color 0.2s ease, color .2s ease',
                '&:hover': {
                  backgroundColor: mode === "light"
                    ? `${systemPrimaryLight}14`
                    : `${systemPrimaryDark}22`,
                },
                '&.Mui-selected': {
                  color: mode === "light" ? BRAND_ACCENT : "#ffffff",
                  fontWeight: 500,
                }
              }
            },

            MuiBackdrop: {
              root: {
                '&:not(.MuiBackdrop-invisible)': {
                  backgroundColor: 'rgba(18, 26, 46, 0.6)',
                  backdropFilter: 'blur(3px)',
                  WebkitBackdropFilter: 'blur(3px)',
                },
              },
            },

            // Chips de filtro/status — pílula com borda fina
            MuiChip: {
              root: {
                borderRadius: 999,
                fontFamily: PREMIUM_FONT_FAMILY,
                fontWeight: 500,
                fontSize: "0.75rem",
                border: `1px solid ${mode === "light" ? LINE_COLOR_LIGHT : LINE_COLOR_DARK}`,
              },
              outlined: {
                backgroundColor: "transparent",
              },
              colorPrimary: {
                backgroundColor: mode === "light" ? BRAND_PRIMARY : BRAND_ACCENT,
                color: "#ffffff",
                border: "none",
              },
              clickable: {
                "&:hover": {
                  backgroundColor:
                    mode === "light" ? LIGHT_BG_ALT : "rgba(255,255,255,.06)",
                },
              },
            },

            // Drawer sem bordas
            MuiDrawer: {
              paper: {
                border: 'none',
                backgroundColor:
                  mode === "light" ? sidebarLightEff : sidebarDarkEff,
                scrollbarWidth: "thin",
                scrollbarColor: mode === "light" ? "#BDBDBD transparent" : "rgba(255,255,255,0.4) rgba(255,255,255,0.04)",
                "&::-webkit-scrollbar": { width: 6, height: 6 },
                "&::-webkit-scrollbar-thumb": {
                  backgroundColor: mode === "light" ? "#d1d5db" : "rgba(255,255,255,0.4)",
                  borderRadius: 3,
                  "&:hover": { backgroundColor: mode === "light" ? "#BDBDBD" : "#8a8a8a" },
                },
                "&::-webkit-scrollbar-track": {
                  backgroundColor: mode === "light" ? "transparent" : "rgba(255,255,255,0.04)",
                },
                "& *": {
                  scrollbarWidth: "thin",
                  scrollbarColor: mode === "light" ? "#BDBDBD transparent" : "rgba(255,255,255,0.4) rgba(255,255,255,0.04)",
                },
                "& *::-webkit-scrollbar": { width: 6, height: 6 },
                "& *::-webkit-scrollbar-thumb": {
                  backgroundColor: mode === "light" ? "#d1d5db" : "rgba(255,255,255,0.4)",
                  borderRadius: 3,
                  "&:hover": { backgroundColor: mode === "light" ? "#BDBDBD" : "#8a8a8a" },
                },
                "& *::-webkit-scrollbar-track": {
                  backgroundColor: mode === "light" ? "transparent" : "rgba(255,255,255,0.04)",
                },
              }
            },

            // AppBar transparente
            MuiAppBar: {
              root: {
                boxShadow: 'none',
              }
            },
            MuiDialog: {
              paper: {
                borderRadius: 10,
                boxShadow:
                  mode === "light"
                    ? "0 8px 30px rgba(15, 23, 42, 0.1)"
                    : "0 8px 30px rgba(0, 0, 0, 0.35)",
                border: `1px solid ${ui.border}`,
                backgroundColor: mode === "dark" ? DARK_BG_PAPER : undefined,
                scrollbarWidth: "thin",
                scrollbarColor: mode === "light" ? "#BDBDBD transparent" : "rgba(255,255,255,0.4) rgba(255,255,255,0.04)",
                "&::-webkit-scrollbar": { width: 6, height: 6 },
                "&::-webkit-scrollbar-thumb": {
                  backgroundColor: mode === "light" ? "#d1d5db" : "rgba(255,255,255,0.4)",
                  borderRadius: 3,
                  "&:hover": { backgroundColor: mode === "light" ? "#BDBDBD" : "#8a8a8a" },
                },
                "&::-webkit-scrollbar-track": {
                  backgroundColor: mode === "light" ? "transparent" : "rgba(255,255,255,0.04)",
                },
                "& *": {
                  scrollbarWidth: "thin",
                  scrollbarColor: mode === "light" ? "#BDBDBD transparent" : "rgba(255,255,255,0.4) rgba(255,255,255,0.04)",
                },
                "& *::-webkit-scrollbar": { width: 6, height: 6 },
                "& *::-webkit-scrollbar-thumb": {
                  backgroundColor: mode === "light" ? "#d1d5db" : "rgba(255,255,255,0.4)",
                  borderRadius: 3,
                  "&:hover": { backgroundColor: mode === "light" ? "#BDBDBD" : "#8a8a8a" },
                },
                "& *::-webkit-scrollbar-track": {
                  backgroundColor: mode === "light" ? "transparent" : "rgba(255,255,255,0.04)",
                },
              },
            },
            MuiDialogTitle: {
              root: {
                fontWeight: 600,
                fontSize: "0.9375rem",
                padding: "16px 20px 8px",
                letterSpacing: "-0.02em",
                color: mode === "dark" ? "#ffffff" : undefined,
                fontFamily: PREMIUM_FONT_FAMILY,
              },
            },
            MuiDialogContent: {
              root: {
                padding: "8px 20px 16px",
                color: mode === "dark" ? "#ffffff" : undefined,
                fontFamily: PREMIUM_FONT_FAMILY,
                scrollbarWidth: "thin",
                scrollbarColor: mode === "light" ? "#BDBDBD transparent" : "rgba(255,255,255,0.4) rgba(255,255,255,0.04)",
                "&::-webkit-scrollbar": { width: 6, height: 6 },
                "&::-webkit-scrollbar-thumb": {
                  backgroundColor: mode === "light" ? "#d1d5db" : "rgba(255,255,255,0.4)",
                  borderRadius: 3,
                  "&:hover": { backgroundColor: mode === "light" ? "#BDBDBD" : "#8a8a8a" },
                },
                "&::-webkit-scrollbar-track": {
                  backgroundColor: mode === "light" ? "transparent" : "rgba(255,255,255,0.04)",
                },
              },
            },
            MuiDialogActions: {
              root: {
                padding: "12px 16px",
                gap: 8,
              },
            },
            MuiTypography: {
              root: {
                color: mode === "dark" ? "#ffffff" : undefined,
              },
              colorTextSecondary: {
                color: mode === "dark" ? "#e5e5e5" : undefined,
              },
            },
            MuiListItemText: {
              primary: {
                color: mode === "dark" ? "#f4f4f5" : undefined,
              },
              secondary: {
                color: mode === "dark" ? "rgba(255, 255, 255, 0.72)" : undefined,
              },
            },
            MuiLink: {
              root: {
                color: mode === "dark" ? "#93c5fd" : undefined,
              },
            },
            MuiStepLabel: {
              label: {
                color: mode === "dark" ? "rgba(255, 255, 255, 0.7)" : undefined,
              },
              active: {
                color: mode === "dark" ? "#ffffff" : undefined,
              },
              completed: {
                color: mode === "dark" ? "rgba(255, 255, 255, 0.85)" : undefined,
              },
            },
            MuiTableCell: {
              root: {
                fontSize: "0.8125rem",
                lineHeight: 1.45,
                padding: "10px 14px",
                color: mode === "dark" ? "#f4f4f5" : "#18181b",
                borderBottomColor: ui.divider,
              },
              head: {
                fontSize: "0.6875rem",
                fontWeight: 500,
                lineHeight: 1.3,
                letterSpacing: "0.1em",
                textTransform: "uppercase",
                whiteSpace: "nowrap",
                color:
                  mode === "dark"
                    ? "rgba(255, 255, 255, 0.58)"
                    : TEXT_SUPPORT_LIGHT,
                borderBottomColor: ui.border,
                padding: "9px 14px",
              },
              stickyHeader: {
                backgroundColor: mode === "light" ? LIGHT_BG_PAPER : DARK_BG_PAPER,
              },
              paddingCheckbox: {
                paddingLeft: 6,
              },
            },
            MuiTableRow: {
              root: {
                transition: "background-color 0.12s ease",
                "&:hover": {
                  backgroundColor:
                    mode === "light"
                      ? LIGHT_BG_ALT
                      : "rgba(255, 255, 255, 0.04)",
                },
                "&$selected, &$selected:hover": {
                  backgroundColor: ui.selectedBg,
                },
                "&:last-child > td": {
                  borderBottom: 0,
                },
              },
            },
            MuiTableContainer: {
              root: {
                borderRadius: 12,
                border: `1px solid ${ui.border}`,
              },
            },
            MuiDivider: {
              root: {
                backgroundColor: ui.divider,
              },
            },
            MuiIconButton: {
              root: {
                padding: 6,
                borderRadius: 6,
                transition: "background-color 0.15s ease",
              },
            },
            MuiFab: {
              root: {
                borderRadius: "50%",
                boxShadow: "0 4px 14px rgba(15, 23, 42, 0.14)",
                width: 52,
                height: 52,
              },
            },
          },

          mode,
          /** Ícones da topbar do sistema: só contraste com a cor da topbar. */
          navbarAccent,
          /** Cor de destaque em abas (ActivitiesStyleLayout) — alinhada à primária / top bar. */
          pageTabsAccent,
          /** Logos enviadas em Identidade Visual; logo oficial só quando não há upload. */
          appLogoLight: appLogoLight || OFFICIAL_LOGO,
          appLogoDark: appLogoDark || appLogoLight || OFFICIAL_LOGO,
          appLogoFavicon,
          appLogoTickets: appLogoTickets || appLogoLight || OFFICIAL_LOGO,
          appName,
          calculatedLogoDark: () => appLogoDark || appLogoLight || OFFICIAL_LOGO,
          calculatedLogoLight: () => appLogoLight || appLogoDark || OFFICIAL_LOGO,
        },
        locale
      );
  }, [
      appLogoLight,
      appLogoDark,
      appLogoFavicon,
      appLogoTickets,
      appName,
      locale,
      mode,
      primaryColorDark,
      primaryColorLight,
      topbarColorLight,
      topbarColorDark,
      sidebarColorLight,
      sidebarColorDark,
      chartColorLight,
      chartColorDark,
      buttonPrimaryColorLight,
      buttonPrimaryColorDark,
      buttonPrimaryTextColorLight,
      buttonPrimaryTextColorDark,
      buttonSecondaryColorLight,
    ]
  );

  useEffect(() => {
    window.localStorage.setItem("preferredTheme", mode);
  }, [mode]);

  useEffect(() => {
    const cid =
      isAuth && user?.companyId != null && !Number.isNaN(Number(user.companyId))
        ? Number(user.companyId)
        : null;

    let cancelled = false;
    const gp = getPublicSettingRef.current;

    const pickVal = (rows, key) => {
      if (!Array.isArray(rows)) return undefined;
      const v = rows.find((s) => s.key === key)?.value;
      return v != null && String(v).trim() !== "" ? v : undefined;
    };

    const logoUrl = (file) => {
      if (!file) return null;
      const u = resolvePublicUploadUrl(file);
      return u || null;
    };

    (async () => {
      try {
        if (cid != null) {
          const { data } = await api.get("/settings");
          if (cancelled) return;
          const rows = Array.isArray(data) ? data : [];
          const fb = async (key, defHex) => {
            const own = pickVal(rows, key);
            if (own != null) return own;
            const pub = await gp(key, cid);
            return pub != null ? pub : defHex;
          };
          const resolveHex = async (key) => {
            const own = pickVal(rows, key);
            if (own != null && isValidHex(own)) return own;
            const pub = await gp(key, cid);
            return pub && isValidHex(pub) ? pub : "";
          };

          const [
            pColorLight, pColorDark,
            btnPLight, btnPDark, btnPTxtLight, btnPTxtDark,
            btnSLight, btnSDark,
            tbLight, tbDark, sbLight, sbDark,
            chLight, chDark
          ] = await Promise.all([
            fb("primaryColorLight", BRAND_PRIMARY),
            fb("primaryColorDark", BRAND_PRIMARY),
            resolveHex("buttonPrimaryColorLight"),
            resolveHex("buttonPrimaryColorDark"),
            resolveHex("buttonPrimaryTextColorLight"),
            resolveHex("buttonPrimaryTextColorDark"),
            resolveHex("buttonSecondaryColorLight"),
            resolveHex("buttonSecondaryColorDark"),
            resolveHex("topbarColorLight"),
            resolveHex("topbarColorDark"),
            resolveHex("sidebarColorLight"),
            resolveHex("sidebarColorDark"),
            resolveHex("chartColorLight"),
            resolveHex("chartColorDark"),
          ]);

          let fL = pickVal(rows, "appLogoLight");
          if (!fL) fL = await gp("appLogoLight", cid);
          let fD = pickVal(rows, "appLogoDark");
          if (!fD) fD = await gp("appLogoDark", cid);
          let fF = pickVal(rows, "appLogoFavicon");
          if (!fF) fF = await gp("appLogoFavicon", cid);
          let fT = pickVal(rows, "appLogoTickets");
          if (!fT) fT = await gp("appLogoTickets", cid);
          const name = pickVal(rows, "appName");
          const resolvedName = name != null ? String(name) : (await gp("appName", cid)) || "Vértice Company";

          if (cancelled) return;

          batchUpdates(() => {
            setPrimaryColorLight(pColorLight || BRAND_PRIMARY);
            setPrimaryColorDark(pColorDark || BRAND_PRIMARY);
            setButtonPrimaryColorLight(btnPLight);
            setButtonPrimaryColorDark(btnPDark);
            setButtonPrimaryTextColorLight(btnPTxtLight);
            setButtonPrimaryTextColorDark(btnPTxtDark);
            setButtonSecondaryColorLight(btnSLight);
            setButtonSecondaryColorDark(btnSDark);
            setTopbarColorLight(tbLight);
            setTopbarColorDark(tbDark);
            setSidebarColorLight(sbLight);
            setSidebarColorDark(sbDark);
            setChartColorLight(chLight);
            setChartColorDark(chDark);
            setAppLogoLight(logoUrl(fL) || defaultLogoLight);
            setAppLogoDark(logoUrl(fD) || defaultLogoDark);
            setAppLogoFavicon(logoUrl(fF) || defaultLogoFavicon);
            setAppLogoTickets(logoUrl(fT) || "");
            setAppName(resolvedName);
          });
          return;
        }

        const loadVal = async (key) => {
          try {
            return await gp(key, null);
          } catch (e) {
            console.log("Error reading setting", e);
            return undefined;
          }
        };

        const [
          pcLight, pcDark,
          bpLight, bpDark, bptLight, bptDark,
          bsLight, bsDark,
          tLight, tDark, sLight, sDark,
          cLight, cDark,
          lLight, lDark, lFav, lTick, aName
        ] = await Promise.all([
          loadVal("primaryColorLight"),
          loadVal("primaryColorDark"),
          loadVal("buttonPrimaryColorLight"),
          loadVal("buttonPrimaryColorDark"),
          loadVal("buttonPrimaryTextColorLight"),
          loadVal("buttonPrimaryTextColorDark"),
          loadVal("buttonSecondaryColorLight"),
          loadVal("buttonSecondaryColorDark"),
          loadVal("topbarColorLight"),
          loadVal("topbarColorDark"),
          loadVal("sidebarColorLight"),
          loadVal("sidebarColorDark"),
          loadVal("chartColorLight"),
          loadVal("chartColorDark"),
          loadVal("appLogoLight"),
          loadVal("appLogoDark"),
          loadVal("appLogoFavicon"),
          loadVal("appLogoTickets"),
          loadVal("appName"),
        ]);

        if (cancelled) return;

        batchUpdates(() => {
          setPrimaryColorLight(pcLight || BRAND_PRIMARY);
          setPrimaryColorDark(pcDark || BRAND_PRIMARY);
          setButtonPrimaryColorLight(bpLight && isValidHex(bpLight) ? bpLight : "");
          setButtonPrimaryColorDark(bpDark && isValidHex(bpDark) ? bpDark : "");
          setButtonPrimaryTextColorLight(bptLight && isValidHex(bptLight) ? bptLight : "");
          setButtonPrimaryTextColorDark(bptDark && isValidHex(bptDark) ? bptDark : "");
          setButtonSecondaryColorLight(bsLight && isValidHex(bsLight) ? bsLight : "");
          setButtonSecondaryColorDark(bsDark && isValidHex(bsDark) ? bsDark : "");
          setTopbarColorLight(tLight && isValidHex(tLight) ? tLight : "");
          setTopbarColorDark(tDark && isValidHex(tDark) ? tDark : "");
          setSidebarColorLight(sLight && isValidHex(sLight) ? sLight : "");
          setSidebarColorDark(sDark && isValidHex(sDark) ? sDark : "");
          setChartColorLight(cLight && isValidHex(cLight) ? cLight : "");
          setChartColorDark(cDark && isValidHex(cDark) ? cDark : "");
          setAppLogoLight(lLight ? getBackendUrl() + "/public/" + lLight : defaultLogoLight);
          setAppLogoDark(lDark ? getBackendUrl() + "/public/" + lDark : defaultLogoDark);
          setAppLogoFavicon(lFav ? getBackendUrl() + "/public/" + lFav : defaultLogoFavicon);
          setAppLogoTickets(lTick ? getBackendUrl() + "/public/" + lTick : "");
          setAppName(aName || "Vértice Company");
        });
      } catch (e) {
        console.log("Theme load error", e);
      }
    })();

    return () => {
      cancelled = true;
    };
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isAuth, user?.companyId]);

  useEffect(() => {
    const root = document.documentElement;
    const brandLight = getSafeColor(primaryColorLight);
    const brandDark = getSafeColor(primaryColorDark);
    const topbarL =
      topbarColorLight && isValidHex(topbarColorLight) ? topbarColorLight : brandLight;
    const topbarD =
      topbarColorDark && isValidHex(topbarColorDark) ? topbarColorDark : DARK_BG_DEFAULT;
    const primaryUi = mode === "light" ? topbarL : topbarD;
    root.style.setProperty("--primaryColor", primaryUi);
    const btnBg =
      mode === "light"
        ? buttonPrimaryColorLight && isValidHex(buttonPrimaryColorLight)
          ? buttonPrimaryColorLight
          : brandLight
        : buttonPrimaryColorDark && isValidHex(buttonPrimaryColorDark)
          ? buttonPrimaryColorDark
          : BRAND_PRIMARY;
    const btnText =
      mode === "light"
        ? buttonPrimaryTextColorLight && isValidHex(buttonPrimaryTextColorLight)
          ? buttonPrimaryTextColorLight
          : getContrastTextForBackground(btnBg)
        : buttonPrimaryTextColorDark && isValidHex(buttonPrimaryTextColorDark)
          ? buttonPrimaryTextColorDark
          : getContrastTextForBackground(btnBg);
    root.style.setProperty("--buttonPrimaryColor", btnBg);
    root.style.setProperty("--buttonPrimaryTextColor", btnText);
    root.style.colorScheme = mode === "dark" ? "dark" : "light";
    root.setAttribute("data-theme", mode === "dark" ? "dark" : "light");
    root.classList.toggle("dark", mode === "dark");
  }, [
    primaryColorLight,
    primaryColorDark,
    topbarColorLight,
    topbarColorDark,
    buttonPrimaryColorLight,
    buttonPrimaryColorDark,
    buttonPrimaryTextColorLight,
    buttonPrimaryTextColorDark,
    mode,
  ]);

  useEffect(() => {
    async function fetchVersionData() {
      try {
        const response = await api.get("/version");
        const { data } = response;
        window.localStorage.setItem("frontendVersion", data.version);
      } catch (error) {
        console.log("Error fetching data", error);
      }
    }
    fetchVersionData();
  }, []);

  return (
    <>
      <Favicon
        url={
          appLogoFavicon
            ? appLogoFavicon
            : defaultLogoFavicon
        }
      />
      <ColorModeContext.Provider value={colorMode}>
        <ThemeProvider theme={theme}>
          <MuiV5ThemeBridge>
            <QueryClientProvider client={queryClient}>
              <ActiveMenuProvider>
                <PageTitleProvider>
                  {children}
                </PageTitleProvider>
              </ActiveMenuProvider>
            </QueryClientProvider>
          </MuiV5ThemeBridge>
        </ThemeProvider>
      </ColorModeContext.Provider>
    </>
  );
};

export default AppThemeRoot;
