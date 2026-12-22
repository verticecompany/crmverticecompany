import React, { useEffect, useState } from "react";
import {
  Box,
  Button,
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
import { Edit2, Link2, Plus, Trash2 } from "lucide-react";
import crmProService from "../../services/crmProService";
import { toast } from "react-toastify";

const EMPTY_ITEM = {
  name: "",
  itemType: "product",
  price: "",
  costPrice: "",
  billingRecurrence: "one_time",
  sku: "",
  quantity: 1,
  unitLabel: "",
  category: "",
  description: ""
};

const RECURRENCE_LABELS = {
  one_time: "Único",
  monthly: "Mensal",
  quarterly: "Trimestral",
  yearly: "Anual"
};

export default function ProductsCatalogTab({ options, onChanged }) {
  const [items, setItems] = useState([]);
  const [open, setOpen] = useState(false);
  const [form, setForm] = useState(EMPTY_ITEM);
  const [linkOpen, setLinkOpen] = useState(false);
  const [selectedLeadId, setSelectedLeadId] = useState("");
  const [selectedItems, setSelectedItems] = useState([]);

  const loadCatalog = async () => {
    try {
      const data = await crmProService.listCatalog();
      setItems(Array.isArray(data) ? data : []);
    } catch (err) {
      toast.error(err?.response?.data?.message || "Erro ao carregar catálogo.");
    }
  };

  useEffect(() => {
    loadCatalog();
  }, []);

  const handleSave = async () => {
    try {
      await crmProService.saveCatalogItem(form);
      toast.success("Item salvo no catálogo!");
      setOpen(false);
      loadCatalog();
      onChanged && onChanged();
    } catch (err) {
      toast.error(err?.response?.data?.message || "Erro ao salvar item.");
    }
  };

  const handleLinkOpportunity = async () => {
    if (!selectedLeadId || selectedItems.length === 0) return;
    try {
      await crmProService.linkProductsToOpportunity(selectedLeadId, selectedItems, true);
      toast.success("Produtos vinculados à oportunidade e valor atualizado!");
      setLinkOpen(false);
      setSelectedItems([]);
      onChanged && onChanged();
    } catch (err) {
      toast.error(err?.response?.data?.message || "Erro ao vincular produtos.");
    }
  };

  const addItemToOpp = (item) => {
    setSelectedItems((prev) => [
      ...prev,
      {
        inventoryId: item.id,
        name: item.name,
        sku: item.sku || "",
        quantity: 1,
        unitPrice: Number(item.price || 0),
        costPrice: item.costPrice != null ? Number(item.costPrice) : undefined,
        recurrence: item.billingRecurrence || "one_time",
        subtotal: Number(item.price || 0)
      }
    ]);
  };

  return (
    <Box p={2}>
      <Paper variant="outlined" style={{ padding: 16, borderRadius: 12 }}>
        <Box display="flex" justifyContent="space-between" alignItems="center" mb={2} flexWrap="wrap" gridGap={10}>
          <Box>
            <Typography variant="h6" style={{ fontWeight: 700 }}>
              Produtos & Serviços (Preço, Custo, Margem, SKU e Recorrência)
            </Typography>
            <Typography variant="body2" color="textSecondary">
              Cadastre itens avulsos ou recorrentes e vincule diretamente às oportunidades e propostas.
            </Typography>
          </Box>
          <Box display="flex" gridGap={8}>
            <Button
              variant="outlined"
              startIcon={<Link2 size={15} />}
              onClick={() => {
                setSelectedLeadId(options?.leads?.[0]?.id || "");
                setSelectedItems([]);
                setLinkOpen(true);
              }}
            >
              Vincular à Oportunidade
            </Button>
            <Button
              variant="contained"
              color="primary"
              startIcon={<Plus size={15} />}
              onClick={() => {
                setForm(EMPTY_ITEM);
                setOpen(true);
              }}
            >
              Novo Produto / Serviço
            </Button>
          </Box>
        </Box>

        <TableContainer>
          <Table size="small">
            <TableHead>
              <TableRow>
                <TableCell>Nome</TableCell>
                <TableCell>Tipo</TableCell>
                <TableCell>SKU</TableCell>
                <TableCell>Recorrência</TableCell>
                <TableCell align="right">Preço Venda</TableCell>
                <TableCell align="right">Custo</TableCell>
                <TableCell align="right">Margem</TableCell>
                <TableCell align="right">Ações</TableCell>
              </TableRow>
            </TableHead>
            <TableBody>
              {items.length === 0 ? (
                <TableRow>
                  <TableCell colSpan={8} align="center">Nenhum produto ou serviço cadastrado.</TableCell>
                </TableRow>
              ) : (
                items.map((it) => {
                  const p = Number(it.price || 0);
                  const c = Number(it.costPrice || 0);
                  const margin = p > 0 && it.costPrice != null ? `${Math.round(((p - c) / p) * 100)}%` : "—";
                  return (
                    <TableRow key={it.id}>
                      <TableCell style={{ fontWeight: 600 }}>{it.name}</TableCell>
                      <TableCell>
                        <Chip size="small" label={it.itemType === "service" ? "Serviço" : "Produto"} />
                      </TableCell>
                      <TableCell>{it.sku || "—"}</TableCell>
                      <TableCell>{RECURRENCE_LABELS[it.billingRecurrence] || "Único"}</TableCell>
                      <TableCell align="right">R$ {p.toFixed(2)}</TableCell>
                      <TableCell align="right">{it.costPrice != null ? `R$ ${c.toFixed(2)}` : "—"}</TableCell>
                      <TableCell align="right">{margin}</TableCell>
                      <TableCell align="right">
                        <IconButton
                          size="small"
                          onClick={() => {
                            setForm({ ...EMPTY_ITEM, ...it });
                            setOpen(true);
                          }}
                        >
                          <Edit2 size={15} />
                        </IconButton>
                        <IconButton
                          size="small"
                          onClick={async () => {
                            await crmProService.deleteCatalogItem(it.id);
                            loadCatalog();
                          }}
                        >
                          <Trash2 size={15} />
                        </IconButton>
                      </TableCell>
                    </TableRow>
                  );
                })
              )}
            </TableBody>
          </Table>
        </TableContainer>
      </Paper>

      <Dialog open={open} onClose={() => setOpen(false)} maxWidth="sm" fullWidth>
        <DialogTitle>{form.id ? "Editar Item" : "Novo Produto ou Serviço"}</DialogTitle>
        <DialogContent dividers>
          <Grid container spacing={2}>
            <Grid item xs={12} sm={8}>
              <TextField label="Nome *" fullWidth size="small" variant="outlined" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} />
            </Grid>
            <Grid item xs={12} sm={4}>
              <TextField select label="Tipo" fullWidth size="small" variant="outlined" value={form.itemType} onChange={(e) => setForm({ ...form, itemType: e.target.value })}>
                <MenuItem value="product">Produto</MenuItem>
                <MenuItem value="service">Serviço</MenuItem>
              </TextField>
            </Grid>
            <Grid item xs={6} sm={4}>
              <TextField type="number" label="Preço de Venda (R$)" fullWidth size="small" variant="outlined" value={form.price} onChange={(e) => setForm({ ...form, price: e.target.value })} />
            </Grid>
            <Grid item xs={6} sm={4}>
              <TextField type="number" label="Custo (R$)" fullWidth size="small" variant="outlined" value={form.costPrice} onChange={(e) => setForm({ ...form, costPrice: e.target.value })} />
            </Grid>
            <Grid item xs={12} sm={4}>
              <TextField select label="Recorrência" fullWidth size="small" variant="outlined" value={form.billingRecurrence} onChange={(e) => setForm({ ...form, billingRecurrence: e.target.value })}>
                <MenuItem value="one_time">Único</MenuItem>
                <MenuItem value="monthly">Mensal</MenuItem>
                <MenuItem value="quarterly">Trimestral</MenuItem>
                <MenuItem value="yearly">Anual</MenuItem>
              </TextField>
            </Grid>
            <Grid item xs={6} sm={4}>
              <TextField label="SKU" fullWidth size="small" variant="outlined" value={form.sku || ""} onChange={(e) => setForm({ ...form, sku: e.target.value })} />
            </Grid>
            <Grid item xs={6} sm={4}>
              <TextField type="number" label="Estoque / Qtd" fullWidth size="small" variant="outlined" value={form.quantity} onChange={(e) => setForm({ ...form, quantity: e.target.value })} />
            </Grid>
            <Grid item xs={12} sm={4}>
              <TextField label="Unidade (ex: un, hora, mês)" fullWidth size="small" variant="outlined" value={form.unitLabel || ""} onChange={(e) => setForm({ ...form, unitLabel: e.target.value })} />
            </Grid>
            <Grid item xs={12}>
              <TextField label="Descrição" fullWidth multiline rows={2} size="small" variant="outlined" value={form.description || ""} onChange={(e) => setForm({ ...form, description: e.target.value })} />
            </Grid>
          </Grid>
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setOpen(false)}>Cancelar</Button>
          <Button variant="contained" color="primary" onClick={handleSave}>Salvar</Button>
        </DialogActions>
      </Dialog>

      <Dialog open={linkOpen} onClose={() => setLinkOpen(false)} maxWidth="md" fullWidth>
        <DialogTitle>Vincular Itens à Oportunidade</DialogTitle>
        <DialogContent dividers>
          <TextField
            select
            label="Oportunidade *"
            fullWidth
            size="small"
            variant="outlined"
            style={{ marginBottom: 14 }}
            value={selectedLeadId}
            onChange={(e) => setSelectedLeadId(e.target.value)}
          >
            {(options?.leads || []).map((l) => (
              <MenuItem key={l.id} value={l.id}>{l.name} — R$ {l.value || 0}</MenuItem>
            ))}
          </TextField>

          <Typography variant="subtitle2" style={{ fontWeight: 700, marginBottom: 8 }}>
            Clique nos itens para adicionar:
          </Typography>
          <Box display="flex" flexWrap="wrap" gridGap={6} mb={2}>
            {items.map((it) => (
              <Chip key={it.id} label={`${it.name} (R$ ${Number(it.price || 0).toFixed(2)})`} clickable onClick={() => addItemToOpp(it)} />
            ))}
          </Box>

          <Table size="small">
            <TableHead>
              <TableRow>
                <TableCell>Item</TableCell>
                <TableCell width={90}>Qtd</TableCell>
                <TableCell width={120}>Unitário</TableCell>
                <TableCell align="right">Subtotal</TableCell>
              </TableRow>
            </TableHead>
            <TableBody>
              {selectedItems.map((si, idx) => (
                <TableRow key={idx}>
                  <TableCell>{si.name}</TableCell>
                  <TableCell>
                    <TextField
                      type="number"
                      size="small"
                      value={si.quantity}
                      onChange={(e) => {
                        const qty = Math.max(1, Number(e.target.value || 1));
                        setSelectedItems((prev) =>
                          prev.map((row, i) => (i === idx ? { ...row, quantity: qty, subtotal: qty * row.unitPrice } : row))
                        );
                      }}
                    />
                  </TableCell>
                  <TableCell>R$ {Number(si.unitPrice).toFixed(2)}</TableCell>
                  <TableCell align="right">R$ {Number(si.subtotal).toFixed(2)}</TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setLinkOpen(false)}>Cancelar</Button>
          <Button variant="contained" color="primary" onClick={handleLinkOpportunity} disabled={!selectedLeadId || selectedItems.length === 0}>
            Vincular & Atualizar Valor
          </Button>
        </DialogActions>
      </Dialog>
    </Box>
  );
}
