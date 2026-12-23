import React, { useState } from "react";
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
import phase5Service from "../../services/phase5Service";

export default function BanksReconciliationTab({ banks, categories, onRefresh }) {
  const [bankForm, setBankForm] = useState({ name: "", bankName: "", initialBalance: 0 });
  const [catForm, setCatForm] = useState({ name: "", type: "expense" });

  return (
    <Box display="grid" style={{ gap: 16 }}>
      <Paper style={{ padding: 16 }}>
        <Typography variant="subtitle1" style={{ fontWeight: 700, marginBottom: 10 }}>
          Contas Bancárias
        </Typography>
        <form
          onSubmit={async (e) => {
            e.preventDefault();
            await phase5Service.saveFinBank(bankForm);
            toast.success("Conta bancária cadastrada!");
            setBankForm({ name: "", bankName: "", initialBalance: 0 });
            onRefresh();
          }}
          style={{ display: "grid", gap: 10, gridTemplateColumns: "repeat(auto-fit, minmax(170px, 1fr))", marginBottom: 12 }}
        >
          <TextField label="Nome da Conta" size="small" variant="outlined" required value={bankForm.name} onChange={(e) => setBankForm({ ...bankForm, name: e.target.value })} />
          <TextField label="Banco" size="small" variant="outlined" value={bankForm.bankName} onChange={(e) => setBankForm({ ...bankForm, bankName: e.target.value })} />
          <TextField label="Saldo Inicial (R$)" type="number" size="small" variant="outlined" value={bankForm.initialBalance} onChange={(e) => setBankForm({ ...bankForm, initialBalance: Number(e.target.value) })} />
          <Button type="submit" variant="contained" color="primary">Adicionar Conta</Button>
        </form>
        <Table size="small">
          <TableHead><TableRow><TableCell>Conta</TableCell><TableCell>Banco</TableCell><TableCell align="right">Saldo Atual</TableCell></TableRow></TableHead>
          <TableBody>
            {banks.map((b) => (
              <TableRow key={b.id}>
                <TableCell><strong>{b.name}</strong></TableCell>
                <TableCell>{b.bankName || "—"}</TableCell>
                <TableCell align="right"><strong>R$ {Number(b.currentBalance || 0).toFixed(2)}</strong></TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </Paper>

      <Paper style={{ padding: 16 }}>
        <Typography variant="subtitle1" style={{ fontWeight: 700, marginBottom: 10 }}>
          Plano de Categorias Financeiras
        </Typography>
        <form
          onSubmit={async (e) => {
            e.preventDefault();
            await phase5Service.saveFinCategory(catForm);
            toast.success("Categoria adicionada!");
            setCatForm({ name: "", type: "expense" });
            onRefresh();
          }}
          style={{ display: "grid", gap: 10, gridTemplateColumns: "repeat(auto-fit, minmax(170px, 1fr))", marginBottom: 12 }}
        >
          <TextField label="Nome da Categoria" size="small" variant="outlined" required value={catForm.name} onChange={(e) => setCatForm({ ...catForm, name: e.target.value })} />
          <TextField select SelectProps={{ native: true }} size="small" variant="outlined" label="Tipo" value={catForm.type} onChange={(e) => setCatForm({ ...catForm, type: e.target.value })}>
            <option value="expense">Despesa</option>
            <option value="income">Receita</option>
          </TextField>
          <Button type="submit" variant="contained" color="primary">Adicionar Categoria</Button>
        </form>
        <Table size="small">
          <TableHead><TableRow><TableCell>Nome</TableCell><TableCell>Tipo</TableCell></TableRow></TableHead>
          <TableBody>
            {categories.map((c) => (
              <TableRow key={c.id}>
                <TableCell>{c.name}</TableCell>
                <TableCell>{c.type === "income" ? "Receita" : "Despesa"}</TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </Paper>
    </Box>
  );
}
