import React, { useEffect, useState } from "react";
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
import captureService from "../../services/captureService";
import { toast } from "react-toastify";

export default function MetaCapiTab({ onChanged }) {
  const [config, setConfig] = useState({
    pixelId: "",
    pixelName: "",
    adAccountId: "",
    capiAccessToken: ""
  });
  const [logs, setLogs] = useState([]);
  const [activeInfo, setActiveInfo] = useState(null);
  const [testPayload, setTestPayload] = useState({
    eventName: "Lead",
    testEventCode: "TEST12345",
    email: "teste@verticecompany.com.br",
    phone: "5511999999999",
    value: "100"
  });

  const loadData = async () => {
    try {
      const res = await captureService.listCapiLogs({ limit: 100 });
      setLogs(Array.isArray(res?.logs) ? res.logs : []);
      setActiveInfo(res?.activeConfig || null);
      if (res?.activeConfig?.pixelId) {
        setConfig((prev) => ({ ...prev, pixelId: prev.pixelId || res.activeConfig.pixelId }));
      }
    } catch (err) {
      toast.error(err?.response?.data?.message || "Erro ao carregar eventos CAPI.");
    }
  };

  useEffect(() => {
    loadData();
  }, []);

  const handleSaveConfig = async () => {
    try {
      await captureService.saveCapiConfig(config);
      toast.success("Configuração Pixel / CAPI salva!");
      loadData();
      onChanged && onChanged();
    } catch (err) {
      toast.error(err?.response?.data?.message || "Erro ao salvar configuração CAPI.");
    }
  };

  const handleSendTest = async () => {
    try {
      const log = await captureService.sendTestCapiEvent({
        ...testPayload,
        value: testPayload.value ? Number(testPayload.value) : undefined
      });
      if (log.status === "sent") {
        toast.success(`Evento teste "${log.eventName}" aceito pela Meta!`);
      } else {
        toast.warn(`Evento registrado (${log.status}): ${log.errorMessage || "verifique Pixel e Token"}`);
      }
      loadData();
    } catch (err) {
      toast.error(err?.response?.data?.message || "Erro ao enviar evento de teste.");
    }
  };

  return (
    <Box p={2} display="flex" flexDirection="column" gridGap={20}>
      <Grid container spacing={2}>
        <Grid item xs={12} md={6}>
          <Paper variant="outlined" style={{ padding: 16, borderRadius: 12, height: "100%" }}>
            <Typography variant="h6" style={{ fontWeight: 700, marginBottom: 6 }}>
              Configuração Pixel + API de Conversões (CAPI)
            </Typography>
            <Typography variant="body2" color="textSecondary" style={{ marginBottom: 14 }}>
              Eventos Lead, QualifiedLead, Schedule e Purchase com SHA-256 e deduplicação por event_id.
              {activeInfo?.pixelId && (
                <span> Ativo: Pixel {activeInfo.pixelId} ({activeInfo.hasToken ? "Token OK" : "Sem Token"})</span>
              )}
            </Typography>
            <Grid container spacing={2}>
              <Grid item xs={12} sm={6}>
                <TextField
                  label="Pixel ID *"
                  fullWidth
                  size="small"
                  variant="outlined"
                  value={config.pixelId}
                  onChange={(e) => setConfig({ ...config, pixelId: e.target.value })}
                />
              </Grid>
              <Grid item xs={12} sm={6}>
                <TextField
                  label="Ad Account ID (act_...)"
                  fullWidth
                  size="small"
                  variant="outlined"
                  value={config.adAccountId}
                  onChange={(e) => setConfig({ ...config, adAccountId: e.target.value })}
                />
              </Grid>
              <Grid item xs={12}>
                <TextField
                  label="Token da API de Conversões (CAPI Access Token)"
                  fullWidth
                  size="small"
                  variant="outlined"
                  type="password"
                  value={config.capiAccessToken}
                  onChange={(e) => setConfig({ ...config, capiAccessToken: e.target.value })}
                />
              </Grid>
              <Grid item xs={12}>
                <Button variant="contained" color="primary" onClick={handleSaveConfig}>
                  Salvar Pixel e Token
                </Button>
              </Grid>
            </Grid>
          </Paper>
        </Grid>

        <Grid item xs={12} md={6}>
          <Paper variant="outlined" style={{ padding: 16, borderRadius: 12, height: "100%" }}>
            <Typography variant="h6" style={{ fontWeight: 700, marginBottom: 6 }}>
              Testar Evento CAPI
            </Typography>
            <Typography variant="body2" color="textSecondary" style={{ marginBottom: 14 }}>
              Envie um evento com código de teste (Events Manager &gt; Testar Eventos).
            </Typography>
            <Grid container spacing={2}>
              <Grid item xs={12} sm={6}>
                <TextField
                  select
                  label="Evento"
                  fullWidth
                  size="small"
                  variant="outlined"
                  value={testPayload.eventName}
                  onChange={(e) => setTestPayload({ ...testPayload, eventName: e.target.value })}
                >
                  <MenuItem value="Lead">Lead</MenuItem>
                  <MenuItem value="QualifiedLead">QualifiedLead</MenuItem>
                  <MenuItem value="Schedule">Schedule</MenuItem>
                  <MenuItem value="Purchase">Purchase</MenuItem>
                </TextField>
              </Grid>
              <Grid item xs={12} sm={6}>
                <TextField
                  label="Test Event Code"
                  fullWidth
                  size="small"
                  variant="outlined"
                  value={testPayload.testEventCode}
                  onChange={(e) => setTestPayload({ ...testPayload, testEventCode: e.target.value })}
                />
              </Grid>
              <Grid item xs={12} sm={6}>
                <TextField
                  label="E-mail (será hasheado SHA-256)"
                  fullWidth
                  size="small"
                  variant="outlined"
                  value={testPayload.email}
                  onChange={(e) => setTestPayload({ ...testPayload, email: e.target.value })}
                />
              </Grid>
              <Grid item xs={12} sm={6}>
                <TextField
                  label="Telefone"
                  fullWidth
                  size="small"
                  variant="outlined"
                  value={testPayload.phone}
                  onChange={(e) => setTestPayload({ ...testPayload, phone: e.target.value })}
                />
              </Grid>
              <Grid item xs={12}>
                <Button variant="outlined" color="primary" onClick={handleSendTest}>
                  Disparar Evento de Teste
                </Button>
              </Grid>
            </Grid>
          </Paper>
        </Grid>
      </Grid>

      <Paper variant="outlined" style={{ padding: 16, borderRadius: 12 }}>
        <Box display="flex" justifyContent="space-between" alignItems="center" mb={2}>
          <Typography variant="h6" style={{ fontWeight: 700 }}>
            Logs de Eventos Enviados ({logs.length})
          </Typography>
          <Button size="small" variant="outlined" onClick={loadData}>
            Atualizar
          </Button>
        </Box>
        <TableContainer>
          <Table size="small">
            <TableHead>
              <TableRow>
                <TableCell>Data</TableCell>
                <TableCell>Evento</TableCell>
                <TableCell>event_id (dedup)</TableCell>
                <TableCell>Pixel</TableCell>
                <TableCell>Status</TableCell>
                <TableCell>Retorno / Erro</TableCell>
              </TableRow>
            </TableHead>
            <TableBody>
              {logs.length === 0 ? (
                <TableRow>
                  <TableCell colSpan={6} align="center">Nenhum evento CAPI registrado ainda.</TableCell>
                </TableRow>
              ) : (
                logs.map((l) => (
                  <TableRow key={l.id}>
                    <TableCell>{new Date(l.createdAt).toLocaleString("pt-BR")}</TableCell>
                    <TableCell>
                      {l.eventName} {l.isTest ? <Chip size="small" label="TESTE" /> : null}
                    </TableCell>
                    <TableCell><code style={{ fontSize: 11 }}>{l.eventId}</code></TableCell>
                    <TableCell>{l.pixelId || "—"}</TableCell>
                    <TableCell>
                      <Chip
                        size="small"
                        label={l.status}
                        color={l.status === "sent" ? "primary" : l.status === "error" ? "secondary" : "default"}
                      />
                    </TableCell>
                    <TableCell>{l.errorMessage || "OK"}</TableCell>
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
