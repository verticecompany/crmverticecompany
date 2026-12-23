import React, { useEffect, useState } from "react";
import {
  Box,
  Button,
  Chip,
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
import phase5Service from "../../services/phase5Service";

export default function WalletCommissionsSplitTab() {
  const [entries, setEntries] = useState([]);
  const [auditLogs, setAuditLogs] = useState([]);
  const [form, setForm] = useState({
    entryType: "wallet_credit",
    targetCompanyId: "",
    amount: 50,
    affiliateCode: "",
    description: ""
  });

  const load = async () => {
    try {
      const [w, g] = await Promise.all([phase5Service.listWalletEntries(), phase5Service.getGovernance()]);
      setEntries(Array.isArray(w) ? w : []);
      setAuditLogs(g?.auditLogs || []);
    } catch {
      /* ignore */
    }
  };

  useEffect(() => {
    load();
  }, []);

  return (
    <Box display="grid" style={{ gap: 16 }}>
      <Paper style={{ padding: 16 }}>
        <Typography variant="subtitle1" style={{ fontWeight: 700, marginBottom: 10 }}>
          Carteira, Reembolsos, Comissões de Afiliados e Split
        </Typography>
        <form
          onSubmit={async (e) => {
            e.preventDefault();
            await phase5Service.createWalletEntry({
              ...form,
              targetCompanyId: form.targetCompanyId ? Number(form.targetCompanyId) : null
            });
            toast.success("Movimentação registrada!");
            load();
          }}
          style={{ display: "grid", gap: 10, gridTemplateColumns: "repeat(auto-fit, minmax(155px, 1fr))", marginBottom: 14 }}
        >
          <TextField select SelectProps={{ native: true }} size="small" variant="outlined" label="Tipo" value={form.entryType} onChange={(e) => setForm({ ...form, entryType: e.target.value })}>
            <option value="wallet_credit">Crédito Carteira</option>
            <option value="refund">Reembolso</option>
            <option value="commission">Comissão Afiliado</option>
            <option value="split_payout">Split de Pagamento</option>
          </TextField>
          <TextField label="ID Tenant (opcional)" size="small" variant="outlined" value={form.targetCompanyId} onChange={(e) => setForm({ ...form, targetCompanyId: e.target.value })} />
          <TextField label="Valor (R$)" type="number" size="small" variant="outlined" value={form.amount} onChange={(e) => setForm({ ...form, amount: Number(e.target.value) })} />
          <TextField label="Cód. Afiliado" size="small" variant="outlined" value={form.affiliateCode} onChange={(e) => setForm({ ...form, affiliateCode: e.target.value })} />
          <TextField label="Descrição" size="small" variant="outlined" value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} />
          <Button type="submit" variant="contained" color="primary">Lançar</Button>
        </form>

        <Table size="small">
          <TableHead><TableRow><TableCell>Tipo</TableCell><TableCell>Afiliado</TableCell><TableCell>Descrição</TableCell><TableCell align="right">Valor</TableCell><TableCell>Status</TableCell></TableRow></TableHead>
          <TableBody>
            {entries.map((en) => (
              <TableRow key={en.id}>
                <TableCell>{en.entryType}</TableCell>
                <TableCell>{en.affiliateCode || "—"}</TableCell>
                <TableCell>{en.description}</TableCell>
                <TableCell align="right">R$ {Number(en.amount || 0).toFixed(2)}</TableCell>
                <TableCell><Chip size="small" label={en.status} /></TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </Paper>

      <Paper style={{ padding: 16 }}>
        <Typography variant="subtitle1" style={{ fontWeight: 700, marginBottom: 10 }}>
          Logs de Auditoria Financeira & Billing ({auditLogs.length})
        </Typography>
        <Table size="small">
          <TableHead><TableRow><TableCell>Data/Hora</TableCell><TableCell>Ação</TableCell><TableCell>Entidade</TableCell><TableCell>Usuário</TableCell></TableRow></TableHead>
          <TableBody>
            {auditLogs.slice(0, 25).map((log) => (
              <TableRow key={log.id}>
                <TableCell>{new Date(log.timestamp).toLocaleString("pt-BR")}</TableCell>
                <TableCell><strong>{log.action}</strong></TableCell>
                <TableCell>{log.entity} #{log.entityId || "—"}</TableCell>
                <TableCell>{log.userId || "Sistema"}</TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </Paper>
    </Box>
  );
}
