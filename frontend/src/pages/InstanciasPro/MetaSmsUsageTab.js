import React, { useEffect, useState } from "react";
import {
  Box,
  Button,
  Paper,
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableRow,
  TextField,
  Typography
} from "@material-ui/core";
import { toast } from "react-toastify";
import phase4Service from "../../services/phase4Service";

const CAT_LABELS = {
  marketing: "Meta Marketing",
  utility: "Meta Utilidade",
  authentication: "Meta Autenticação",
  service: "Meta Serviço (24h Gratuita)",
  sms: "SMS"
};

export default function MetaSmsUsageTab() {
  const [usage, setUsage] = useState(null);
  const [budgetForm, setBudgetForm] = useState({
    monthlyBudgetBrl: 500,
    currentBalanceBrl: 500,
    alertThresholdPct: 80,
    usdToBrl: 5.8
  });

  const load = async () => {
    try {
      const res = await phase4Service.getUsageSummary();
      setUsage(res);
      if (res?.config) setBudgetForm(res.config);
    } catch {
      toast.error("Erro ao carregar consumo Meta/SMS.");
    }
  };

  useEffect(() => {
    load();
  }, []);

  const handleSaveBudget = async (e) => {
    e.preventDefault();
    try {
      await phase4Service.updateUsageBudget(budgetForm);
      toast.success("Configuração de saldo e alerta salva!");
      load();
    } catch {
      toast.error("Erro ao salvar orçamento.");
    }
  };

  return (
    <Box display="grid" style={{ gap: 16 }}>
      {usage?.balanceAlert && (
        <Paper style={{ padding: 14, backgroundColor: "#FEF3C7", border: "1px solid #FDE68A" }}>
          <Typography variant="subtitle2" style={{ color: "#92400E", fontWeight: 700 }}>
            {usage.alertMessage}
          </Typography>
        </Paper>
      )}

      <Box display="grid" style={{ gap: 12, gridTemplateColumns: "repeat(auto-fit, minmax(170px, 1fr))" }}>
        <Paper style={{ padding: 14 }}>
          <Typography variant="caption" color="textSecondary">Gasto no Mês</Typography>
          <Typography variant="h5" style={{ fontWeight: 700 }}>
            R$ {Number(usage?.totalCostBrl || 0).toFixed(2)}
          </Typography>
        </Paper>
        <Paper style={{ padding: 14 }}>
          <Typography variant="caption" color="textSecondary">Saldo Estimado</Typography>
          <Typography variant="h5" style={{ fontWeight: 700, color: usage?.balanceAlert ? "#B91C1C" : "#15803D" }}>
            R$ {Number(usage?.remainingBalance || 0).toFixed(2)}
          </Typography>
        </Paper>
        <Paper style={{ padding: 14 }}>
          <Typography variant="caption" color="textSecondary">Orçamento Utilizado</Typography>
          <Typography variant="h5" style={{ fontWeight: 700 }}>{usage?.consumedPct || 0}%</Typography>
        </Paper>
        <Paper style={{ padding: 14 }}>
          <Typography variant="caption" color="textSecondary">Mensagens Contabilizadas</Typography>
          <Typography variant="h5" style={{ fontWeight: 700 }}>{usage?.totalQuantity || 0}</Typography>
        </Paper>
      </Box>

      <Paper style={{ padding: 16 }}>
        <Typography variant="subtitle1" style={{ fontWeight: 700, marginBottom: 10 }}>
          Alertas de Saldo e Orçamento Mensal
        </Typography>
        <form onSubmit={handleSaveBudget} style={{ display: "grid", gap: 10, gridTemplateColumns: "repeat(auto-fit, minmax(170px, 1fr))" }}>
          <TextField label="Orçamento Mensal (R$)" type="number" size="small" variant="outlined" value={budgetForm.monthlyBudgetBrl} onChange={(e) => setBudgetForm({ ...budgetForm, monthlyBudgetBrl: Number(e.target.value) })} />
          <TextField label="Saldo Recarregado (R$)" type="number" size="small" variant="outlined" value={budgetForm.currentBalanceBrl} onChange={(e) => setBudgetForm({ ...budgetForm, currentBalanceBrl: Number(e.target.value) })} />
          <TextField label="Alerta a partir de (%)" type="number" size="small" variant="outlined" value={budgetForm.alertThresholdPct} onChange={(e) => setBudgetForm({ ...budgetForm, alertThresholdPct: Number(e.target.value) })} />
          <TextField label="Cotação USD/BRL" type="number" step="0.01" size="small" variant="outlined" value={budgetForm.usdToBrl} onChange={(e) => setBudgetForm({ ...budgetForm, usdToBrl: Number(e.target.value) })} />
          <Button type="submit" variant="contained" color="primary">Salvar Limites</Button>
        </form>
      </Paper>

      <Paper style={{ overflowX: "auto" }}>
        <Table size="small">
          <TableHead>
            <TableRow>
              <TableCell>Categoria</TableCell>
              <TableCell align="right">Quantidade</TableCell>
              <TableCell align="right">Custo USD</TableCell>
              <TableCell align="right">Custo BRL</TableCell>
            </TableRow>
          </TableHead>
          <TableBody>
            {Object.entries(usage?.byCategory || {}).map(([cat, row]) => (
              <TableRow key={cat}>
                <TableCell>{CAT_LABELS[cat] || cat}</TableCell>
                <TableCell align="right">{row.quantity}</TableCell>
                <TableCell align="right">US$ {Number(row.costUsd || 0).toFixed(4)}</TableCell>
                <TableCell align="right">R$ {Number(row.costBrl || 0).toFixed(2)}</TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </Paper>
    </Box>
  );
}
