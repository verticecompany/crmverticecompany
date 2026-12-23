import React, { useEffect, useState } from "react";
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

export default function CatalogAndPricingTab() {
  const [catalog, setCatalog] = useState({ products: [], priceTables: [], plansQuotas: [] });
  const [prodForm, setProdForm] = useState({
    code: "",
    name: "",
    category: "module",
    costPrice: 10,
    salePrice: 49,
    includedQuotaDefault: 0,
    overagePrice: 0,
    moduleFlagKey: ""
  });
  const [quotaEdits, setQuotaEdits] = useState({});

  const load = async () => {
    try {
      const res = await phase5Service.getWlCatalog();
      setCatalog(res || { products: [], priceTables: [], plansQuotas: [] });
    } catch {
      toast.error("Erro ao carregar catálogo WL.");
    }
  };

  useEffect(() => {
    load();
  }, []);

  const handleSaveProduct = async (e) => {
    e.preventDefault();
    try {
      await phase5Service.saveWlProduct(prodForm);
      toast.success("Produto vendável cadastrado!");
      setProdForm({ code: "", name: "", category: "module", costPrice: 10, salePrice: 49, includedQuotaDefault: 0, overagePrice: 0, moduleFlagKey: "" });
      load();
    } catch (err) {
      toast.error(err?.response?.data?.message || "Erro ao salvar produto.");
    }
  };

  return (
    <Box display="grid" style={{ gap: 16 }}>
      <Paper style={{ padding: 16 }}>
        <Typography variant="subtitle1" style={{ fontWeight: 700, marginBottom: 10 }}>
          Catálogo de Produtos Vendáveis (Módulos, Usuários, Instâncias, IA/SMS)
        </Typography>
        <form onSubmit={handleSaveProduct} style={{ display: "grid", gap: 10, gridTemplateColumns: "repeat(auto-fit, minmax(150px, 1fr))", marginBottom: 14 }}>
          <TextField label="Código" size="small" variant="outlined" required value={prodForm.code} onChange={(e) => setProdForm({ ...prodForm, code: e.target.value })} />
          <TextField label="Nome" size="small" variant="outlined" required value={prodForm.name} onChange={(e) => setProdForm({ ...prodForm, name: e.target.value })} />
          <TextField select SelectProps={{ native: true }} label="Categoria" size="small" variant="outlined" value={prodForm.category} onChange={(e) => setProdForm({ ...prodForm, category: e.target.value })}>
            <option value="module">Módulo</option>
            <option value="users">Usuários</option>
            <option value="instances">Instâncias</option>
            <option value="ai_credits">Créditos IA</option>
            <option value="sms_credits">Créditos SMS</option>
            <option value="storage">Armazenamento</option>
          </TextField>
          <TextField label="Custo (R$)" type="number" size="small" variant="outlined" value={prodForm.costPrice} onChange={(e) => setProdForm({ ...prodForm, costPrice: Number(e.target.value) })} />
          <TextField label="Venda (R$)" type="number" size="small" variant="outlined" value={prodForm.salePrice} onChange={(e) => setProdForm({ ...prodForm, salePrice: Number(e.target.value) })} />
          <TextField label="Excedente/un" type="number" size="small" variant="outlined" value={prodForm.overagePrice} onChange={(e) => setProdForm({ ...prodForm, overagePrice: Number(e.target.value) })} />
          <Button type="submit" variant="contained" color="primary">Salvar Produto</Button>
        </form>

        <Table size="small">
          <TableHead><TableRow><TableCell>Código</TableCell><TableCell>Produto</TableCell><TableCell>Categoria</TableCell><TableCell align="right">Custo</TableCell><TableCell align="right">Venda</TableCell><TableCell align="right">Excedente</TableCell></TableRow></TableHead>
          <TableBody>
            {(catalog.products || []).map((p) => (
              <TableRow key={p.id}>
                <TableCell>{p.code}</TableCell>
                <TableCell><strong>{p.name}</strong></TableCell>
                <TableCell>{p.category}</TableCell>
                <TableCell align="right">R$ {Number(p.costPrice || 0).toFixed(2)}</TableCell>
                <TableCell align="right">R$ {Number(p.salePrice || 0).toFixed(2)}</TableCell>
                <TableCell align="right">R$ {Number(p.overagePrice || 0).toFixed(2)}</TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </Paper>

      <Paper style={{ padding: 16, overflowX: "auto" }}>
        <Typography variant="subtitle1" style={{ fontWeight: 700, marginBottom: 4 }}>
          Cotas Inclusas Reais e Excedentes por Plano
        </Typography>
        <Typography variant="caption" color="textSecondary" display="block" style={{ marginBottom: 12 }}>
          Excedente só é cobrado acima da cota inclusa configurada. Módulos pagos só cobram quando habilitados com preço &gt; R$ 0.
        </Typography>
        <Table size="small">
          <TableHead>
            <TableRow>
              <TableCell>Plano</TableCell>
              <TableCell>Valor Base</TableCell>
              <TableCell>Usuários Inc.</TableCell>
              <TableCell>Conexões Inc.</TableCell>
              <TableCell>IA Créd. Inc.</TableCell>
              <TableCell>SMS Inc.</TableCell>
              <TableCell>Exc. Usuário (R$)</TableCell>
              <TableCell align="right">Salvar</TableCell>
            </TableRow>
          </TableHead>
          <TableBody>
            {(catalog.plansQuotas || []).map(({ plan, quota }) => {
              const draft = quotaEdits[plan.id] || quota;
              const setField = (k, v) =>
                setQuotaEdits((prev) => ({ ...prev, [plan.id]: { ...draft, [k]: v } }));
              return (
                <TableRow key={plan.id}>
                  <TableCell><strong>{plan.name}</strong></TableCell>
                  <TableCell>R$ {plan.amount}</TableCell>
                  <TableCell>
                    <TextField type="number" size="small" style={{ width: 70 }} value={draft.includedUsers ?? 3} onChange={(e) => setField("includedUsers", Number(e.target.value))} />
                  </TableCell>
                  <TableCell>
                    <TextField type="number" size="small" style={{ width: 70 }} value={draft.includedConnections ?? 1} onChange={(e) => setField("includedConnections", Number(e.target.value))} />
                  </TableCell>
                  <TableCell>
                    <TextField type="number" size="small" style={{ width: 85 }} value={draft.includedAiCredits ?? 0} onChange={(e) => setField("includedAiCredits", Number(e.target.value))} />
                  </TableCell>
                  <TableCell>
                    <TextField type="number" size="small" style={{ width: 75 }} value={draft.includedSmsCredits ?? 0} onChange={(e) => setField("includedSmsCredits", Number(e.target.value))} />
                  </TableCell>
                  <TableCell>
                    <TextField
                      type="number"
                      size="small"
                      style={{ width: 80 }}
                      value={draft.overageRates?.user ?? 29}
                      onChange={(e) => setField("overageRates", { ...(draft.overageRates || {}), user: Number(e.target.value) })}
                    />
                  </TableCell>
                  <TableCell align="right">
                    <Button
                      size="small"
                      variant="outlined"
                      color="primary"
                      onClick={async () => {
                        await phase5Service.savePlanQuota(plan.id, draft);
                        toast.success(`Cotas do plano ${plan.name} salvas!`);
                        load();
                      }}
                    >
                      Salvar Cota
                    </Button>
                  </TableCell>
                </TableRow>
              );
            })}
          </TableBody>
        </Table>
      </Paper>
    </Box>
  );
}
