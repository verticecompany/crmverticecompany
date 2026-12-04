import React, { useState, useContext, useEffect } from "react";
import { Link as RouterLink } from "react-router-dom";
import Button from "@material-ui/core/Button";
import CssBaseline from "@material-ui/core/CssBaseline";
import TextField from "@material-ui/core/TextField";
import Link from "@material-ui/core/Link";
import Typography from "@material-ui/core/Typography";
import { makeStyles, useTheme } from "@material-ui/core/styles";
import useAppTranslation from "../../hooks/useAppTranslation";
import { AuthContext } from "../../context/Auth/AuthContext";
import IconButton from "@material-ui/core/IconButton";
import Visibility from "@material-ui/icons/Visibility";
import VisibilityOff from "@material-ui/icons/VisibilityOff";
import InputAdornment from "@material-ui/core/InputAdornment";
import { Helmet } from "react-helmet";
import { toast } from "react-toastify";
import toastError from "../../errors/toastError";
import useSettings from "../../hooks/useSettings";
import MinimalLanguageSelector from "../../components/MinimalLanguageSelector";
import { OFFICIAL_LOGO } from "../../constants/defaultLogos";
import { openApi } from "../../services/api";
import { DISPLAY_FONT_FAMILY, PREMIUM_FONT_FAMILY } from "../../constants/typography";
import {
    openGoogleLoginPopup,
    subscribeGoogleLoginCallback,
} from "../../utils/googleLoginOAuth";

const useStyles = makeStyles(() => ({
    root: {
        position: "relative",
        minHeight: "100vh",
        width: "100%",
        display: "flex",
        overflowX: "hidden",
        backgroundColor: "#FFFFFF",
        "@media (max-width: 860px)": {
            flexDirection: "column",
        },
    },
    "@keyframes fadeUpIn": {
        from: { opacity: 0, transform: "translateY(28px)" },
        to: { opacity: 1, transform: "translateY(0)" },
    },
    "@media (prefers-reduced-motion: reduce)": {
        brandPane: { animation: "none !important" },
        formPane: { animation: "none !important" },
    },
    brandPane: {
        position: "relative",
        flex: "1 1 50%",
        minHeight: "100vh",
        display: "flex",
        flexDirection: "column",
        alignItems: "center",
        justifyContent: "center",
        backgroundColor: "#1B2A4A",
        overflow: "hidden",
        padding: "48px 32px",
        boxSizing: "border-box",
        animation: "$fadeUpIn 0.7s ease-out",
        "@media (max-width: 860px)": {
            flex: "0 0 auto",
            minHeight: 220,
            padding: "40px 24px",
        },
    },
    brandLines: {
        position: "absolute",
        inset: 0,
        pointerEvents: "none",
        backgroundImage: [
            "linear-gradient(rgba(255,255,255,.05) 1px, transparent 1px)",
            "linear-gradient(90deg, rgba(255,255,255,.05) 1px, transparent 1px)",
        ].join(", "),
        backgroundSize: "48px 48px",
        maskImage:
            "radial-gradient(ellipse 70% 60% at 50% 50%, black 30%, transparent 85%)",
    },
    brandWordmark: {
        position: "relative",
        fontFamily: DISPLAY_FONT_FAMILY,
        fontWeight: 700,
        letterSpacing: "-0.045em",
        lineHeight: 0.95,
        color: "#ffffff",
        fontSize: "clamp(48px, 8vw, 104px)",
        textAlign: "center",
        margin: 0,
        "@media (max-width: 860px)": {
            fontSize: "clamp(36px, 12vw, 56px)",
        },
    },
    brandTagline: {
        position: "relative",
        marginTop: 18,
        fontFamily: PREMIUM_FONT_FAMILY,
        fontSize: 11,
        fontWeight: 500,
        letterSpacing: "0.22em",
        textTransform: "uppercase",
        color: "rgba(255,255,255,0.62)",
        textAlign: "center",
    },
    formPane: {
        position: "relative",
        flex: "1 1 50%",
        minHeight: "100vh",
        display: "flex",
        flexDirection: "column",
        alignItems: "center",
        justifyContent: "center",
        backgroundColor: "#FFFFFF",
        padding: "48px 24px",
        boxSizing: "border-box",
        animation: "$fadeUpIn 0.7s ease-out 0.08s both",
        "@media (max-width: 860px)": {
            minHeight: "auto",
            flex: "1 1 auto",
            padding: "40px 24px 56px",
        },
    },
    langSelectorWrap: {
        position: "absolute",
        top: 20,
        right: 20,
        zIndex: 3,
    },
    centerWrap: {
        width: "100%",
        maxWidth: 380,
        display: "flex",
        flexDirection: "column",
        alignItems: "center",
    },
    heroLogo: {
        width: 120,
        height: "auto",
        marginBottom: 20,
    },
    welcome: {
        fontFamily: DISPLAY_FONT_FAMILY,
        fontSize: 28,
        fontWeight: 500,
        letterSpacing: "-0.03em",
        marginTop: 0,
        marginBottom: 28,
        textAlign: "center",
        lineHeight: 1.15,
        color: "#121A2E",
    },
    form: {
        width: "100%",
    },
    formSurface: {
        width: "100%",
        padding: "4px 0 0",
    },
    authNotice: {
        marginBottom: 18,
        padding: "12px 14px",
        borderRadius: 8,
        background: "rgba(201, 123, 123, 0.1)",
        border: "1px solid rgba(201, 123, 123, 0.3)",
        textAlign: "left",
        width: "100%",
    },
    authNoticeTitle: {
        color: "#a23f3f",
        fontSize: 13,
        fontWeight: 600,
        lineHeight: 1.45,
        marginBottom: 4,
    },
    authNoticeEmail: {
        color: "#a23f3f",
        fontSize: 12,
        marginBottom: 8,
        wordBreak: "break-word",
    },
    authNoticeLink: {
        color: "#2F4A85",
        fontSize: 12,
        fontWeight: 700,
        textDecoration: "none",
        textTransform: "uppercase",
        letterSpacing: "0.06em",
        "&:hover": {
            textDecoration: "underline",
        },
    },
    textField: {
        marginTop: 14,
        marginBottom: 2,
        "& .MuiOutlinedInput-input": {
            color: "#121A2E",
            fontSize: 15,
            fontWeight: 400,
            letterSpacing: "-0.005em",
            caretColor: "#121A2E",
            padding: "10px 2px",
        },
        "& input:-webkit-autofill": {
            WebkitBoxShadow: "0 0 0 1000px #ffffff inset",
            WebkitTextFillColor: "#121A2E",
            caretColor: "#121A2E",
            transition: "background-color 9999s ease-out 0s",
        },
        "& .MuiFormHelperText-root": {
            color: "rgba(18,26,46,.45)",
        },
    },
    registerLink: {
        color: "rgba(18,26,46,.55)",
        textDecoration: "none",
        fontSize: 12,
        fontWeight: 400,
        display: "block",
        textAlign: "right",
        marginTop: 6,
        transition: "color 0.2s ease",
        "&:hover": {
            color: "#2F4A85",
            textDecoration: "none",
        },
    },
    submit: {
        marginTop: 26,
        marginBottom: 4,
    },
    dividerRow: {
        display: "flex",
        alignItems: "center",
        gap: 12,
        margin: "20px 0 16px",
    },
    dividerLine: {
        flex: 1,
        height: 1,
        background: "rgba(18,26,46,.14)",
    },
    dividerText: {
        color: "rgba(18,26,46,.5)",
        fontSize: 11,
        fontWeight: 500,
        letterSpacing: "0.1em",
        textTransform: "uppercase",
    },
    googleButton: {
        width: "100%",
    },
    googleButtonIcon: {
        width: 18,
        height: 18,
        marginRight: 8,
    },
}));

function GoogleIcon({ className }) {
    return (
        <svg className={className} viewBox="0 0 48 48" aria-hidden="true">
            <path fill="#EA4335" d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z" />
            <path fill="#4285F4" d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.78 7.18l7.73 6c4.51-4.18 7.09-10.36 7.09-17.65z" />
            <path fill="#FBBC05" d="M10.53 28.59c-.48-1.45-.76-2.99-.76-4.59s.27-3.14.76-4.59l-7.98-6.19C.92 16.46 0 20.12 0 24c0 3.88.92 7.54 2.56 10.78l7.97-6.19z" />
            <path fill="#34A853" d="M24 48c6.48 0 11.93-2.13 15.89-5.81l-7.73-6c-2.15 1.45-4.92 2.3-8.16 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48z" />
        </svg>
    );
}

const Login = () => {
    const { t } = useAppTranslation();
    const classes = useStyles();
    const theme = useTheme();
    const logoVB =
        (typeof theme.calculatedLogoDark === "function" && theme.calculatedLogoDark()) || OFFICIAL_LOGO;
    const [user, setUser] = useState({ email: "", password: "" });
    const [showPassword, setShowPassword] = useState(false);
    const { getPublicSetting } = useSettings();
    const { handleLogin, handleGoogleLoginComplete } = useContext(AuthContext);
    const [googleLoading, setGoogleLoading] = useState(false);
    const [googleConfigured, setGoogleConfigured] = useState(true);
    const [googleAuthError, setGoogleAuthError] = useState(null);
    const [enabledLanguages, setEnabledLanguages] = useState(["pt-BR", "en", "es", "ar"]);

    const getCompanyIdFromUrl = () => {
        const urlParams = new URLSearchParams(window.location.search);
        const companyId = urlParams.get("companyId");
        return companyId ? parseInt(companyId, 10) : null;
    };

    const handleChangeInput = (e) => {
        setUser({ ...user, [e.target.name]: e.target.value });
        if (googleAuthError) setGoogleAuthError(null);
    };

    const handlSubmit = (e) => {
        e.preventDefault();
        setGoogleAuthError(null);
        handleLogin(user);
    };

    const resolveGoogleLoginError = (message) => {
        const msg = String(message || "");
        if (msg === "ERR_GOOGLE_EMAIL_NOT_REGISTERED") {
            return t("login.alerts.googleNotRegistered");
        }
        if (msg === "ERR_OUT_OF_HOURS") {
            return t("login.toasts.outOfHours");
        }
        if (msg === "ERR_GOOGLE_LOGIN_INVALID") {
            return t("login.toasts.googleLoginInvalid");
        }
        return msg || t("login.toasts.googleFailed");
    };

    const handleGoogleLogin = () => {
        setGoogleAuthError(null);
        setGoogleLoading(true);
        const { ok } = openGoogleLoginPopup();
        if (!ok) {
            setGoogleLoading(false);
            toast.warn(t("login.toasts.popupBlocked"));
        }
    };

    useEffect(() => {
        return subscribeGoogleLoginCallback(async (payload) => {
            setGoogleLoading(false);

            if (payload.status === "success" && payload.exchange) {
                setGoogleAuthError(null);
                try {
                    await handleGoogleLoginComplete(payload.exchange);
                } catch (err) {
                    toastError(err);
                }
                return;
            }

            if (payload.message === "ERR_GOOGLE_EMAIL_NOT_REGISTERED") {
                setGoogleAuthError({
                    email: payload.email || "",
                    message: t("login.alerts.googleNotRegistered"),
                });
                return;
            }

            toast.error(resolveGoogleLoginError(payload.message));
        });
    }, [handleGoogleLoginComplete, t]);

    useEffect(() => {
        const companyId = getCompanyIdFromUrl();

        getPublicSetting("enabledLanguages", companyId)
            .then((langs) => {
                let arr = ["pt-BR", "en", "es", "ar"];
                try {
                    if (langs) arr = JSON.parse(langs);
                } catch {}
                setEnabledLanguages(arr);
            })
            .catch(() => {
                setEnabledLanguages(["pt-BR", "en", "es", "ar"]);
            });

        openApi
            .get("/auth/google/status")
            .then(({ data }) => {
                setGoogleConfigured(data?.configured !== false);
            })
            .catch(() => {
                setGoogleConfigured(false);
            });
    }, [getPublicSetting]);

    return (
        <>
            <Helmet>
                <title>Vértice Company - Login</title>
                <link rel="icon" href="/favicon.png" />
            </Helmet>

            <div className={classes.root}>
                <CssBaseline />

                <div className={classes.brandPane}>
                    <div className={classes.brandLines} aria-hidden="true" />
                    <Typography component="h1" className={classes.brandWordmark}>
                        VÉRTICE
                    </Typography>
                    <Typography className={classes.brandTagline}>
                        {theme.appName || "Vértice Company"}
                    </Typography>
                </div>

                <div className={classes.formPane}>
                    <div className={classes.langSelectorWrap}>
                        <MinimalLanguageSelector enabledLanguages={enabledLanguages} variant="light" />
                    </div>

                    <div className={classes.centerWrap}>
                        <img
                            src={logoVB}
                            alt={theme.appName || "Logo"}
                            className={classes.heroLogo}
                            onError={(e) => {
                                if (!e.currentTarget.src.endsWith(OFFICIAL_LOGO)) e.currentTarget.src = OFFICIAL_LOGO;
                            }}
                        />
                        <Typography component="h2" className={classes.welcome}>
                            {t("login.welcome")}
                        </Typography>

                        {googleAuthError && (
                            <div className={classes.authNotice}>
                                <Typography className={classes.authNoticeTitle}>
                                    {googleAuthError.message}
                                </Typography>
                                {googleAuthError.email ? (
                                    <Typography className={classes.authNoticeEmail}>
                                        {googleAuthError.email}
                                    </Typography>
                                ) : null}
                                <Link
                                    component={RouterLink}
                                    to="/register"
                                    className={classes.authNoticeLink}
                                >
                                    {t("login.links.createAccount")}
                                </Link>
                            </div>
                        )}

                        <form className={classes.form} noValidate onSubmit={handlSubmit}>
                            <div className={classes.formSurface}>
                            <TextField
                                variant="outlined"
                                required
                                fullWidth
                                id="email"
                                label={t("login.form.email")}
                                name="email"
                                value={user.email}
                                onChange={handleChangeInput}
                                autoComplete="email"
                                autoFocus
                                className={classes.textField}
                            />
                            <TextField
                                variant="outlined"
                                required
                                fullWidth
                                name="password"
                                label={t("login.form.password")}
                                type={showPassword ? "text" : "password"}
                                id="password"
                                value={user.password}
                                onChange={handleChangeInput}
                                autoComplete="current-password"
                                className={classes.textField}
                                InputProps={{
                                    endAdornment: (
                                        <InputAdornment position="end">
                                            <IconButton
                                                aria-label="toggle password visibility"
                                                onClick={() => setShowPassword((value) => !value)}
                                                edge="end"
                                                size="small"
                                                style={{ color: "rgba(18,26,46,.55)" }}
                                            >
                                                {showPassword ? <VisibilityOff /> : <Visibility />}
                                            </IconButton>
                                        </InputAdornment>
                                    ),
                                }}
                            />
                            <Button
                                type="submit"
                                fullWidth
                                variant="contained"
                                color="primary"
                                className={classes.submit}
                            >
                                {t("login.buttons.submit")}
                            </Button>

                            {googleConfigured && (
                                <>
                                    <div className={classes.dividerRow}>
                                        <span className={classes.dividerLine} />
                                        <span className={classes.dividerText}>{t("login.or")}</span>
                                        <span className={classes.dividerLine} />
                                    </div>
                                    <Button
                                        type="button"
                                        fullWidth
                                        variant="outlined"
                                        color="primary"
                                        className={classes.googleButton}
                                        onClick={handleGoogleLogin}
                                        disabled={googleLoading}
                                    >
                                        <GoogleIcon className={classes.googleButtonIcon} />
                                        {googleLoading
                                            ? t("login.buttons.googleLoading")
                                            : t("login.buttons.google")}
                                    </Button>
                                </>
                            )}
                            </div>
                        </form>
                    </div>
                </div>
            </div>
        </>
    );
};

export default Login;
