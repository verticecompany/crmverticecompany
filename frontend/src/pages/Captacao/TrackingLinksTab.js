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
  Tooltip,
  Typography
} from "@material-ui/core";
import { Copy, Edit2, ExternalLink, Plus, Trash2 } from "lucide-react";
import captureService from "../../services/captureService";
import { toast } from "react-toastify";

const EMPTY_LINK = {
  name: "",
  slug: "",
  whatsappId: "",
  phoneNumber: "",
  prefillMessage: "Olá! Vim pelo anúncio e gostaria de mais informações.",
  utmSource: "meta",
  utmMedium: "cpc",
  utmCampaign: "",
  utmContent: "",
  utmTerm: "",
  queueId: "",
  responsibleUserId: "",
  pipelineId: "",
  stageKey: "new",
  tagsCsv: "",
  active: true
};

export default function TrackingLinksTab({ options, onChanged }) {
  const [links, setLinks] = useState([]);
  const [open, setOpen] = useState(false);
  const [editing, setEditing] = useState(null);
  const [form, setForm] = useState(EMPTY_LINK);

  const loadLinks = async () => {
    try {
      const data = await captureService.listTrackingLinks();
      setLinks(Array.isArray(data) ? data : []);
    } catch (err) {
      toast.error(err?.response?.data?.message || "Erro ao carregar links UTM.");
    }
  };

  useEffect(() => {
    loadLinks();
  }, []);

  const openNew = () => {
    setEditing(null);
    setForm({
      ...EMPTY_LINK,
      whatsappId: options?.whatsapps?.[0]?.id || "",
      phoneNumber: options?.whatsapps?.[0]?.number || "",
      queueId: options?.queues?.[0]?.id || "",
      pipelineId: options?.pipelines?.[0]?.id || ""
    });
    setOpen(true);
  };

  const openEdit = (item) => {
    setEditing(item);
    setForm({
      ...EMPTY_LINK,
      ...item,
      whatsappId: item.whatsappId || "",
      queueId: item.queueId || "",
      responsibleUserId: item.responsibleUserId || "",
      pipelineId: item.pipelineId || "",
      tagsCsv: Array.isArray(item.tagNames) ? item.tagNames.join(", ") : ""
    });
    setOpen(true);
  };

  const handleSave = async () => {
    try {
      const payload = {
        ...form,
        whatsappId: form.whatsappId || null,
        queueId: form.queueId || null,
        responsibleUserId: form.responsibleUserId || null,
        pipelineId: form.pipelineId || null,
        tagNames: String(form.tagsCsv || "")
          .split(",")
          .map((s) => s.trim())
          .filter(Boolean)
      };
      if (editing?.id) {
        await captureService.updateTrackingLink(editing.id, payload);
        toast.success("Link rastreável atualizado!");
      } else {
        await captureService.createTrackingLink(payload);
        toast.success("Link UTM criado!");
      }
      setOpen(false);
      await loadLinks();
      onChanged && onChanged();
    } catch (err) {
      toast.error(err?.response?.data?.message || "Erro ao salvar link UTM.");
    }
  };

  const handleDelete = async (item) => {
    if (!window.confirm(`Excluir link "${item.name}"?`)) return;
    try {
      await captureService.deleteTrackingLink(item.id);
      toast.success("Link removido.");
      await loadLinks();
      onChanged && onChanged();
    } catch (err) {
      toast.error("Erro ao excluir link.");
    }
  };

  const copyUrl = (url) => {
    navigator.clipboard.writeText(url);
    toast.success("Link copiado!");
  };

  return (
    <Box p={2}>
      <Paper variant="outlined" style={{ padding: 16, borderRadius: 12 }}>
        <Box display="flex" justifyContent="space-between" alignItems="center" mb={2} flexWrap="wrap" gridGap={12}>
          <Box>
            <Typography variant="h6" style={{ fontWeight: 700 }}>
              Campanhas Externas & Links WhatsApp UTM
            </Typography>
            <Typography variant="body2" color="textSecondary">
              Links rastreáveis com mensagem pré-preenchida e atribuição automática de fila, responsável, etiquetas e pipeline.
            </Typography>
          </Box>
          <Button variant="contained" color="primary" startIcon={<Plus size={16} />} onClick={openNew}>
            Gerar Link UTM
          </Button>
        </Box>

        <TableContainer>
          <Table size="small">
            <TableHead>
              <TableRow>
                <TableCell>Campanha / Link</TableCell>
                <TableCell>UTMs</TableCell>
                <TableCell align="center">Cliques</TableCell>
                <TableCell align="center">Conversas</TableCell>
                <TableCell align="center">Leads</TableCell>
                <TableCell align="center">Conversão</TableCell>
                <TableCell align="right">Ações</TableCell>
              </TableRow>
            </TableHead>
            <TableBody>
              {links.length === 0 ? (
                <TableRow>
                  <TableCell colSpan={7} align="center">
                    <Typography variant="body2" color="textSecondary" style={{ padding: 20 }}>
                      Nenhum link UTM criado ainda.
                    </Typography>
                  </TableCell>
                </TableRow>
              ) : (
                links.map((item) => {
                  const clicks = Number(item.clicksCount || 0);
                  const convs = Number(item.conversationsCount || 0);
                  const rate = clicks > 0 ? `${Math.round((convs / clicks) * 100)}%` : "0%";
                  const shortUrl = captureService.getTrackingShortUrl(item.slug);
                  return (
                    <TableRow key={item.id}>
                      <TableCell>
                        <Typography variant="subtitle2" style={{ fontWeight: 600 }}>{item.name}</Typography>
                        <Typography variant="caption" color="textSecondary">/r/{item.slug}</Typography>
                      </TableCell>
                      <TableCell>
                        <Typography variant="caption">
                          {item.utmSource || "—"} / {item.utmMedium || "—"} / {item.utmCampaign || "—"}
                        </Typography>
                      </TableCell>
                      <TableCell align="center">{clicks}</TableCell>
                      <TableCell align="center">{convs}</TableCell>
                      <TableCell align="center">{item.leadsCount || 0}</TableCell>
                      <TableCell align="center">
                        <Chip size="small" label={rate} color={convs > 0 ? "primary" : "default"} />
                      </TableCell>
                      <TableCell align="right">
                        <Tooltip title="Copiar link rastreável (/r/slug)">
                          <IconButton size="small" onClick={() => copyUrl(shortUrl)}>
                            <Copy size={15} />
                          </IconButton>
                        </Tooltip>
                        <Tooltip title="Testar redirecionamento WhatsApp">
                          <IconButton size="small" onClick={() => window.open(shortUrl, "_blank")}>
                            <ExternalLink size={15} />
                          </IconButton>
                        </Tooltip>
                        <Tooltip title="Editar">
                          <IconButton size="small" onClick={() => openEdit(item)}>
                            <Edit2 size={15} />
                          </IconButton>
                        </Tooltip>
                        <Tooltip title="Excluir">
                          <IconButton size="small" onClick={() => handleDelete(item)}>
                            <Trash2 size={15} />
                          </IconButton>
                        </Tooltip>
                      </TableCell>
                    </TableRow>
                  );
                })
              )}
            </TableBody>
          </Table>
        </TableContainer>
      </Paper>

      <Dialog open={open} onClose={() => setOpen(false)} maxWidth="md" fullWidth>
        <DialogTitle>{editing?.id ? "Editar Link UTM" : "Novo Link Rastreável WhatsApp (UTM)"}</DialogTitle>
        <DialogContent dividers>
          <Grid container spacing={2}>
            <Grid item xs={12} sm={6}>
              <TextField
                label="Nome da Campanha *"
                fullWidth
                size="small"
                variant="outlined"
                value={form.name}
                onChange={(e) => setForm({ ...form, name: e.target.value })}
              />
            </Grid>
            <Grid item xs={12} sm={6}>
              <TextField
                label="Slug (/r/slug)"
                fullWidth
                size="small"
                variant="outlined"
                value={form.slug}
                onChange={(e) => setForm({ ...form, slug: e.target.value })}
              />
            </Grid>
            <Grid item xs={12} sm={6}>
              <TextField
                select
                label="Instância WhatsApp"
                fullWidth
                size="small"
                variant="outlined"
                value={form.whatsappId || ""}
                onChange={(e) => {
                  const selected = (options?.whatsapps || []).find(
                    (w) => Number(w.id) === Number(e.target.value)
                  );
                  setForm({
                    ...form,
                    whatsappId: e.target.value,
                    phoneNumber: selected?.number || form.phoneNumber
                  });
                }}
              >
                <MenuItem value="">Informar número manualmente</MenuItem>
                {(options?.whatsapps || []).map((w) => (
                  <MenuItem key={w.id} value={w.id}>{w.name} ({w.number || w.channel})</MenuItem>
                ))}
              </TextField>
            </Grid>
            <Grid item xs={12} sm={6}>
              <TextField
                label="Número WhatsApp destino (DDI+DDD+Número)"
                fullWidth
                size="small"
                variant="outlined"
                placeholder="5511999999999"
                value={form.phoneNumber || ""}
                onChange={(e) => setForm({ ...form, phoneNumber: e.target.value })}
              />
            </Grid>
            <Grid item xs={12}>
              <TextField
                label="Mensagem pré-preenchida (receberá tag [ref:slug] para atribuição exata)"
                fullWidth
                size="small"
                variant="outlined"
                value={form.prefillMessage || ""}
                onChange={(e) => setForm({ ...form, prefillMessage: e.target.value })}
              />
            </Grid>
            <Grid item xs={12} sm={4}>
              <TextField
                label="utm_source"
                fullWidth
                size="small"
                variant="outlined"
                value={form.utmSource || ""}
                onChange={(e) => setForm({ ...form, utmSource: e.target.value })}
              />
            </Grid>
            <Grid item xs={12} sm={4}>
              <TextField
                label="utm_medium"
                fullWidth
                size="small"
                variant="outlined"
                value={form.utmMedium || ""}
                onChange={(e) => setForm({ ...form, utmMedium: e.target.value })}
              />
            </Grid>
            <Grid item xs={12} sm={4}>
              <TextField
                label="utm_campaign"
                fullWidth
                size="small"
                variant="outlined"
                value={form.utmCampaign || ""}
                onChange={(e) => setForm({ ...form, utmCampaign: e.target.value })}
              />
            </Grid>
            <Grid item xs={12} sm={4}>
              <TextField
                select
                label="Fila de destino"
                fullWidth
                size="small"
                variant="outlined"
                value={form.queueId || ""}
                onChange={(e) => setForm({ ...form, queueId: e.target.value })}
              >
                <MenuItem value="">Nenhuma</MenuItem>
                {(options?.queues || []).map((q) => (
                  <MenuItem key={q.id} value={q.id}>{q.name}</MenuItem>
                ))}
              </TextField>
            </Grid>
            <Grid item xs={12} sm={4}>
              <TextField
                select
                label="Responsável"
                fullWidth
                size="small"
                variant="outlined"
                value={form.responsibleUserId || ""}
                onChange={(e) => setForm({ ...form, responsibleUserId: e.target.value })}
              >
                <MenuItem value="">Nenhum</MenuItem>
                {(options?.users || []).map((u) => (
                  <MenuItem key={u.id} value={u.id}>{u.name}</MenuItem>
                ))}
              </TextField>
            </Grid>
            <Grid item xs={12} sm={4}>
              <TextField
                select
                label="Pipeline CRM"
                fullWidth
                size="small"
                variant="outlined"
                value={form.pipelineId || ""}
                onChange={(e) => setForm({ ...form, pipelineId: e.target.value })}
              >
                <MenuItem value="">Nenhum</MenuItem>
                {(options?.pipelines || []).map((p) => (
                  <MenuItem key={p.id} value={p.id}>{p.name}</MenuItem>
                ))}
              </TextField>
            </Grid>
            <Grid item xs={12}>
              <TextField
                label="Etiquetas aplicadas automaticamente (vírgula)"
                fullWidth
                size="small"
                variant="outlined"
                placeholder="meta-ads, whatsapp-direto"
                value={form.tagsCsv || ""}
                onChange={(e) => setForm({ ...form, tagsCsv: e.target.value })}
              />
            </Grid>
          </Grid>
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setOpen(false)}>Cancelar</Button>
          <Button variant="contained" color="primary" onClick={handleSave}>Salvar Link UTM</Button>
        </DialogActions>
      </Dialog>
    </Box>
  );
}
