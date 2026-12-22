import React, { useContext, useEffect, useState } from "react";
import {
  Box,
  Button,
  Divider,
  Tab,
  Tabs,
  TextField,
  Typography,
  makeStyles
} from "@material-ui/core";
import { toast } from "react-toastify";
import api from "../../../services/api";
import { AuthContext } from "../../../context/Auth/AuthContext";
import usePlans from "../../../hooks/usePlans";
import ConnectionSetupFluid from "../ConnectionSetupFluid";
import IntegrationBrandIcon, { getBrandVisual } from "../IntegrationBrandIcon";
import { getIntegrationByKey } from "../integrationCatalog";
import { CONNECTIONS_FONT } from "../connectionsTypography";
import MetaMessengerOAuthConnect from "../MetaMessengerOAuthConnect";

const useStyles = makeStyles((theme) => ({
  box: {
    fontFamily: CONNECTIONS_FONT,
    display: "flex",
    flexDirection: "column",
    alignItems: "center",
    justifyContent: "center",
    textAlign: "center",
    padding: theme.spacing(4, 2.5),
    minHeight: 280,
  },
  title: {
    fontFamily: CONNECTIONS_FONT,
    fontSize: "1.05rem",
    fontWeight: 600,
    letterSpacing: "-0.02em",
    marginBottom: theme.spacing(1),
  },
  hint: {
    fontFamily: CONNECTIONS_FONT,
    fontSize: "0.875rem",
    color: theme.palette.text.secondary,
    lineHeight: 1.55,
    maxWidth: 440,
    marginBottom: theme.spacing(2.5),
  },
  note: {
    fontFamily: CONNECTIONS_FONT,
    fontSize: "0.75rem",
    color: theme.palette.text.secondary,
    lineHeight: 1.45,
    maxWidth: 440,
    marginTop: theme.spacing(2),
  },
  oauthBtn: {
    textTransform: "none",
    fontWeight: 600,
    borderRadius: 10,
    padding: "10px 22px",
    fontFamily: CONNECTIONS_FONT,
  },
  logo: {
    marginBottom: theme.spacing(2),
  },
}));

export default function MetaMessengerConnectionSetupForm({
  channel = "facebook",
  onCancel,
  onSaved,
  hidePageHeader = false,
}) {
  const classes = useStyles();
  const integrationKey = channel === "instagram" ? "instagram" : "facebook";
  const integration = getIntegrationByKey(integrationKey);
  const visual = getBrandVisual(integration);
  const { user } = useContext(AuthContext);
  const { getPlanCompany } = usePlans();
  const [planConfig, setPlanConfig] = useState({});
  const [connectTab, setConnectTab] = useState(0);
  const [manualName, setManualName] = useState("");
  const [manualAccountId, setManualAccountId] = useState("");
  const [manualToken, setManualToken] = useState("");
  const [savingManual, setSavingManual] = useState(false);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      if (!user?.companyId) return;
      try {
        const data = await getPlanCompany(undefined, user.companyId);
        if (!cancelled) setPlanConfig(data || {});
      } catch {
        if (!cancelled) setPlanConfig({});
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [user?.companyId, getPlanCompany]);

  const planLocked =
    channel === "facebook"
      ? Boolean(planConfig?.plan && !planConfig.plan.useFacebook)
      : Boolean(planConfig?.plan && !planConfig.plan.useInstagram);

  const label = integration?.label || (channel === "instagram" ? "Instagram" : "Facebook");

  return (
    <ConnectionSetupFluid
      fluid
      hidePageHeader={hidePageHeader}
      title={`Conectar ${label}`}
      subtitle={
        channel === "instagram"
          ? "Acesse DMs, crie tickets e use automações de comentários."
          : "Acesse DMs e crie tickets com as mensagens do Messenger."
      }
      hint={
        channel === "instagram"
          ? "Use «Conectar Instagram Login». Após autorizar, a janela fecha sozinha. No celular: Mensagens → Ferramentas conectadas → Permitir acesso às mensagens."
          : "Use uma Página pública da empresa (não perfil pessoal). Autorize e a conexão é criada automaticamente."
      }
      footer={
        <Button onClick={onCancel} color="default">
          Cancelar
        </Button>
      }
    >
      <Box className={classes.box}>
        <Box className={classes.logo}>
          <IntegrationBrandIcon
            brandKey={visual.brandKey}
            variant="hubBox"
            accentColor={visual.accent}
            plain
          />
        </Box>
        <Typography className={classes.title}>Conectar {label}</Typography>
        <Typography className={classes.hint}>{integration?.description}</Typography>
        <Tabs
          value={connectTab}
          onChange={(_, v) => setConnectTab(v)}
          indicatorColor="primary"
          textColor="primary"
          style={{ marginBottom: 16 }}
        >
          <Tab label={channel === "instagram" ? "Via Instagram" : "Via Facebook"} style={{ textTransform: "none" }} />
          <Tab label="Manual (ID + Token)" style={{ textTransform: "none" }} />
        </Tabs>

        {connectTab === 0 ? (
          <MetaMessengerOAuthConnect
            channel={channel}
            disabled={planLocked}
            onSuccess={onSaved}
            className={classes.oauthBtn}
          />
        ) : (
          <Box display="flex" flexDirection="column" style={{ gap: 10, width: "100%", maxWidth: 420, textAlign: "left" }}>
            <TextField
              size="small"
              variant="outlined"
              label={channel === "instagram" ? "Instagram User ID *" : "Facebook Page ID *"}
              value={manualAccountId}
              onChange={(e) => setManualAccountId(e.target.value)}
            />
            <TextField
              size="small"
              variant="outlined"
              label="Nome da conexão (opcional)"
              value={manualName}
              onChange={(e) => setManualName(e.target.value)}
            />
            <TextField
              size="small"
              variant="outlined"
              label="Access Token (long-lived)"
              value={manualToken}
              onChange={(e) => setManualToken(e.target.value)}
            />
            <Button
              variant="contained"
              color="primary"
              disabled={savingManual || planLocked || !manualAccountId.trim() || !manualToken.trim()}
              onClick={async () => {
                setSavingManual(true);
                try {
                  await api.post("/whatsapp/", {
                    name: manualName.trim() || `${label} ${manualAccountId.slice(-4)}`,
                    channel,
                    status: "CONNECTED",
                    facebookPageUserId: manualAccountId.trim(),
                    facebookUserId: manualAccountId.trim(),
                    tokenMeta: manualToken.trim(),
                    facebookUserToken: manualToken.trim(),
                  });
                  toast.success(`Conexão ${label} salva!`);
                  onSaved?.();
                } catch (err) {
                  toast.error(err?.response?.data?.message || "Erro ao salvar conexão manual.");
                } finally {
                  setSavingManual(false);
                }
              }}
              style={{ textTransform: "none" }}
            >
              {savingManual ? "Conectando..." : "Salvar conexão manual"}
            </Button>
          </Box>
        )}
        <Divider style={{ width: "100%", maxWidth: 420, margin: "18px 0 8px" }} />
        <Typography variant="caption" color="textSecondary" style={{ maxWidth: 420 }}>
          Webhook Meta configurado em `/v1/meta/webhook` (WhatsApp Oficial, Instagram DM e Messenger).
        </Typography>
        {planLocked ? (
          <Typography className={classes.note}>
            Seu plano não inclui {label}. Atualize o plano para conectar.
          </Typography>
        ) : null}
      </Box>
    </ConnectionSetupFluid>
  );
}
