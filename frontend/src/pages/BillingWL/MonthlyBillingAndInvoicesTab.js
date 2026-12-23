import React, { useEffect, useState } from "react";
import {
  Box,
  Button,
  Chip,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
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

const INV_STATUS_LABEL = {
  open: { label: "Aberta", color: "#1D4ED8", bg: "#DBEAFE" },
  paid: { label: "Paga", color: "#15803D", bg: "#DCFCE7" },
  reconciled_external: { label: "Baixa Externa (Sem Duplicidade)", color: "#0F766E", bg: "#CCFBF1" },
  overdue: { label: "Vencida", color: "#B91C1C", bg: "#FEE2E2" },
  canceled: { label: "Cancelada", color: "#64748B", bg: "#F1F5F9" }
};

export default function MonthlyBillingAndInvoicesTab() {
  const [data, setData] = useState({ runs: [], invoices: [] });
  const [periodMonth, setPeriodMonth] = useState(new Date().toISOString().slice(0, 7));
  const [reconcileTarget, setReconcileTarget] = useState(null);
  const [reconcileNote, setReconcileNote] = useState("Pago fora do sistema (Pix/Transferência direta)");

  const load = async () => {
    try {
      const res = await phase5Service.listMonthlyBilling();
      setData(res || { runs: [], invoices: [] });
    } catch {
      toast.error("Erro ao carregar apurações e faturas.");
    }
  };

  useEffect(() => {
    load();
  }, []);

  const handleRunMonth = async () => {
    try {
      const res = await phase5Service.runMonthlyBilling({ periodMonth });
      const skipped = (res.results || []).filter((r) => r.skipped).length;
      const generated = (res.results || []).filter((r) => !r.skipped).length;
      toast.success(`Apuração ${periodMonth}: ${generated} fatura(s) gerada(s), ${skipped} pulada(s) (pagas/reconciliadas/trial).`);
      load();
    } catch (e) {
      toast.error(e?.response?.data?.message || "Erro na apuração.");
    }
  };

  return (
    <Box display="grid" style={{ gap: 16 }}>
      <Paper style={{ padding: 14, display: "flex", gap: 10, alignItems: "center", flexWrap: "wrap" }}>
        <TextField
          type="month"
          label="Competência"
          size="small"
          variant="outlined"
          InputLabelProps={{ shrink: true }}
          value={periodMonth}
          onChange={(e) => setPeriodMonth(e.target.value)}
        />
        <Button variant="contained" color="primary" onClick={handleRunMonth}>
          Apurar Consumo e Gerar Faturas do Mês
        </Button>
      </Paper>

      <Paper style={{ padding: 16, overflowX: "auto" }}>
        <Typography variant="subtitle1" style={{ fontWeight: 700, marginBottom: 10 }}>
          Faturas White-Label (Pix / Boleto / Cartão / NFS-e / Reconciliação Externa)
        </Typography>
        <Table size="small">
          <TableHead>
            <TableRow>
              <TableCell>Fatura</TableCell>
              <TableCell>Tenant</TableCell>
              <TableCell>Mês</TableCell>
              <TableCell>Vencimento</TableCell>
              <TableCell align="right">Valor</TableCell>
              <TableCell>Status</TableCell>
              <TableCell>NFS-e</TableCell>
              <TableCell align="right">Ações</TableCell>
            </TableRow>
          </TableHead>
          <TableBody>
            {(data.invoices || []).map((inv) => {
              const st = INV_STATUS_LABEL[inv.status] || INV_STATUS_LABEL.open;
              return (
                <TableRow key={inv.id}>
                  <TableCell>#{inv.id}</TableCell>
                  <TableCell>{inv.targetCompany?.name || `Tenant #${inv.targetCompanyId}`}</TableCell>
                  <TableCell>{inv.periodMonth}</TableCell>
                  <TableCell>{new Date(inv.dueDate).toLocaleDateString("pt-BR")}</TableCell>
                  <TableCell align="right"><strong>R$ {Number(inv.amount || 0).toFixed(2)}</strong></TableCell>
                  <TableCell>
                    <Chip size="small" label={st.label} style={{ backgroundColor: st.bg, color: st.color, fontWeight: 600 }} />
                  </TableCell>
                  <TableCell>{inv.nfseNumber ? <Chip size="small" label={inv.nfseNumber} variant="outlined" /> : "—"}</TableCell>
                  <TableCell align="right">
                    <Box display="flex" justifyContent="flex-end" style={{ gap: 6 }}>
                      {inv.pixCopyPaste && (
                        <Button
                          size="small"
                          onClick={() => {
                            navigator.clipboard?.writeText(inv.pixCopyPaste);
                            toast.info("Pix Copia e Cola copiado!");
                          }}
                        >
                          Pix
                        </Button>
                      )}
                      {["open", "overdue"].includes(inv.status) && (
                        <Button size="small" variant="outlined" color="primary" onClick={() => setReconcileTarget(inv)}>
                          Baixa Externa
                        </Button>
                      )}
                      {!inv.nfseNumber && (
                        <Button
                          size="small"
                          onClick={async () => {
                            await phase5Service.issueInvoiceNfse(inv.id);
                            toast.success("NFS-e emitida!");
                            load();
                          }}
                        >
                          Emitir NFS-e
                        </Button>
                      )}
                    </Box>
                  </TableCell>
                </TableRow>
              );
            })}
          </TableBody>
        </Table>
      </Paper>

      <Paper style={{ padding: 16, overflowX: "auto" }}>
        <Typography variant="subtitle1" style={{ fontWeight: 700, marginBottom: 10 }}>
          Apuração de Consumo por Tenant (Base + Módulos Habilitados c/ Preço + Excedente Acima da Cota)
        </Typography>
        <Table size="small">
          <TableHead>
            <TableRow>
              <TableCell>Tenant</TableCell>
              <TableCell>Mês</TableCell>
              <TableCell align="right">Plano Base</TableCell>
              <TableCell align="right">Módulos</TableCell>
              <TableCell align="right">Excedentes</TableCell>
              <TableCell align="right">Descontos/Créd.</TableCell>
              <TableCell align="right">Total Faturado</TableCell>
              <TableCell align="right">Margem</TableCell>
            </TableRow>
          </TableHead>
          <TableBody>
            {(data.runs || []).map((r) => (
              <TableRow key={r.id}>
                <TableCell>{r.targetCompany?.name || `#${r.targetCompanyId}`}</TableCell>
                <TableCell>{r.periodMonth}</TableCell>
                <TableCell align="right">R$ {Number(r.basePlanAmount || 0).toFixed(2)}</TableCell>
                <TableCell align="right">R$ {Number(r.enabledModulesAmount || 0).toFixed(2)}</TableCell>
                <TableCell align="right">R$ {Number(r.overageAmount || 0).toFixed(2)}</TableCell>
                <TableCell align="right">- R$ {(Number(r.discountAmount || 0) + Number(r.creditAppliedAmount || 0)).toFixed(2)}</TableCell>
                <TableCell align="right"><strong>R$ {Number(r.totalBilled || 0).toFixed(2)}</strong></TableCell>
                <TableCell align="right" style={{ color: "#15803D" }}>R$ {Number(r.grossMargin || 0).toFixed(2)}</TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </Paper>

      <Dialog open={Boolean(reconcileTarget)} onClose={() => setReconcileTarget(null)} maxWidth="sm" fullWidth>
        <DialogTitle>Reconciliar Pagamento Externo (Fatura #{reconcileTarget?.id})</DialogTitle>
        <DialogContent>
          <Typography variant="body2" color="textSecondary" style={{ marginBottom: 12 }}>
            Ao dar baixa externa, esta fatura é marcada como reconciliada e fica protegida contra qualquer cobrança automática duplicada na cadência ou virada de mês.
          </Typography>
          <TextField
            fullWidth
            label="Observação / Comprovante externo"
            variant="outlined"
            size="small"
            value={reconcileNote}
            onChange={(e) => setReconcileNote(e.target.value)}
          />
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setReconcileTarget(null)}>Cancelar</Button>
          <Button
            variant="contained"
            color="primary"
            onClick={async () => {
              await phase5Service.reconcileInvoiceExternal(reconcileTarget.id, { note: reconcileNote });
              toast.success("Fatura reconciliada sem cobrança duplicada!");
              setReconcileTarget(null);
              load();
            }}
          >
            Confirmar Baixa Externa
          </Button>
        </DialogActions>
      </Dialog>
    </Box>
  );
}
