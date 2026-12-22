import React, { useEffect, useState } from "react";
import {
  Box,
  Button,
  Card,
  CardContent,
  Chip,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  Grid,
  IconButton,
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
import { Download, Mail, Plus, Printer, Send, Trash2 } from "lucide-react";
import crmProService from "../../services/crmProService";
import { toast } from "react-toastify";

const formatBRL = (v) => Number(v || 0).toLocaleString("pt-BR", { style: "currency", currency: "BRL" });

export default function ForecastReportsTab({ onChanged }) {
  const [report, setReport] = useState(null);
  const [scheduled, setScheduled] = useState([]);
  const [lossReasons, setLossReasons] = useState([]);
  const [since, setSince] = useState("");
  const [until, setUntil] = useState("");
  const [newReason, setNewReason] = useState({ name: "", category: "price" });
  const [schedOpen, setSchedOpen] = useState(false);
  const [schedForm, setSchedForm] = useState({
    name: "",
    reportType: "sales",
    frequency: "weekly",
    emailsCsv: ""
  });

  const loadAll = async () => {
    try {
      const [rep, sch, lr] = await Promise.all([
        crmProService.getReportsForecast({ since: since || undefined, until: until || undefined }),
        crmProService.listScheduledReports(),
        crmProService.listLossReasons()
      ]);
      setReport(rep || {});
      setScheduled(Array.isArray(sch) ? sch : []);
      setLossReasons(Array.isArray(lr) ? lr : []);
    } catch (err) {
      toast.error(err?.response?.data?.message || "Erro ao carregar forecast e relatórios.");
    }
  };

  useEffect(() => {
    loadAll();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const exportCsv = () => {
    const leads = report?.leads || [];
    const header = ["Oportunidade", "Etapa", "Origem", "Vendedor", "Valor", "Probabilidade%", "Forecast", "MotivoPerda"];
    const rows = leads.map((l) =>
      [
        l.name,
        l.status,
        l.origin || "",
        l.responsible?.name || "",
        l.value || 0,
        l.winProbability || 0,
        l.weightedValue || 0,
        l.lossReason || ""
      ]
        .map((v) => `"${String(v).replace(/"/g, '""')}"`)
        .join(",")
    );
    const blob = new Blob(["\uFEFF" + [header.join(","), ...rows].join("\n")], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `crm-forecast-${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const printPdf = () => {
    const s = report?.summary || {};
    const html = `<html><head><title>Relatório CRM Pro</title><style>body{font-family:Arial,sans-serif;padding:24px}table{width:100%;border-collapse:collapse;margin-top:14px;font-size:12px}th,td{border:1px solid #cbd5e1;padding:6px;text-align:left}</style></head><body>
      <h2>Relatório Gerencial de Vendas & Forecast</h2>
      <p>Pipeline Aberto: ${formatBRL(s.openTotal)} | Forecast Ponderado: ${formatBRL(s.weightedForecast)} | Vendas: ${s.wonCount} (${formatBRL(s.wonTotal)}) | Perdas: ${s.lostCount}</p>
      <table><thead><tr><th>Oportunidade</th><th>Etapa</th><th>Origem</th><th>Vendedor</th><th>Valor</th><th>Forecast</th></tr></thead>
      <tbody>${(report?.leads || []).slice(0, 200).map((l) => `<tr><td>${l.name}</td><td>${l.status}</td><td>${l.origin || "—"}</td><td>${l.responsible?.name || "—"}</td><td>${formatBRL(l.value)}</td><td>${formatBRL(l.weightedValue)}</td></tr>`).join("")}</tbody></table></body></html>`;
    const w = window.open("", "_blank");
    if (w) {
      w.document.write(html);
      w.document.close();
      w.focus();
      w.print();
    }
  };

  const s = report?.summary || {};

  return (
    <Box p={2} display="flex" flexDirection="column" gridGap={18}>
      <Paper variant="outlined" style={{ padding: 14, borderRadius: 12 }}>
        <Box display="flex" justifyContent="space-between" alignItems="center" flexWrap="wrap" gridGap={10}>
          <Box display="flex" gridGap={8} alignItems="center" flexWrap="wrap">
            <TextField type="date" label="De" size="small" variant="outlined" InputLabelProps={{ shrink: true }} value={since} onChange={(e) => setSince(e.target.value)} />
            <TextField type="date" label="Até" size="small" variant="outlined" InputLabelProps={{ shrink: true }} value={until} onChange={(e) => setUntil(e.target.value)} />
            <Button variant="contained" color="primary" onClick={loadAll}>Filtrar</Button>
          </Box>
          <Box display="flex" gridGap={8}>
            <Button variant="outlined" startIcon={<Download size={15} />} onClick={exportCsv}>Exportar CSV</Button>
            <Button variant="outlined" startIcon={<Printer size={15} />} onClick={printPdf}>Exportar PDF</Button>
            <Button variant="outlined" startIcon={<Mail size={15} />} onClick={() => setSchedOpen(true)}>Agendar Envio</Button>
          </Box>
        </Box>
      </Paper>

      <Grid container spacing={2}>
        <Grid item xs={6} sm={4} md={2}>
          <Card variant="outlined" style={{ borderRadius: 12 }}>
            <CardContent style={{ padding: 14 }}>
              <Typography variant="caption" color="textSecondary">Pipeline Aberto</Typography>
              <Typography variant="h6" style={{ fontWeight: 700 }}>{formatBRL(s.openTotal)}</Typography>
            </CardContent>
          </Card>
        </Grid>
        <Grid item xs={6} sm={4} md={2}>
          <Card variant="outlined" style={{ borderRadius: 12 }}>
            <CardContent style={{ padding: 14 }}>
              <Typography variant="caption" color="textSecondary">Forecast Ponderado</Typography>
              <Typography variant="h6" style={{ fontWeight: 700, color: "#2563eb" }}>{formatBRL(s.weightedForecast)}</Typography>
            </CardContent>
          </Card>
        </Grid>
        <Grid item xs={6} sm={4} md={2}>
          <Card variant="outlined" style={{ borderRadius: 12 }}>
            <CardContent style={{ padding: 14 }}>
              <Typography variant="caption" color="textSecondary">Vendas Ganhas</Typography>
              <Typography variant="h6" style={{ fontWeight: 700, color: "#16a34a" }}>{s.wonCount ?? 0} ({formatBRL(s.wonTotal)})</Typography>
            </CardContent>
          </Card>
        </Grid>
        <Grid item xs={6} sm={4} md={2}>
          <Card variant="outlined" style={{ borderRadius: 12 }}>
            <CardContent style={{ padding: 14 }}>
              <Typography variant="caption" color="textSecondary">Perdidas</Typography>
              <Typography variant="h6" style={{ fontWeight: 700, color: "#dc2626" }}>{s.lostCount ?? 0} ({formatBRL(s.lostTotal)})</Typography>
            </CardContent>
          </Card>
        </Grid>
        <Grid item xs={6} sm={4} md={2}>
          <Card variant="outlined" style={{ borderRadius: 12 }}>
            <CardContent style={{ padding: 14 }}>
              <Typography variant="caption" color="textSecondary">Win Rate</Typography>
              <Typography variant="h6" style={{ fontWeight: 700 }}>{s.winRate ?? 0}%</Typography>
            </CardContent>
          </Card>
        </Grid>
        <Grid item xs={6} sm={4} md={2}>
          <Card variant="outlined" style={{ borderRadius: 12 }}>
            <CardContent style={{ padding: 14 }}>
              <Typography variant="caption" color="textSecondary">Oportunidades</Typography>
              <Typography variant="h6" style={{ fontWeight: 700 }}>{s.totalLeads ?? 0}</Typography>
            </CardContent>
          </Card>
        </Grid>
      </Grid>

      <Grid container spacing={2}>
        <Grid item xs={12} md={6}>
          <Paper variant="outlined" style={{ padding: 16, borderRadius: 12 }}>
            <Typography variant="subtitle1" style={{ fontWeight: 700, marginBottom: 8 }}>Por Vendedor</Typography>
            <Table size="small">
              <TableHead><TableRow><TableCell>Vendedor</TableCell><TableCell align="center">Total</TableCell><TableCell align="center">Ganhas</TableCell><TableCell align="right">Receita</TableCell></TableRow></TableHead>
              <TableBody>
                {(report?.bySeller || []).map((row) => (
                  <TableRow key={row.name}>
                    <TableCell>{row.name}</TableCell><TableCell align="center">{row.total}</TableCell><TableCell align="center">{row.won}</TableCell><TableCell align="right">{formatBRL(row.revenue)}</TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </Paper>
        </Grid>
        <Grid item xs={12} md={6}>
          <Paper variant="outlined" style={{ padding: 16, borderRadius: 12 }}>
            <Typography variant="subtitle1" style={{ fontWeight: 700, marginBottom: 8 }}>Por Origem</Typography>
            <Table size="small">
              <TableHead><TableRow><TableCell>Origem</TableCell><TableCell align="center">Total</TableCell><TableCell align="center">Ganhas</TableCell><TableCell align="right">Receita</TableCell></TableRow></TableHead>
              <TableBody>
                {(report?.byOrigin || []).map((row) => (
                  <TableRow key={row.origin}>
                    <TableCell>{row.origin}</TableCell><TableCell align="center">{row.total}</TableCell><TableCell align="center">{row.won}</TableCell><TableCell align="right">{formatBRL(row.revenue)}</TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </Paper>
        </Grid>
      </Grid>

      <Grid container spacing={2}>
        <Grid item xs={12} md={6}>
          <Paper variant="outlined" style={{ padding: 16, borderRadius: 12 }}>
            <Typography variant="subtitle1" style={{ fontWeight: 700, marginBottom: 10 }}>Motivos de Perda Estruturados</Typography>
            <Box display="flex" gridGap={8} mb={1.5}>
              <TextField size="small" variant="outlined" label="Novo motivo de perda" fullWidth value={newReason.name} onChange={(e) => setNewReason({ ...newReason, name: e.target.value })} />
              <TextField select size="small" variant="outlined" label="Categoria" style={{ width: 150 }} value={newReason.category} onChange={(e) => setNewReason({ ...newReason, category: e.target.value })}>
                <MenuItem value="price">Preço</MenuItem>
                <MenuItem value="competitor">Concorrente</MenuItem>
                <MenuItem value="timing">Momento</MenuItem>
                <MenuItem value="fit">Perfil/Fit</MenuItem>
                <MenuItem value="other">Outro</MenuItem>
              </TextField>
              <Button
                variant="contained"
                color="primary"
                startIcon={<Plus size={14} />}
                onClick={async () => {
                  if (!newReason.name.trim()) return;
                  await crmProService.saveLossReason(newReason);
                  setNewReason({ name: "", category: "price" });
                  loadAll();
                  onChanged && onChanged();
                }}
              >
                Adicionar
              </Button>
            </Box>
            <Box display="flex" flexWrap="wrap" gridGap={6} mb={1}>
              {lossReasons.map((lr) => (
                <Chip
                  key={lr.id}
                  label={`${lr.name} (${lr.category})`}
                  onDelete={async () => {
                    await crmProService.deleteLossReason(lr.id);
                    loadAll();
                  }}
                />
              ))}
            </Box>
          </Paper>
        </Grid>

        <Grid item xs={12} md={6}>
          <Paper variant="outlined" style={{ padding: 16, borderRadius: 12 }}>
            <Typography variant="subtitle1" style={{ fontWeight: 700, marginBottom: 10 }}>Relatórios Agendados ({scheduled.length})</Typography>
            <Table size="small">
              <TableHead><TableRow><TableCell>Nome</TableCell><TableCell>Frequência</TableCell><TableCell>Destinatários</TableCell><TableCell align="right">Ações</TableCell></TableRow></TableHead>
              <TableBody>
                {scheduled.map((sr) => (
                  <TableRow key={sr.id}>
                    <TableCell>{sr.name}</TableCell>
                    <TableCell>{sr.frequency}</TableCell>
                    <TableCell>{(sr.recipientEmails || []).join(", ")}</TableCell>
                    <TableCell align="right">
                      <IconButton size="small" title="Enviar agora" onClick={async () => { await crmProService.sendReportNow(sr.id); toast.success("Relatório enviado!"); loadAll(); }}>
                        <Send size={14} />
                      </IconButton>
                      <IconButton size="small" onClick={async () => { await crmProService.deleteScheduledReport(sr.id); loadAll(); }}>
                        <Trash2 size={14} />
                      </IconButton>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </Paper>
        </Grid>
      </Grid>

      <Dialog open={schedOpen} onClose={() => setSchedOpen(false)} maxWidth="xs" fullWidth>
        <DialogTitle>Agendar Relatório por E-mail</DialogTitle>
        <DialogContent dividers>
          <Box display="flex" flexDirection="column" gridGap={12}>
            <TextField label="Nome *" fullWidth size="small" variant="outlined" value={schedForm.name} onChange={(e) => setSchedForm({ ...schedForm, name: e.target.value })} />
            <TextField select label="Frequência" fullWidth size="small" variant="outlined" value={schedForm.frequency} onChange={(e) => setSchedForm({ ...schedForm, frequency: e.target.value })}>
              <MenuItem value="daily">Diário</MenuItem>
              <MenuItem value="weekly">Semanal</MenuItem>
              <MenuItem value="monthly">Mensal</MenuItem>
            </TextField>
            <TextField label="E-mails destinatários (vírgula)" fullWidth size="small" variant="outlined" value={schedForm.emailsCsv} onChange={(e) => setSchedForm({ ...schedForm, emailsCsv: e.target.value })} />
          </Box>
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setSchedOpen(false)}>Cancelar</Button>
          <Button
            variant="contained"
            color="primary"
            onClick={async () => {
              await crmProService.saveScheduledReport({
                ...schedForm,
                recipientEmails: schedForm.emailsCsv.split(",").map((e) => e.trim()).filter(Boolean)
              });
              toast.success("Relatório agendado!");
              setSchedOpen(false);
              loadAll();
            }}
          >
            Salvar Agendamento
          </Button>
        </DialogActions>
      </Dialog>
    </Box>
  );
}
