import React, { useEffect, useState } from "react";
import { Box, Button, Paper, Typography } from "@material-ui/core";
import { toast } from "react-toastify";
import phase5Service from "../../services/phase5Service";

export default function DashboardMrrTab() {
  const [data, setData] = useState(null);
  const [running, setRunning] = useState(false);

  const load = async () => {
    try {
      const res = await phase5Service.getWlDashboard();
      setData(res);
    } catch {
      toast.error("Erro ao carregar dashboard MRR.");
    }
  };

  useEffect(() => {
    load();
  }, []);

  const handleTurn = async () => {
    setRunning(true);
    try {
      const periodMonth = new Date().toISOString().slice(0, 7);
      const res = await phase5Service.runMonthlyBilling({ periodMonth });
      const created = (res.results || []).filter((r) => !r.skipped).length;
      const skipped = (res.results || []).filter((r) => r.skipped).length;
      toast.success(`Virada ${periodMonth}: ${created} apurado(s), ${skipped} protegido(s)/ignorado(s).`);
      load();
    } catch (e) {
      toast.error(e?.response?.data?.message || "Erro na apuração mensal.");
    } finally {
      setRunning(false);
    }
  };

  const k = data?.kpis || {};

  return (
    <Box display="grid" style={{ gap: 16 }}>
      <Box display="flex" justifyContent="space-between" alignItems="center" flexWrap="wrap" style={{ gap: 8 }}>
        <Typography variant="subtitle1" style={{ fontWeight: 700 }}>
          Indicadores White-Label: MRR, Margem, Churn e Pendências
        </Typography>
        <Box display="flex" style={{ gap: 8 }}>
          <Button
            size="small"
            variant="outlined"
            onClick={async () => {
              const c = await phase5Service.runCollectionCadence();
              toast.success(`Cadência executada: ${c.remindersQueued} aviso(s), ${c.markedOverdue} vencida(s).`);
              load();
            }}
          >
            Executar Cadência Cobrança
          </Button>
          <Button size="small" variant="contained" color="primary" onClick={handleTurn} disabled={running}>
            {running ? "Apurando..." : "Executar Virada do Mês"}
          </Button>
        </Box>
      </Box>

      <Box display="grid" style={{ gap: 12, gridTemplateColumns: "repeat(auto-fit, minmax(175px, 1fr))" }}>
        <Paper style={{ padding: 14 }}>
          <Typography variant="caption" color="textSecondary">MRR Ativo</Typography>
          <Typography variant="h5" style={{ fontWeight: 700, color: "#15803D" }}>
            R$ {Number(k.mrr || 0).toFixed(2)}
          </Typography>
        </Paper>
        <Paper style={{ padding: 14 }}>
          <Typography variant="caption" color="textSecondary">Faturado no Mês</Typography>
          <Typography variant="h5" style={{ fontWeight: 700 }}>R$ {Number(k.totalBilledMonth || 0).toFixed(2)}</Typography>
        </Paper>
        <Paper style={{ padding: 14 }}>
          <Typography variant="caption" color="textSecondary">Margem Líquida</Typography>
          <Typography variant="h5" style={{ fontWeight: 700 }}>
            R$ {Number(k.totalMarginMonth || 0).toFixed(2)} ({k.marginPct || 0}%)
          </Typography>
        </Paper>
        <Paper style={{ padding: 14 }}>
          <Typography variant="caption" color="textSecondary">Churn</Typography>
          <Typography variant="h5" style={{ fontWeight: 700, color: "#B91C1C" }}>{k.churnPct || 0}%</Typography>
        </Paper>
        <Paper style={{ padding: 14 }}>
          <Typography variant="caption" color="textSecondary">Assinaturas Ativas / Trial</Typography>
          <Typography variant="h5" style={{ fontWeight: 700 }}>{k.activeCount || 0} / {k.trialCount || 0}</Typography>
        </Paper>
      </Box>

      <Paper style={{ padding: 16 }}>
        <Typography variant="subtitle2" style={{ fontWeight: 700, marginBottom: 8 }}>
          Alertas de Pendência e Auditoria Preventiva
        </Typography>
        {(data?.pendingAlerts || []).length === 0 ? (
          <Typography variant="body2" color="textSecondary">
            Nenhuma pendência crítica detectada no momento.
          </Typography>
        ) : (
          data.pendingAlerts.map((al, i) => (
            <Typography key={i} variant="body2" style={{ color: "#B45309", marginBottom: 4 }}>
              • {al}
            </Typography>
          ))
        )}
      </Paper>
    </Box>
  );
}
