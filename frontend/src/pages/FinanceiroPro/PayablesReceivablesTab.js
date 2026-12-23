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

export default function PayablesReceivablesTab({ banks, categories }) {
  const [txs, setTxs] = useState([]);
  const [filterType, setFilterType] = useState("all");
  const [form, setForm] = useState({
    type: "receivable",
    description: "",
    counterpartyName: "",
    amount: 0,
    dueDate: new Date().toISOString().slice(0, 10),
    bankAccountId: "",
    categoryId: ""
  });

  const load = async () => {
    try {
      const res = await phase5Service.listFinTransactions({ type: filterType });
      setTxs(Array.isArray(res) ? res : []);
    } catch {
      toast.error("Erro ao carregar lançamentos financeiros.");
    }
  };

  useEffect(() => {
    load();
  }, [filterType]);

  const handleCreate = async (e) => {
    e.preventDefault();
    try {
      await phase5Service.createFinTransaction(form);
      toast.success("Lançamento registrado!");
      setForm((p) => ({ ...p, description: "", counterpartyName: "", amount: 0 }));
      load();
    } catch (err) {
      toast.error(err?.response?.data?.message || "Erro ao lançar.");
    }
  };

  return (
    <Box display="grid" style={{ gap: 16 }}>
      <Paper style={{ padding: 16 }}>
        <Typography variant="subtitle1" style={{ fontWeight: 700, marginBottom: 10 }}>
          Novo Lançamento (Contas a Pagar / Receber)
        </Typography>
        <form onSubmit={handleCreate} style={{ display: "grid", gap: 10, gridTemplateColumns: "repeat(auto-fit, minmax(150px, 1fr))" }}>
          <TextField select SelectProps={{ native: true }} size="small" variant="outlined" label="Tipo" value={form.type} onChange={(e) => setForm({ ...form, type: e.target.value })}>
            <option value="receivable">A Receber</option>
            <option value="payable">A Pagar</option>
          </TextField>
          <TextField label="Descrição" size="small" variant="outlined" required value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} />
          <TextField label="Cliente / Fornecedor" size="small" variant="outlined" value={form.counterpartyName} onChange={(e) => setForm({ ...form, counterpartyName: e.target.value })} />
          <TextField label="Valor (R$)" type="number" size="small" variant="outlined" required value={form.amount} onChange={(e) => setForm({ ...form, amount: Number(e.target.value) })} />
          <TextField type="date" label="Vencimento" size="small" variant="outlined" InputLabelProps={{ shrink: true }} value={form.dueDate} onChange={(e) => setForm({ ...form, dueDate: e.target.value })} />
          <TextField select SelectProps={{ native: true }} size="small" variant="outlined" label="Banco" value={form.bankAccountId} onChange={(e) => setForm({ ...form, bankAccountId: e.target.value })}>
            <option value="">Sem conta</option>
            {banks.map((b) => <option key={b.id} value={b.id}>{b.name}</option>)}
          </TextField>
          <TextField select SelectProps={{ native: true }} size="small" variant="outlined" label="Categoria" value={form.categoryId} onChange={(e) => setForm({ ...form, categoryId: e.target.value })}>
            <option value="">Geral</option>
            {categories.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
          </TextField>
          <Button type="submit" variant="contained" color="primary">Adicionar</Button>
        </form>
      </Paper>

      <Paper style={{ padding: 14 }}>
        <Box display="flex" style={{ gap: 8, marginBottom: 12 }}>
          {[
            { id: "all", label: "Todos" },
            { id: "receivable", label: "A Receber" },
            { id: "payable", label: "A Pagar" }
          ].map((f) => (
            <Button key={f.id} size="small" variant={filterType === f.id ? "contained" : "outlined"} color="primary" onClick={() => setFilterType(f.id)}>
              {f.label}
            </Button>
          ))}
        </Box>

        <Table size="small">
          <TableHead>
            <TableRow>
              <TableCell>Vencimento</TableCell>
              <TableCell>Tipo</TableCell>
              <TableCell>Descrição</TableCell>
              <TableCell>Categoria / Banco</TableCell>
              <TableCell align="right">Valor</TableCell>
              <TableCell>Status / Conciliação</TableCell>
              <TableCell>NFS-e</TableCell>
              <TableCell align="right">Ações</TableCell>
            </TableRow>
          </TableHead>
          <TableBody>
            {txs.map((t) => (
              <TableRow key={t.id}>
                <TableCell>{new Date(t.dueDate).toLocaleDateString("pt-BR")}</TableCell>
                <TableCell>{t.type === "receivable" ? "Receber" : "Pagar"}</TableCell>
                <TableCell>
                  <strong>{t.description}</strong>
                  {t.counterpartyName && <Typography variant="caption" display="block" color="textSecondary">{t.counterpartyName}</Typography>}
                </TableCell>
                <TableCell>{t.category?.name || "Geral"} • {t.bankAccount?.name || "Caixa"}</TableCell>
                <TableCell align="right"><strong>R$ {Number(t.amount || 0).toFixed(2)}</strong></TableCell>
                <TableCell>
                  <Chip size="small" label={t.status === "paid" ? "Liquidado" : "Pendente"} style={{ marginRight: 4 }} />
                  {t.isReconciled && <Chip size="small" label="Conciliado" variant="outlined" />}
                </TableCell>
                <TableCell>{t.nfseNumber || "—"}</TableCell>
                <TableCell align="right">
                  {t.status !== "paid" && (
                    <Button size="small" color="primary" onClick={async () => { await phase5Service.settleFinTransaction(t.id, {}); toast.success("Baixa realizada!"); load(); }}>
                      Dar Baixa
                    </Button>
                  )}
                  {!t.isReconciled && (
                    <Button size="small" onClick={async () => { await phase5Service.reconcileFinTransaction(t.id, {}); toast.success("Conciliado!"); load(); }}>
                      Conciliar
                    </Button>
                  )}
                  {t.type === "receivable" && !t.nfseNumber && (
                    <Button size="small" onClick={async () => { await phase5Service.issueFinNfse(t.id); toast.success("NFS-e emitida!"); load(); }}>
                      NFS-e
                    </Button>
                  )}
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </Paper>
    </Box>
  );
}
