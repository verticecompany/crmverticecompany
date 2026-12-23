import React, { useEffect, useState } from "react";
import { useParams } from "react-router-dom";
import { Box, Paper, Typography } from "@material-ui/core";
import phase6Service from "../../services/phase6Service";

export default function PublicEmbedWidgetPage() {
  const { key } = useParams();
  const [cfg, setCfg] = useState(null);
  const [err, setErr] = useState("");

  useEffect(() => {
    phase6Service
      .publicAccessEmbed(key, window.location.origin)
      .then(setCfg)
      .catch((e) => setErr(e?.response?.data?.message || "Widget indisponível ou domínio não autorizado."));
  }, [key]);

  if (err) {
    return (
      <Box p={3}>
        <Paper style={{ padding: 16 }}>
          <Typography color="error">{err}</Typography>
        </Paper>
      </Box>
    );
  }

  return (
    <Box p={2} style={{ minHeight: "100vh", backgroundColor: "#F8FAFC" }}>
      <Paper style={{ borderRadius: 12, overflow: "hidden" }}>
        <Box p={2} style={{ backgroundColor: cfg?.themeColor || "#2563EB", color: "#fff" }}>
          <Typography variant="subtitle1" style={{ fontWeight: 700 }}>{cfg?.name || "Atendimento Vértice"}</Typography>
        </Box>
        <Box p={2}>
          <Typography variant="body2">{cfg?.welcomeText || "Olá! Envie sua mensagem para iniciar."}</Typography>
        </Box>
      </Paper>
    </Box>
  );
}
