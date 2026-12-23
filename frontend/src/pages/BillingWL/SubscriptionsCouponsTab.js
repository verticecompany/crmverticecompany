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

export default function SubscriptionsCouponsTab() {
  const [subsData, setSubsData] = useState({ subscriptions: [], tenants: [] });
  const [coupons, setCoupons] = useState([]);
  const [subForm, setSubForm] = useState({
    targetCompanyId: "",
    status: "active",
    paymentMethod: "pix",
    billingDay: 10,
    affiliateCode: "",
    commissionPct: 0
  });
  const [couponForm, setCouponForm] = useState({
    code: "",
    kind: "coupon",
    discountType: "percent",
    value: 10
  });

  const load = async () => {
    try {
      const [s, c] = await Promise.all([phase5Service.listSubscriptions(), phase5Service.listCoupons()]);
      setSubsData(s || { subscriptions: [], tenants: [] });
      setCoupons(Array.isArray(c) ? c : []);
    } catch {
      toast.error("Erro ao carregar assinaturas e cupons.");
    }
  };

  useEffect(() => {
    load();
  }, []);

  return (
    <Box display="grid" style={{ gap: 16 }}>
      <Paper style={{ padding: 16 }}>
        <Typography variant="subtitle1" style={{ fontWeight: 700, marginBottom: 10 }}>
          Gerenciar Assinatura de Tenant (Trial / Ativa / Inadimplente / Cancelada)
        </Typography>
        <form
          onSubmit={async (e) => {
            e.preventDefault();
            await phase5Service.saveSubscription({
              ...subForm,
              targetCompanyId: Number(subForm.targetCompanyId || subsData.tenants?.[0]?.id)
            });
            toast.success("Assinatura atualizada!");
            load();
          }}
          style={{ display: "grid", gap: 10, gridTemplateColumns: "repeat(auto-fit, minmax(150px, 1fr))", marginBottom: 14 }}
        >
          <TextField select SelectProps={{ native: true }} size="small" variant="outlined" label="Tenant" value={subForm.targetCompanyId} onChange={(e) => setSubForm({ ...subForm, targetCompanyId: e.target.value })}>
            <option value="">Selecionar</option>
            {(subsData.tenants || []).map((t) => <option key={t.id} value={t.id}>{t.name}</option>)}
          </TextField>
          <TextField select SelectProps={{ native: true }} size="small" variant="outlined" label="Status" value={subForm.status} onChange={(e) => setSubForm({ ...subForm, status: e.target.value })}>
            <option value="active">Ativa</option>
            <option value="trial">Trial</option>
            <option value="past_due">Inadimplente</option>
            <option value="canceled">Cancelada</option>
          </TextField>
          <TextField select SelectProps={{ native: true }} size="small" variant="outlined" label="Pagamento" value={subForm.paymentMethod} onChange={(e) => setSubForm({ ...subForm, paymentMethod: e.target.value })}>
            <option value="pix">Pix</option>
            <option value="boleto">Boleto</option>
            <option value="card">Cartão</option>
          </TextField>
          <TextField label="Dia Venc." type="number" size="small" variant="outlined" value={subForm.billingDay} onChange={(e) => setSubForm({ ...subForm, billingDay: Number(e.target.value) })} />
          <TextField label="Cód. Afiliado" size="small" variant="outlined" value={subForm.affiliateCode} onChange={(e) => setSubForm({ ...subForm, affiliateCode: e.target.value })} />
          <TextField label="Comissão (%)" type="number" size="small" variant="outlined" value={subForm.commissionPct} onChange={(e) => setSubForm({ ...subForm, commissionPct: Number(e.target.value) })} />
          <Button type="submit" variant="contained" color="primary">Salvar Assinatura</Button>
        </form>

        <Table size="small">
          <TableHead><TableRow><TableCell>Tenant</TableCell><TableCell>Status</TableCell><TableCell>Meio</TableCell><TableCell>Créditos Carteira</TableCell><TableCell>Afiliado / Split</TableCell></TableRow></TableHead>
          <TableBody>
            {(subsData.subscriptions || []).map((s) => (
              <TableRow key={s.id}>
                <TableCell>{s.targetCompany?.name || `Tenant #${s.targetCompanyId}`}</TableCell>
                <TableCell><Chip size="small" label={s.status} /></TableCell>
                <TableCell>{s.paymentMethod}</TableCell>
                <TableCell>R$ {Number(s.creditBalance || 0).toFixed(2)}</TableCell>
                <TableCell>{s.affiliateCode ? `${s.affiliateCode} (${s.commissionPct}%)` : "—"}</TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </Paper>

      <Paper style={{ padding: 16 }}>
        <Typography variant="subtitle1" style={{ fontWeight: 700, marginBottom: 10 }}>
          Cupons, Descontos e Reajustes Programados
        </Typography>
        <form
          onSubmit={async (e) => {
            e.preventDefault();
            await phase5Service.saveCoupon(couponForm);
            toast.success("Cupom / Regra criado!");
            setCouponForm({ code: "", kind: "coupon", discountType: "percent", value: 10 });
            load();
          }}
          style={{ display: "grid", gap: 10, gridTemplateColumns: "repeat(auto-fit, minmax(160px, 1fr))", marginBottom: 14 }}
        >
          <TextField label="Código" size="small" variant="outlined" required value={couponForm.code} onChange={(e) => setCouponForm({ ...couponForm, code: e.target.value })} />
          <TextField select SelectProps={{ native: true }} label="Tipo" size="small" variant="outlined" value={couponForm.kind} onChange={(e) => setCouponForm({ ...couponForm, kind: e.target.value })}>
            <option value="coupon">Cupom Desconto</option>
            <option value="credit">Crédito</option>
            <option value="adjustment">Reajuste Programado</option>
          </TextField>
          <TextField select SelectProps={{ native: true }} label="Modo" size="small" variant="outlined" value={couponForm.discountType} onChange={(e) => setCouponForm({ ...couponForm, discountType: e.target.value })}>
            <option value="percent">Percentual (%)</option>
            <option value="fixed">Valor Fixo (R$)</option>
          </TextField>
          <TextField label="Valor" type="number" size="small" variant="outlined" value={couponForm.value} onChange={(e) => setCouponForm({ ...couponForm, value: Number(e.target.value) })} />
          <Button type="submit" variant="contained" color="primary">Criar</Button>
        </form>
        <Table size="small">
          <TableHead><TableRow><TableCell>Código</TableCell><TableCell>Tipo</TableCell><TableCell>Desconto/Valor</TableCell><TableCell>Usos</TableCell></TableRow></TableHead>
          <TableBody>
            {coupons.map((c) => (
              <TableRow key={c.id}>
                <TableCell><strong>{c.code}</strong></TableCell>
                <TableCell>{c.kind}</TableCell>
                <TableCell>{c.discountType === "percent" ? `${c.value}%` : `R$ ${Number(c.value).toFixed(2)}`}</TableCell>
                <TableCell>{c.usedCount} / {c.maxUses}</TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </Paper>
    </Box>
  );
}
