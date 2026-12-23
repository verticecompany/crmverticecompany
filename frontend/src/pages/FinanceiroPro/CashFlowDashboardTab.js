import React, { useEffect, useState } from "react";
import { Box, Paper, Table, TableBody, TableCell, TableHead, TableRow, Typography } from "@material-ui/core";
import phase5Service from "../../services/phase5Service";

export default function CashFlowDashboardTab() {
  const [cf, setCf] = useState(null);

  useEffect(() => {
    phase5Service.getCashFlow({}).then(setCf).catch(() => setCf(null));
  }, []);

  return (
    <Box display="grid" style={{ gap: 16 }}>
      <Box display="grid" style={{ gap: 12, gridTemplateColumns: "repeat(auto-fit, minmax(175px, 1fr))" }}>
        <Paper style={{ padding: 14 }}>
          <Typography variant="caption" color="textSecondary">Saldo Total Bancos</Typography>
          <Typography variant="h5" style={{ fontWeight: 700, color: "#1D4ED8" }}>
            R$ {Number(cf?.totalBankBalance || 0).toFixed(2)}
          </Typography>
        </Paper>
        <Paper style={{ padding: 14 }}>
          <Typography variant="caption" color="textSecondary">Recebido (Realizado)</Typography>
          <Typography variant="h5" style={{ fontWeight: 700, color: "#15803D" }}>
            R$ {Number(cf?.realizedIn || 0).toFixed(2)}
          </Typography>
        </Paper>
        <Paper style={{ padding: 14 }}>
          <Typography variant="caption" color="textSecondary">Pago (Realizado)</Typography>
          <Typography variant="h5" style={{ fontWeight: 700, color: "#B91C1C" }}>
            R$ {Number(cf?.realizedOut || 0).toFixed(2)}
          </Typography>
        </Paper>
        <Paper style={{ padding: 14 }}>
          <Typography variant="caption" color="textSecondary">Resultado Realizado</Typography>
          <Typography variant="h5" style={{ fontWeight: 700 }}>
            R$ {Number(cf?.realizedNet || 0).toFixed(2)}
          </Typography>
        </Paper>
        <Paper style={{ padding: 14 }}>
          <Typography variant="caption" color="textSecondary">Resultado Previsto</Typography>
          <Typography variant="h5" style={{ fontWeight: 700 }}>
            R$ {Number(cf?.projectedNet || 0).toFixed(2)}
          </Typography>
        </Paper>
      </Box>

      <Paper style={{ padding: 16, overflowX: "auto" }}>
        <Typography variant="subtitle1" style={{ fontWeight: 700, marginBottom: 10 }}>
          Fluxo de Caixa Diário — Realizado x Previsto
        </Typography>
        <Table size="small">
          <TableHead>
            <TableRow>
              <TableCell>Data</TableCell>
              <TableCell align="right">Entradas Previstas</TableCell>
              <TableCell align="right">Entradas Realizadas</TableCell>
              <TableCell align="right">Saídas Previstas</TableCell>
              <TableCell align="right">Saídas Realizadas</TableCell>
            </TableRow>
          </TableHead>
          <TableBody>
            {(cf?.dailySeries || []).map((row) => (
              <TableRow key={row.date}>
                <TableCell>{row.date}</TableCell>
                <TableCell align="right">R$ {Number(row.projectedIn || 0).toFixed(2)}</TableCell>
                <TableCell align="right" style={{ color: "#15803D" }}>R$ {Number(row.realizedIn || 0).toFixed(2)}</TableCell>
                <TableCell align="right">R$ {Number(row.projectedOut || 0).toFixed(2)}</TableCell>
                <TableCell align="right" style={{ color: "#B91C1C" }}>R$ {Number(row.realizedOut || 0).toFixed(2)}</TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </Paper>
    </Box>
  );
}
