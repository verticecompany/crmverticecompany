import React, { useState, useMemo } from "react";
import { Link as RouterLink, useHistory, useLocation } from "react-router-dom";
import {
  Box,
  Button,
  Container,
  Link,
  Paper,
  TextField,
  Typography,
  InputAdornment,
  IconButton,
} from "@material-ui/core";
import { Visibility, VisibilityOff } from "@material-ui/icons";
import { makeStyles } from "@material-ui/core/styles";
import { toast } from "react-toastify";
import { openApi } from "../../services/api";
import toastError from "../../errors/toastError";
import { OFFICIAL_LOGO } from "../../constants/defaultLogos";

const useStyles = makeStyles(() => ({
  root: {
    minHeight: "100vh",
    display: "flex",
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: "#F7F8FA",
    padding: 16,
  },
  card: {
    width: "100%",
    maxWidth: 440,
    padding: 32,
    borderRadius: 16,
    border: "1px solid #E6E8EA",
    boxShadow: "0 12px 32px rgba(15, 23, 42, 0.06)",
    backgroundColor: "#FFFFFF",
  },
  logoWrap: {
    display: "flex",
    justifyContent: "center",
    marginBottom: 20,
    "& img": {
      height: 38,
      width: "auto",
      objectFit: "contain",
    },
  },
  submitBtn: {
    marginTop: 20,
    minHeight: 46,
    borderRadius: 10,
    textTransform: "none",
    fontWeight: 600,
    fontSize: 15,
    backgroundColor: "#0B0B0A",
    color: "#FFFFFF",
    "&:hover": {
      backgroundColor: "#262624",
    },
  },
}));

const ResetPassword = () => {
  const classes = useStyles();
  const history = useHistory();
  const location = useLocation();

  const token = useMemo(() => {
    const params = new URLSearchParams(location.search || "");
    return params.get("token") || "";
  }, [location.search]);

  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [showPass, setShowPass] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [done, setDone] = useState(false);

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!token) {
      toast.error("Token de redefinição inválido ou ausente.");
      return;
    }
    if (!password || password.length < 6) {
      toast.error("A nova senha deve ter pelo menos 6 caracteres.");
      return;
    }
    if (password !== confirmPassword) {
      toast.error("As senhas não conferem.");
      return;
    }
    setSubmitting(true);
    try {
      await openApi.post("/auth/reset-password", {
        token,
        password,
        confirmPassword,
      });
      setDone(true);
      toast.success("Senha redefinida com sucesso! Faça login com sua nova senha.");
      setTimeout(() => history.push("/login"), 1200);
    } catch (err) {
      toastError(err);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Box className={classes.root}>
      <Container maxWidth="sm" style={{ display: "flex", justifyContent: "center" }}>
        <Paper className={classes.card} elevation={0}>
          <div className={classes.logoWrap}>
            <img src={OFFICIAL_LOGO} alt="Vértice" />
          </div>
          <Typography variant="h6" style={{ fontWeight: 700, textAlign: "center", marginBottom: 6 }}>
            Redefinir senha
          </Typography>
          <Typography variant="body2" color="textSecondary" style={{ textAlign: "center", marginBottom: 20 }}>
            {done
              ? "Sua senha foi atualizada. Redirecionando para o login..."
              : "Crie uma nova senha para acessar sua conta."}
          </Typography>

          {!token && !done && (
            <Typography variant="body2" color="error" style={{ textAlign: "center", marginBottom: 16 }}>
              Link de redefinição inválido ou expirado. Solicite um novo link na tela de login.
            </Typography>
          )}

          {!done && (
            <form onSubmit={handleSubmit}>
              <TextField
                variant="outlined"
                fullWidth
                margin="normal"
                label="Nova senha"
                type={showPass ? "text" : "password"}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                required
                InputProps={{
                  endAdornment: (
                    <InputAdornment position="end">
                      <IconButton size="small" onClick={() => setShowPass((v) => !v)}>
                        {showPass ? <VisibilityOff fontSize="small" /> : <Visibility fontSize="small" />}
                      </IconButton>
                    </InputAdornment>
                  ),
                }}
              />
              <TextField
                variant="outlined"
                fullWidth
                margin="normal"
                label="Confirmar nova senha"
                type={showPass ? "text" : "password"}
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
                required
              />
              <Button
                type="submit"
                fullWidth
                variant="contained"
                disabled={submitting || !token}
                className={classes.submitBtn}
              >
                {submitting ? "Salvando..." : "Redefinir senha"}
              </Button>
            </form>
          )}

          <Box mt={2.5} textAlign="center">
            <Link component={RouterLink} to="/login" style={{ fontSize: 13, fontWeight: 600, color: "#0B0B0A" }}>
              Voltar para o login
            </Link>
          </Box>
        </Paper>
      </Container>
    </Box>
  );
};

export default ResetPassword;
