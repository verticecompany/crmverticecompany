import React, { useEffect, useState } from "react";
import {
  Box,
  Button,
  Chip,
  LinearProgress,
  Paper,
  Typography
} from "@material-ui/core";
import { toast } from "react-toastify";
import phase4Service from "../../services/phase4Service";

const RISK_STYLE = {
  healthy: { label: "Saudável", bg: "#DCFCE7", color: "#15803D" },
  warning: { label: "Atenção (Risco)", bg: "#FEF3C7", color: "#B45309" },
  critical: { label: "Crítico (Pré-Bloqueio)", bg: "#FEE2E2", color: "#B91C1C" }
};

export default function HealthDashboardTab() {
  const [data, setData] = useState(null);
  const [syncing, setSyncing] = useState(false);

  const load = async () => {
    try {
      const res = await phase4Service.getHealthDashboard();
      setData(res);
    } catch {
      toast.error("Erro ao carregar saúde das instâncias.");
    }
  };

  useEffect(() => {
    load();
  }, []);

  const handleSync = async () => {
    setSyncing(true);
    try {
      const res = await phase4Service.syncHealth();
      toast.success(
        `Diagnóstico concluído (${res.snapshots?.length || 0} instâncias, ${res.preventiveAlerts?.length || 0} alerta(s)).`
      );
      await load();
    } catch (e) {
      toast.error(e?.response?.data?.message || "Erro ao sincronizar saúde.");
    } finally {
      setSyncing(false);
    }
  };

  const summary = data?.summary || { total: 0, healthy: 0, warning: 0, critical: 0 };

  return (
    <Box display="grid" style={{ gap: 16 }}>
      <Box display="flex" justifyContent="space-between" alignItems="center" flexWrap="wrap" style={{ gap: 8 }}>
        <Typography variant="subtitle1" style={{ fontWeight: 700 }}>
          Monitoramento de Saúde, Qualidade Meta e Risco de Bloqueio
        </Typography>
        <Button variant="contained" color="primary" onClick={handleSync} disabled={syncing}>
          {syncing ? "Analisando..." : "Atualizar Diagnóstico"}
        </Button>
      </Box>

      <Box display="grid" style={{ gap: 12, gridTemplateColumns: "repeat(auto-fit, minmax(160px, 1fr))" }}>
        <Paper style={{ padding: 14 }}>
          <Typography variant="caption" color="textSecondary">Total de Instâncias</Typography>
          <Typography variant="h5" style={{ fontWeight: 700 }}>{summary.total}</Typography>
        </Paper>
        <Paper style={{ padding: 14 }}>
          <Typography variant="caption" color="textSecondary">Saudáveis</Typography>
          <Typography variant="h5" style={{ fontWeight: 700, color: "#15803D" }}>{summary.healthy}</Typography>
        </Paper>
        <Paper style={{ padding: 14 }}>
          <Typography variant="caption" color="textSecondary">Em Risco (Atenção)</Typography>
          <Typography variant="h5" style={{ fontWeight: 700, color: "#B45309" }}>{summary.warning}</Typography>
        </Paper>
        <Paper style={{ padding: 14 }}>
          <Typography variant="caption" color="textSecondary">Críticas (Pré-bloqueio)</Typography>
          <Typography variant="h5" style={{ fontWeight: 700, color: "#B91C1C" }}>{summary.critical}</Typography>
        </Paper>
      </Box>

      {(data?.activeAlerts || []).length > 0 && (
        <Paper style={{ padding: 14, backgroundColor: "#FEF2F2", border: "1px solid #FECACA" }}>
          <Typography variant="subtitle2" style={{ color: "#991B1B", fontWeight: 700 }}>
            Alertas Preventivos Antes do Bloqueio ({data.activeAlerts.length})
          </Typography>
          {data.activeAlerts.map((al) => (
            <Typography key={al.whatsappId} variant="body2" style={{ marginTop: 4 }}>
              • <strong>{al.name}</strong> (risco {al.riskScore}/100): {al.recommendations?.[0]}
            </Typography>
          ))}
        </Paper>
      )}

      <Box display="grid" style={{ gap: 12, gridTemplateColumns: "repeat(auto-fit, minmax(310px, 1fr))" }}>
        {(data?.instances || []).map(({ whatsapp, snapshot }) => {
          const rm = RISK_STYLE[snapshot.riskLevel] || RISK_STYLE.healthy;
          return (
            <Paper key={whatsapp.id} style={{ padding: 16 }}>
              <Box display="flex" justifyContent="space-between" alignItems="center" mb={1}>
                <Box>
                  <Typography variant="subtitle1" style={{ fontWeight: 700 }}>{whatsapp.name}</Typography>
                  <Typography variant="caption" color="textSecondary">
                    {whatsapp.channel} • {whatsapp.number || "Sem número"} • {whatsapp.status}
                  </Typography>
                </Box>
                <Chip size="small" label={rm.label} style={{ backgroundColor: rm.bg, color: rm.color, fontWeight: 600 }} />
              </Box>

              <Box display="flex" flexWrap="wrap" style={{ gap: 6, marginBottom: 10 }}>
                <Chip size="small" variant="outlined" label={`Qualidade: ${snapshot.qualityRating || "UNKNOWN"}`} />
                <Chip size="small" variant="outlined" label={`Tier: ${snapshot.messagingLimit || "N/D"}`} />
                <Chip size="small" variant="outlined" label={`Falha 24h: ${snapshot.failureRate24h || 0}%`} />
              </Box>

              <Typography variant="caption">Índice de Risco: {snapshot.riskScore}/100</Typography>
              <LinearProgress
                variant="determinate"
                value={Number(snapshot.riskScore || 0)}
                style={{ marginTop: 4, marginBottom: 10, height: 6, borderRadius: 4 }}
              />

              <Typography variant="caption" color="textSecondary" display="block">Recomendações:</Typography>
              {(snapshot.recommendations || []).map((rec, idx) => (
                <Typography key={idx} variant="body2" style={{ fontSize: 12, marginTop: 2 }}>
                  - {rec}
                </Typography>
              ))}
            </Paper>
          );
        })}
      </Box>
    </Box>
  );
}
