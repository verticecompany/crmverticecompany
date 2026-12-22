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
  Typography
} from "@material-ui/core";
import phase4Service from "../../services/phase4Service";

export default function SchedulingReportsTab() {
  const [report, setReport] = useState(null);

  const load = async () => {
    try {
      const data = await phase4Service.getSchedulingReports({});
      setReport(data);
    } catch {
      setReport(null);
    }
  };

  useEffect(() => {
    load();
  }, []);

  const exportCsv = () => {
    if (!report) return;
    const rows = [
      ["Profissional", "Total", "Realizados", "No-Show", "Cancelados", "Receita R$"],
      ...(report.byProfessional || []).map((r) => [
        r.professional,
        r.total,
        r.completed,
        r.noShow,
        r.canceled,
        Number(r.revenue || 0).toFixed(2)
      ])
    ];
    const csv = rows.map((r) => r.map((v) => `"${String(v).replace(/"/g, '""')}"`).join(",")).join("\n");
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "relatorio-agendamentos-pro.csv";
    a.click();
    URL.revokeObjectURL(url);
  };

  const s = report?.summary || {};

  return (
    <Box display="grid" style={{ gap: 16 }}>
      <Box display="flex" justifyContent="space-between" alignItems="center">
        <Typography variant="subtitle1" style={{ fontWeight: 700 }}>
          Relatórios de Ocupação, No-Show e Receita
        </Typography>
        <Box display="flex" style={{ gap: 8 }}>
          <Button size="small" variant="outlined" onClick={load}>Atualizar</Button>
          <Button size="small" variant="contained" color="primary" onClick={exportCsv}>Exportar CSV</Button>
        </Box>
      </Box>

      <Box display="grid" style={{ gap: 12, gridTemplateColumns: "repeat(auto-fit, minmax(170px, 1fr))" }}>
        <Paper style={{ padding: 14 }}>
          <Typography variant="caption" color="textSecondary">Total Agendamentos</Typography>
          <Typography variant="h5" style={{ fontWeight: 700 }}>{s.total || 0}</Typography>
        </Paper>
        <Paper style={{ padding: 14 }}>
          <Typography variant="caption" color="textSecondary">Taxa de Ocupação</Typography>
          <Typography variant="h5" style={{ fontWeight: 700 }}>{s.occupancyRatePct || 0}%</Typography>
        </Paper>
        <Paper style={{ padding: 14 }}>
          <Typography variant="caption" color="textSecondary">Taxa de No-Show</Typography>
          <Typography variant="h5" style={{ fontWeight: 700, color: "#B45309" }}>{s.noShowRatePct || 0}%</Typography>
        </Paper>
        <Paper style={{ padding: 14 }}>
          <Typography variant="caption" color="textSecondary">Receita Realizada</Typography>
          <Typography variant="h5" style={{ fontWeight: 700, color: "#15803D" }}>
            R$ {Number(s.realizedRevenue || 0).toFixed(2)}
          </Typography>
        </Paper>
        <Paper style={{ padding: 14 }}>
          <Typography variant="caption" color="textSecondary">Receita Prevista</Typography>
          <Typography variant="h5" style={{ fontWeight: 700 }}>
            R$ {Number(s.projectedRevenue || 0).toFixed(2)}
          </Typography>
        </Paper>
      </Box>

      <Paper style={{ padding: 14, overflowX: "auto" }}>
        <Typography variant="subtitle2" gutterBottom>Desempenho por Profissional</Typography>
        <Table size="small">
          <TableHead>
            <TableRow>
              <TableCell>Profissional</TableCell>
              <TableCell align="right">Total</TableCell>
              <TableCell align="right">Realizados</TableCell>
              <TableCell align="right">No-Show</TableCell>
              <TableCell align="right">Cancelados</TableCell>
              <TableCell align="right">Receita</TableCell>
            </TableRow>
          </TableHead>
          <TableBody>
            {(report?.byProfessional || []).map((r, idx) => (
              <TableRow key={idx}>
                <TableCell>{r.professional}</TableCell>
                <TableCell align="right">{r.total}</TableCell>
                <TableCell align="right">{r.completed}</TableCell>
                <TableCell align="right">{r.noShow}</TableCell>
                <TableCell align="right">{r.canceled}</TableCell>
                <TableCell align="right">R$ {Number(r.revenue || 0).toFixed(2)}</TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </Paper>
    </Box>
  );
}
