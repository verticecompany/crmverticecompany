import React, { useEffect, useState } from "react";
import {
  Box, Button, Chip, Paper, Table, TableBody, TableCell, TableHead, TableRow, TextField, Typography
} from "@material-ui/core";
import { toast } from "react-toastify";
import phase6Service from "../../services/phase6Service";

export default function WebhooksApiMcpTab() {
  const [whData, setWhData] = useState({ eventsCatalog: [], webhooks: [], deliveries: [] });
  const [apiData, setApiData] = useState({ tokens: [], logs: [] });
  const [form, setForm] = useState({ name: "", url: "", events: "contact.created,opportunity.won", maxRetries: 3 });

  const load = async () => {
    try {
      const [w, a] = await Promise.all([phase6Service.getWebhooksAndCatalog(), phase6Service.getApiLogsAndTokens()]);
      setWhData(w || { eventsCatalog: [], webhooks: [], deliveries: [] });
      setApiData(a || { tokens: [], logs: [] });
    } catch {
      toast.error("Erro ao carregar webhooks e logs da API.");
    }
  };

  useEffect(() => {
    load();
  }, []);

  const handleSaveWebhook = async (e) => {
    e.preventDefault();
    try {
      await phase6Service.saveWebhook({
        name: form.name,
        url: form.url,
        events: String(form.events).split(",").map((s) => s.trim()).filter(Boolean),
        maxRetries: Number(form.maxRetries || 3)
      });
      toast.success("Webhook cadastrado com segredo HMAC-SHA256!");
      setForm({ name: "", url: "", events: "contact.created,opportunity.won", maxRetries: 3 });
      load();
    } catch (err) {
      toast.error(err?.response?.data?.message || "Erro ao salvar webhook.");
    }
  };

  return (
    <Box display="grid" style={{ gap: 16 }}>
      <Paper style={{ padding: 16 }}>
        <Typography variant="subtitle1" style={{ fontWeight: 700, marginBottom: 8 }}>
          Catálogo de Eventos de Negócio & Webhooks de Saída
        </Typography>
        <Box display="flex" flexWrap="wrap" style={{ gap: 6, marginBottom: 12 }}>
          {(whData.eventsCatalog || []).map((ev) => (
            <Chip key={ev.event} size="small" label={ev.event} title={ev.description} variant="outlined" />
          ))}
        </Box>
        <form onSubmit={handleSaveWebhook} style={{ display: "grid", gap: 10, gridTemplateColumns: "repeat(auto-fit, minmax(180px, 1fr))", marginBottom: 14 }}>
          <TextField label="Nome" size="small" variant="outlined" required value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} />
          <TextField label="URL Destino (HTTPS)" size="small" variant="outlined" required value={form.url} onChange={(e) => setForm({ ...form, url: e.target.value })} />
          <TextField label="Eventos (vírgula ou *)" size="small" variant="outlined" value={form.events} onChange={(e) => setForm({ ...form, events: e.target.value })} />
          <TextField label="Max Retries" type="number" size="small" variant="outlined" value={form.maxRetries} onChange={(e) => setForm({ ...form, maxRetries: Number(e.target.value) })} />
          <Button type="submit" variant="contained" color="primary">Cadastrar Webhook</Button>
        </form>

        <Table size="small">
          <TableHead><TableRow><TableCell>Webhook</TableCell><TableCell>URL</TableCell><TableCell>Segredo (HMAC)</TableCell><TableCell>Último Status</TableCell><TableCell align="right">Ações</TableCell></TableRow></TableHead>
          <TableBody>
            {(whData.webhooks || []).map((w) => (
              <TableRow key={w.id}>
                <TableCell><strong>{w.name}</strong></TableCell>
                <TableCell>{w.url}</TableCell>
                <TableCell><code>{String(w.secret || "").slice(0, 14)}…</code></TableCell>
                <TableCell><Chip size="small" label={w.lastStatus || "Pronto"} /></TableCell>
                <TableCell align="right">
                  <Button size="small" color="primary" onClick={async () => { const d = await phase6Service.testWebhook(w.id); toast.info(`Teste executado: ${d.status} (HTTP ${d.httpStatus || "N/D"})`); load(); }}>
                    Testar
                  </Button>
                  <Button size="small" color="secondary" onClick={async () => { await phase6Service.deleteWebhook(w.id); load(); }}>
                    Excluir
                  </Button>
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </Paper>

      <Paper style={{ padding: 16 }}>
        <Box display="flex" justifyContent="space-between" alignItems="center" mb={1}>
          <Typography variant="subtitle1" style={{ fontWeight: 700 }}>
            Histórico de Entregas & Retries ({(whData.deliveries || []).length})
          </Typography>
          <Button size="small" variant="outlined" onClick={async () => { const r = await phase6Service.retryWebhooksNow(); toast.info(`${r.retried} entrega(s) reprocessada(s).`); load(); }}>
            Reprocessar Pendentes
          </Button>
        </Box>
        <Table size="small">
          <TableHead><TableRow><TableCell>Data</TableCell><TableCell>Evento</TableCell><TableCell>Tentativa</TableCell><TableCell>Status</TableCell><TableCell>HTTP</TableCell></TableRow></TableHead>
          <TableBody>
            {(whData.deliveries || []).slice(0, 15).map((d) => (
              <TableRow key={d.id}>
                <TableCell>{new Date(d.createdAt).toLocaleString("pt-BR")}</TableCell>
                <TableCell>{d.eventName}</TableCell>
                <TableCell>{d.attempt}</TableCell>
                <TableCell><Chip size="small" label={d.status} /></TableCell>
                <TableCell>{d.httpStatus || d.errorMessage || "—"}</TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </Paper>

      <Paper style={{ padding: 16 }}>
        <Typography variant="subtitle1" style={{ fontWeight: 700, marginBottom: 8 }}>
          Tokens API & MCP (Escopos, Expiração, Último Uso) e Logs de Requisição
        </Typography>
        <Table size="small" style={{ marginBottom: 14 }}>
          <TableHead><TableRow><TableCell>Token</TableCell><TableCell>Prefixo</TableCell><TableCell>Escopos</TableCell><TableCell>Último Uso</TableCell><TableCell>Expira Em</TableCell></TableRow></TableHead>
          <TableBody>
            {(apiData.tokens || []).map((t) => (
              <TableRow key={t.id}>
                <TableCell><strong>{t.name}</strong></TableCell>
                <TableCell><code>{t.keyPrefix}</code></TableCell>
                <TableCell>{(t.scopes || []).join(", ")}</TableCell>
                <TableCell>{t.lastUsedAt ? new Date(t.lastUsedAt).toLocaleString("pt-BR") : "Nunca"}</TableCell>
                <TableCell>{t.expiresAt ? new Date(t.expiresAt).toLocaleDateString("pt-BR") : "Sem expiração"}</TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>

        <Table size="small">
          <TableHead><TableRow><TableCell>Data/Hora</TableCell><TableCell>Método</TableCell><TableCell>Rota</TableCell><TableCell>Status</TableCell><TableCell>Duração</TableCell></TableRow></TableHead>
          <TableBody>
            {(apiData.logs || []).slice(0, 20).map((l) => (
              <TableRow key={l.id}>
                <TableCell>{new Date(l.createdAt).toLocaleString("pt-BR")}</TableCell>
                <TableCell><strong>{l.method}</strong></TableCell>
                <TableCell>{l.path}</TableCell>
                <TableCell>{l.statusCode}</TableCell>
                <TableCell>{l.durationMs}ms</TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </Paper>
    </Box>
  );
}
