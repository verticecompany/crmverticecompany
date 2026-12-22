import React, { useEffect, useState } from "react";
import { useHistory } from "react-router-dom";
import {
  Box,
  Button,
  Chip,
  Grid,
  MenuItem,
  Paper,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableRow,
  TextField,
  Typography
} from "@material-ui/core";
import { Download, Printer, Search } from "lucide-react";
import conversasProService from "../../services/conversasProService";
import { toast } from "react-toastify";

export default function HistoryExportTab() {
  const history = useHistory();
  const [filters, setFilters] = useState({
    protocol: "",
    contactSearch: "",
    messageSearch: "",
    status: "",
    sentiment: "",
    slaBreached: "",
    dateFrom: "",
    dateTo: ""
  });
  const [data, setData] = useState({ total: 0, records: [] });

  const search = async () => {
    try {
      const res = await conversasProService.searchHistory(filters);
      setData(res || { total: 0, records: [] });
    } catch (err) {
      toast.error(err?.response?.data?.message || "Erro ao buscar histórico.");
    }
  };

  useEffect(() => {
    search();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const exportCsv = () => {
    const rows = data.records || [];
    const header = ["Protocolo", "Data", "Contato", "Telefone", "Departamento", "Atendente", "Status", "Sentimento", "SLA_Violado"];
    const lines = rows.map((r) =>
      [
        r.protocol,
        new Date(r.createdAt).toLocaleString("pt-BR"),
        r.contact?.name || "",
        r.contact?.number || "",
        r.queue?.name || "",
        r.user?.name || "",
        r.status,
        r.sentiment || "neutral",
        r.slaBreached ? "Sim" : "Não"
      ]
        .map((val) => `"${String(val || "").replace(/"/g, '""')}"`)
        .join(",")
    );
    const csv = [header.join(","), ...lines].join("\n");
    const blob = new Blob(["\uFEFF" + csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `historico-conversas-${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const exportPdfPrint = () => {
    const rows = data.records || [];
    const html = `<html><head><title>Histórico de Conversas</title><style>
      body{font-family:Arial,sans-serif;padding:24px;color:#111}
      table{width:100%;border-collapse:collapse;font-size:12px}
      th,td{border:1px solid #cbd5e1;padding:6px 8px;text-align:left}
      th{background:#f1f5f9}
    </style></head><body>
      <h2>Relatório de Histórico de Conversas (${rows.length})</h2>
      <table><thead><tr><th>Protocolo</th><th>Data</th><th>Contato</th><th>Fila</th><th>Atendente</th><th>Status</th><th>Sentimento</th><th>SLA</th></tr></thead>
      <tbody>${rows
        .map(
          (r) =>
            `<tr><td>${r.protocol}</td><td>${new Date(r.createdAt).toLocaleString("pt-BR")}</td><td>${
              r.contact?.name || ""
            } (${r.contact?.number || ""})</td><td>${r.queue?.name || "—"}</td><td>${
              r.user?.name || "—"
            }</td><td>${r.status}</td><td>${r.sentiment || "neutral"}</td><td>${
              r.slaBreached ? "Violado" : "OK"
            }</td></tr>`
        )
        .join("")}</tbody></table></body></html>`;
    const w = window.open("", "_blank");
    if (w) {
      w.document.write(html);
      w.document.close();
      w.focus();
      w.print();
    }
  };

  return (
    <Box p={2} display="flex" flexDirection="column" gridGap={16}>
      <Paper variant="outlined" style={{ padding: 16, borderRadius: 12 }}>
        <Box display="flex" justifyContent="space-between" alignItems="center" mb={2} flexWrap="wrap" gridGap={10}>
          <Typography variant="h6" style={{ fontWeight: 700 }}>
            Histórico Completo com Protocolo & Busca em Mensagens
          </Typography>
          <Box display="flex" gridGap={8}>
            <Button variant="outlined" startIcon={<Download size={15} />} onClick={exportCsv}>
              Exportar CSV
            </Button>
            <Button variant="outlined" startIcon={<Printer size={15} />} onClick={exportPdfPrint}>
              Exportar PDF
            </Button>
          </Box>
        </Box>

        <Grid container spacing={1.5}>
          <Grid item xs={12} sm={3}>
            <TextField
              label="Protocolo"
              fullWidth
              size="small"
              variant="outlined"
              value={filters.protocol}
              onChange={(e) => setFilters({ ...filters, protocol: e.target.value })}
            />
          </Grid>
          <Grid item xs={12} sm={3}>
            <TextField
              label="Contato / Telefone"
              fullWidth
              size="small"
              variant="outlined"
              value={filters.contactSearch}
              onChange={(e) => setFilters({ ...filters, contactSearch: e.target.value })}
            />
          </Grid>
          <Grid item xs={12} sm={3}>
            <TextField
              label="Buscar dentro das mensagens"
              fullWidth
              size="small"
              variant="outlined"
              value={filters.messageSearch}
              onChange={(e) => setFilters({ ...filters, messageSearch: e.target.value })}
            />
          </Grid>
          <Grid item xs={12} sm={3}>
            <TextField
              select
              label="Status"
              fullWidth
              size="small"
              variant="outlined"
              value={filters.status}
              onChange={(e) => setFilters({ ...filters, status: e.target.value })}
            >
              <MenuItem value="">Todos</MenuItem>
              <MenuItem value="pending">Aguardando</MenuItem>
              <MenuItem value="open">Em Atendimento</MenuItem>
              <MenuItem value="closed">Finalizado</MenuItem>
            </TextField>
          </Grid>
          <Grid item xs={6} sm={3}>
            <TextField
              select
              label="Sentimento"
              fullWidth
              size="small"
              variant="outlined"
              value={filters.sentiment}
              onChange={(e) => setFilters({ ...filters, sentiment: e.target.value })}
            >
              <MenuItem value="">Todos</MenuItem>
              <MenuItem value="positive">Positivo</MenuItem>
              <MenuItem value="neutral">Neutro</MenuItem>
              <MenuItem value="negative">Negativo</MenuItem>
            </TextField>
          </Grid>
          <Grid item xs={6} sm={3}>
            <TextField
              type="date"
              label="De"
              fullWidth
              size="small"
              variant="outlined"
              InputLabelProps={{ shrink: true }}
              value={filters.dateFrom}
              onChange={(e) => setFilters({ ...filters, dateFrom: e.target.value })}
            />
          </Grid>
          <Grid item xs={6} sm={3}>
            <TextField
              type="date"
              label="Até"
              fullWidth
              size="small"
              variant="outlined"
              InputLabelProps={{ shrink: true }}
              value={filters.dateTo}
              onChange={(e) => setFilters({ ...filters, dateTo: e.target.value })}
            />
          </Grid>
          <Grid item xs={6} sm={3}>
            <Button
              fullWidth
              variant="contained"
              color="primary"
              style={{ height: 40 }}
              startIcon={<Search size={15} />}
              onClick={search}
            >
              Filtrar ({data.total})
            </Button>
          </Grid>
        </Grid>
      </Paper>

      <Paper variant="outlined" style={{ borderRadius: 12 }}>
        <TableContainer>
          <Table size="small">
            <TableHead>
              <TableRow>
                <TableCell>Protocolo</TableCell>
                <TableCell>Data</TableCell>
                <TableCell>Contato</TableCell>
                <TableCell>Departamento</TableCell>
                <TableCell>Atendente</TableCell>
                <TableCell>Status</TableCell>
                <TableCell>Sentimento</TableCell>
                <TableCell>SLA</TableCell>
                <TableCell align="right">Abrir</TableCell>
              </TableRow>
            </TableHead>
            <TableBody>
              {(data.records || []).length === 0 ? (
                <TableRow>
                  <TableCell colSpan={9} align="center">Nenhum atendimento encontrado com esses filtros.</TableCell>
                </TableRow>
              ) : (
                (data.records || []).map((r) => (
                  <TableRow key={r.id} hover>
                    <TableCell><strong>{r.protocol}</strong></TableCell>
                    <TableCell>{new Date(r.createdAt).toLocaleString("pt-BR")}</TableCell>
                    <TableCell>{r.contact?.name || "—"} ({r.contact?.number})</TableCell>
                    <TableCell>{r.queue?.name || "—"}</TableCell>
                    <TableCell>{r.user?.name || "—"}</TableCell>
                    <TableCell><Chip size="small" label={r.status} /></TableCell>
                    <TableCell><Chip size="small" label={r.sentiment || "neutral"} /></TableCell>
                    <TableCell>
                      <Chip size="small" label={r.slaBreached ? "Violado" : "Dentro"} color={r.slaBreached ? "secondary" : "default"} />
                    </TableCell>
                    <TableCell align="right">
                      <Button size="small" variant="outlined" onClick={() => history.push(`/tickets/${r.id}`)}>
                        Ver Chat
                      </Button>
                    </TableCell>
                  </TableRow>
                ))
              )}
            </TableBody>
          </Table>
        </TableContainer>
      </Paper>
    </Box>
  );
}
