import React, { useEffect, useState } from "react";
import {
  Box,
  Button,
  Checkbox,
  Chip,
  FormControlLabel,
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

export default function HistoryImportTab({ whatsapps }) {
  const [jobs, setJobs] = useState([]);
  const [selectedReport, setSelectedReport] = useState(null);
  const [form, setForm] = useState({
    whatsappId: "",
    fromDate: new Date(Date.now() - 7 * 86400000).toISOString().slice(0, 10),
    toDate: new Date().toISOString().slice(0, 10),
    includeGroups: false
  });

  const load = async () => {
    try {
      const res = await phase4Service.listHistoryImports();
      setJobs(Array.isArray(res) ? res : []);
    } catch {
      toast.error("Erro ao listar jobs de importação.");
    }
  };

  useEffect(() => {
    load();
  }, []);

  const handleStart = async (e) => {
    e.preventDefault();
    try {
      const job = await phase4Service.startHistoryImport({
        ...form,
        whatsappId: Number(form.whatsappId || whatsapps[0]?.id)
      });
      toast.success(`Job #${job.id} finalizado: ${job.importedCount} processados, ${job.duplicateCount} duplicados filtrados.`);
      load();
    } catch (err) {
      toast.error(err?.response?.data?.message || "Erro ao iniciar importação.");
    }
  };

  return (
    <Box display="grid" style={{ gap: 16 }}>
      <Paper style={{ padding: 16 }}>
        <Typography variant="subtitle1" style={{ fontWeight: 700, marginBottom: 10 }}>
          Importar Histórico de Conversas (com Deduplicação Automática)
        </Typography>
        <form onSubmit={handleStart} style={{ display: "grid", gap: 10, gridTemplateColumns: "repeat(auto-fit, minmax(180px, 1fr))" }}>
          <TextField select SelectProps={{ native: true }} size="small" variant="outlined" label="Instância" value={form.whatsappId} onChange={(e) => setForm({ ...form, whatsappId: e.target.value })}>
            <option value="">Selecionar</option>
            {whatsapps.map((w) => <option key={w.id} value={w.id}>{w.name}</option>)}
          </TextField>
          <TextField type="date" label="Data Inicial" size="small" variant="outlined" InputLabelProps={{ shrink: true }} value={form.fromDate} onChange={(e) => setForm({ ...form, fromDate: e.target.value })} />
          <TextField type="date" label="Data Final" size="small" variant="outlined" InputLabelProps={{ shrink: true }} value={form.toDate} onChange={(e) => setForm({ ...form, toDate: e.target.value })} />
          <FormControlLabel control={<Checkbox checked={form.includeGroups} onChange={(e) => setForm({ ...form, includeGroups: e.target.checked })} />} label="Incluir grupos" />
          <Button type="submit" variant="contained" color="primary">Executar Job de Importação</Button>
        </form>
      </Paper>

      <Paper style={{ overflowX: "auto" }}>
        <Table size="small">
          <TableHead>
            <TableRow>
              <TableCell>Job</TableCell>
              <TableCell>Instância</TableCell>
              <TableCell>Status</TableCell>
              <TableCell align="right">Encontrados</TableCell>
              <TableCell align="right">Importados</TableCell>
              <TableCell align="right">Duplicados</TableCell>
              <TableCell align="right">Relatório</TableCell>
            </TableRow>
          </TableHead>
          <TableBody>
            {jobs.map((j) => (
              <TableRow key={j.id}>
                <TableCell>#{j.id}</TableCell>
                <TableCell>{j.whatsapp?.name || `#${j.whatsappId}`}</TableCell>
                <TableCell><Chip size="small" label={j.status} /></TableCell>
                <TableCell align="right">{j.totalFound}</TableCell>
                <TableCell align="right">{j.importedCount}</TableCell>
                <TableCell align="right">{j.duplicateCount}</TableCell>
                <TableCell align="right">
                  <Button size="small" onClick={() => setSelectedReport(j)}>
                    Ver Duplicados ({j.duplicateReport?.length || 0})
                  </Button>
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </Paper>

      {selectedReport && (
        <Paper style={{ padding: 16 }}>
          <Box display="flex" justifyContent="space-between" alignItems="center" mb={1}>
            <Typography variant="subtitle2" style={{ fontWeight: 700 }}>
              Relatório de Duplicados — Job #{selectedReport.id}
            </Typography>
            <Button size="small" onClick={() => setSelectedReport(null)}>Fechar</Button>
          </Box>
          {(selectedReport.duplicateReport || []).length === 0 ? (
            <Typography variant="body2" color="textSecondary">Nenhum duplicado detectado neste job.</Typography>
          ) : (
            <Table size="small">
              <TableHead><TableRow><TableCell>Referência</TableCell><TableCell>Contato/Número</TableCell><TableCell>Motivo</TableCell></TableRow></TableHead>
              <TableBody>
                {selectedReport.duplicateReport.map((d, idx) => (
                  <TableRow key={idx}>
                    <TableCell>{d.wid || d.contactId}</TableCell>
                    <TableCell>{d.number || d.remoteJid || d.name || "—"}</TableCell>
                    <TableCell>{d.reason}</TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          )}
        </Paper>
      )}
    </Box>
  );
}
