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
import {
    Dialog,
    DialogTitle,
    DialogContent,
    DialogActions,
} from "@material-ui/core";
import { openApi } from "../../services/api";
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
        alignItems: "center",
        justifyContent: "center",
        overflow: "hidden",
        backgroundColor: "#F3F4F5",
        fontFamily: "'Inter', -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif",
    },
    centerWrap: {
        position: "relative",
        zIndex: 2,
        width: "100%",
        maxWidth: 420,
        padding: "24px 20px",
        display: "flex",
        flexDirection: "column",
        alignItems: "center",
    },
    paper: {
        width: "100%",
        padding: "34px 32px 30px",
        borderRadius: 14,
        background: "#ffffff",
        border: "1px solid #E6E8EA",
        boxShadow: "none",
        animation: "$fadeUp 0.5s ease-out",
        display: "flex",
        flexDirection: "column",
        alignItems: "center",
        fontFamily: "'Inter', -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif",
    },
    heroLogo: {
        width: 150,
        height: "auto",
        marginBottom: 4,
    },
    welcome: {
        fontFamily: "'Inter', -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif",
        fontSize: 22,
        fontWeight: 600,
        letterSpacing: "-0.01em",
        marginTop: 0,
        marginBottom: 20,
        textAlign: "center",
        lineHeight: 1.2,
        color: "#0B0B0A",
    },
    "@keyframes fadeUp": {
        from: { opacity: 0, transform: "translateY(12px)" },
        to: { opacity: 1, transform: "translateY(0)" },
    },
    form: {
        width: "100%",
    },
    formSurface: {
        width: "100%",
        padding: "4px 0 0",
    },
    authNotice: {
        marginBottom: 14,
        padding: "12px 14px",
        borderRadius: 10,
        background: "#FCE3E6",
        border: "1px solid rgba(196, 40, 60, 0.25)",
        textAlign: "left",
        width: "100%",
    },
    authNoticeTitle: {
        color: "#C4283C",
        fontSize: 13,
        fontWeight: 600,
        lineHeight: 1.45,
        marginBottom: 4,
    },
    authNoticeEmail: {
        color: "#C4283C",
        fontSize: 12,
        marginBottom: 8,
        wordBreak: "break-word",
    },
    authNoticeLink: {
        color: "#0B0B0A",
        fontSize: 12,
        fontWeight: 600,
        textDecoration: "none",
        "&:hover": {
            textDecoration: "underline",
        },
    },
    textField: {
        marginTop: 10,
        marginBottom: 2,
        "& .MuiOutlinedInput-root": {
            borderRadius: 10,
            backgroundColor: "#F3F4F5",
            minHeight: 50,
            transition: "background-color 0.2s ease",
            "& fieldset": {
                border: "1px solid #E6E8EA",
            },
            "&:hover": {
                backgroundColor: "#F1F2F3",
            },
            "&.Mui-focused": {
                backgroundColor: "#ffffff",
                boxShadow: "none",
            },
            "&.Mui-focused fieldset": {
                border: "1px solid #0B0B0A",
            },
        },
        "& .MuiOutlinedInput-notchedOutline": {
            border: "1px solid #E6E8EA",
        },
        "& .MuiOutlinedInput-input": {
            color: "#0B0B0A",
            fontSize: 16,
            fontWeight: 400,
            letterSpacing: "-0.01em",
            caretColor: "#0B0B0A",
            padding: "14px 16px",
        },
        "& input:-webkit-autofill": {
            WebkitBoxShadow: "0 0 0 1000px #F3F4F5 inset",
            WebkitTextFillColor: "#0B0B0A",
            caretColor: "#0B0B0A",
            transition: "background-color 9999s ease-out 0s",
        },
        "& .MuiInputLabel-root": {
            color: "#585755",
            fontSize: 16,
            fontWeight: 400,
            letterSpacing: "-0.01em",
            "&.Mui-focused": {
                color: "#0B0B0A",
            },
            "&.MuiInputLabel-shrink": {
                color: "#585755",
            },
        },
        "& .MuiFormHelperText-root": {
            color: "#8A8D91",
        },
    },
    registerLink: {
        color: "#585755",
        textDecoration: "none",
        fontSize: 12,
        fontWeight: 400,
        display: "block",
        textAlign: "right",
        marginTop: 6,
        transition: "color 0.2s ease",
        "&:hover": {
            color: "#0B0B0A",
            textDecoration: "none",
        },
    },
    submit: {
        marginTop: 20,
        marginBottom: 4,
        background: "#0B0B0A",
        color: "#ffffff !important",
        borderRadius: 10,
        padding: "11px 0",
        fontSize: 15,
        fontWeight: 500,
        letterSpacing: "-0.01em",
        textTransform: "none",
        boxShadow: "none",
        transition: "filter 0.2s ease, transform 0.15s ease",
        "&:hover": {
            filter: "brightness(1.15)",
            boxShadow: "none",
        },
        "&:active": {
            transform: "scale(0.985)",
        },
        "&:focus": {
            outline: "none",
        },
    },
    dividerRow: {
        display: "flex",
        alignItems: "center",
        gap: 12,
        margin: "16px 0 14px",
    },
    dividerLine: {
        flex: 1,
        height: 1,
        background: "#E6E8EA",
    },
    dividerText: {
        color: "#8A8D91",
        fontSize: 11,
        fontWeight: 500,
        letterSpacing: "0.08em",
        textTransform: "uppercase",
    },
    googleButton: {
        padding: "11px 16px",
        borderRadius: 10,
        fontSize: 15,
        fontWeight: 500,
        letterSpacing: "-0.01em",
        textTransform: "none",
        background: "#ffffff",
        color: "#0B0B0A",
        border: "1px solid #E6E8EA",
        boxShadow: "none",
        transition: "background 0.2s ease",
        "&:hover": {
            background: "#F1F2F3",
            boxShadow: "none",
        },
        "&:focus": {
            outline: "none",
        },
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
        (typeof theme.calculatedLogoLight === "function" && theme.calculatedLogoLight()) || OFFICIAL_LOGO;
    const [user, setUser] = useState({ email: "", password: "" });
    const [showPassword, setShowPassword] = useState(false);
    const { getPublicSetting } = useSettings();
    const { handleLogin, handleGoogleLoginComplete } = useContext(AuthContext);
    const [googleLoading, setGoogleLoading] = useState(false);
    const [googleConfigured, setGoogleConfigured] = useState(true);
    const [googleAuthError, setGoogleAuthError] = useState(null);
    const [enabledLanguages, setEnabledLanguages] = useState(["pt-BR", "en", "es", "ar"]);
    const [forgotOpen, setForgotOpen] = useState(false);
    const [forgotEmail, setForgotEmail] = useState("");
    const [forgotSending, setForgotSending] = useState(false);
    const [forgotResult, setForgotResult] = useState(null);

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

    const handleForgotSubmit = async (e) => {
        e.preventDefault();
        const email = (forgotEmail || user.email || "").trim();
        if (!email) {
            toast.error("Informe o e-mail da sua conta.");
            return;
        }
        setForgotSending(true);
        setForgotResult(null);
        try {
            const { data } = await openApi.post("/auth/forgot-password", { email });
            setForgotResult(data || { ok: true });
            toast.success("Instruções de redefinição enviadas. Verifique seu e-mail.");
        } catch (err) {
            toastError(err);
        } finally {
            setForgotSending(false);
        }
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
                <MinimalLanguageSelector enabledLanguages={enabledLanguages} variant="light" />

                <div className={classes.centerWrap}>
                    <CssBaseline />
                    <div className={classes.paper}>
                        <img
                            src={logoVB}
                            alt={theme.appName || "Logo"}
                            className={classes.heroLogo}
                            onError={(e) => {
                                if (!e.currentTarget.src.endsWith(OFFICIAL_LOGO)) e.currentTarget.src = OFFICIAL_LOGO;
                            }}
                        />
                        <Typography component="h1" className={classes.welcome}>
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
                                                style={{ color: "#585755" }}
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
                                        variant="contained"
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
                            <div style={{ marginTop: 14, textAlign: "center", display: "flex", flexDirection: "column", gap: 8 }}>
                                <Link
                                    component="button"
                                    type="button"
                                    onClick={() => {
                                        setForgotEmail(user.email || "");
                                        setForgotResult(null);
                                        setForgotOpen(true);
                                    }}
                                    className={classes.authNoticeLink}
                                    style={{ fontSize: 13, background: "none", border: 0, cursor: "pointer", padding: 0 }}
                                >
                                    Esqueci minha senha
                                </Link>
                                <Link
                                    component={RouterLink}
                                    to="/teste-gratis"
                                    className={classes.authNoticeLink}
                                    style={{ fontSize: 13 }}
                                >
                                    Criar conta grátis (Trial 7 dias)
                                </Link>
                            </div>
                            <Dialog
                                open={forgotOpen}
                                onClose={() => setForgotOpen(false)}
                                maxWidth="xs"
                                fullWidth
                            >
                                <form onSubmit={handleForgotSubmit}>
                                    <DialogTitle>Recuperar senha</DialogTitle>
                                    <DialogContent>
                                        <Typography variant="body2" color="textSecondary" style={{ marginBottom: 12 }}>
                                            Informe o e-mail cadastrado para receber o link de redefinição de senha.
                                        </Typography>
                                        <TextField
                                            autoFocus
                                            fullWidth
                                            variant="outlined"
                                            type="email"
                                            label="E-mail"
                                            value={forgotEmail}
                                            onChange={(e) => setForgotEmail(e.target.value)}
                                            required
                                        />
                                        {forgotResult?.redirectUrl && (
                                            <div style={{ marginTop: 12 }}>
                                                <Typography variant="caption" color="textSecondary" display="block">
                                                    Link direto de redefinição gerado:
                                                </Typography>
                                                <Link
                                                    component={RouterLink}
                                                    to={(() => {
                                                        try {
                                                            const u = new URL(forgotResult.redirectUrl);
                                                            return `${u.pathname}${u.search}`;
                                                        } catch {
                                                            return forgotResult.redirectUrl;
                                                        }
                                                    })()}
                                                    className={classes.authNoticeLink}
                                                >
                                                    Redefinir senha agora
                                                </Link>
                                            </div>
                                        )}
                                    </DialogContent>
                                    <DialogActions>
                                        <Button onClick={() => setForgotOpen(false)} style={{ textTransform: "none" }}>
                                            Fechar
                                        </Button>
                                        <Button
                                            type="submit"
                                            variant="contained"
                                            color="primary"
                                            disabled={forgotSending}
                                            style={{ textTransform: "none" }}
                                        >
                                            {forgotSending ? "Enviando..." : "Enviar link"}
                                        </Button>
                                    </DialogActions>
                                </form>
                            </Dialog>
                            </div>
                        </form>
                    </div>
                </div>
            </div>
        </>
    );
};

export default Login;
