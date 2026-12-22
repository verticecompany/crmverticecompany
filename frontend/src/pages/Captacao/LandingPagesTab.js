import React, { useEffect, useState } from "react";
import {
  Box,
  Button,
  Chip,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  FormControlLabel,
  Grid,
  IconButton,
  MenuItem,
  Paper,
  Switch,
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
import { ArrowDown, ArrowUp, Edit2, ExternalLink, Plus, Trash2 } from "lucide-react";
import captureService from "../../services/captureService";
import { toast } from "react-toastify";

const BLOCK_TYPES = [
  { value: "hero", label: "Hero (Título + Subtítulo + CTA)" },
  { value: "text", label: "Bloco de Texto" },
  { value: "image", label: "Imagem (URL)" },
  { value: "form", label: "Formulário Embutido" },
  { value: "whatsapp_button", label: "Botão WhatsApp" }
];

const DEFAULT_BLOCKS = [
  {
    type: "hero",
    heading: "Transforme seus resultados hoje",
    subheading: "Preencha abaixo e fale com nosso time especialista em minutos.",
    ctaText: "Falar agora",
    ctaHref: "#captura"
  },
  {
    type: "form",
    heading: "Solicite uma demonstração"
  }
];

export default function LandingPagesTab({ onChanged }) {
  const [pages, setPages] = useState([]);
  const [forms, setForms] = useState([]);
  const [links, setLinks] = useState([]);
  const [open, setOpen] = useState(false);
  const [editing, setEditing] = useState(null);
  const [state, setState] = useState({
    title: "",
    slug: "",
    published: false,
    metaPixelId: "",
    primaryColor: "#1976d2",
    logoUrl: "",
    captureFormId: "",
    whatsappTrackingLinkId: "",
    blocks: DEFAULT_BLOCKS
  });

  const loadAll = async () => {
    try {
      const [lpList, formList, linkList] = await Promise.all([
        captureService.listLandingPages(),
        captureService.listForms(),
        captureService.listTrackingLinks()
      ]);
      setPages(Array.isArray(lpList) ? lpList : []);
      setForms(Array.isArray(formList) ? formList : []);
      setLinks(Array.isArray(linkList) ? linkList : []);
    } catch (err) {
      toast.error(err?.response?.data?.message || "Erro ao carregar Landing Pages.");
    }
  };

  useEffect(() => {
    loadAll();
  }, []);

  const openCreate = () => {
    setEditing(null);
    setState({
      title: "",
      slug: "",
      published: true,
      metaPixelId: "",
      primaryColor: "#1976d2",
      logoUrl: "",
      captureFormId: forms?.[0]?.id || "",
      whatsappTrackingLinkId: links?.[0]?.id || "",
      blocks: DEFAULT_BLOCKS
    });
    setOpen(true);
  };

  const openEdit = (lp) => {
    setEditing(lp);
    setState({
      title: lp.title || "",
      slug: lp.slug || "",
      published: Boolean(lp.published),
      metaPixelId: lp.metaPixelId || "",
      primaryColor: lp.primaryColor || "#1976d2",
      logoUrl: lp.logoUrl || "",
      captureFormId: lp.captureFormId || "",
      whatsappTrackingLinkId: lp.whatsappTrackingLinkId || "",
      blocks: Array.isArray(lp.blocks) && lp.blocks.length ? lp.blocks : DEFAULT_BLOCKS
    });
    setOpen(true);
  };

  const addBlock = (type) => {
    const newBlock = {
      type,
      heading:
        type === "hero"
          ? "Título de destaque"
          : type === "text"
          ? "Sobre nossa solução"
          : type === "form"
          ? "Preencha seus dados"
          : type === "whatsapp_button"
          ? "Atendimento imediato no WhatsApp"
          : "",
      subheading: type === "hero" ? "Subtítulo persuasivo" : "",
      body: type === "text" ? "Descreva os principais benefícios da sua oferta." : "",
      imageUrl: "",
      buttonText: type === "whatsapp_button" ? "Chamar no WhatsApp" : "Saiba mais"
    };
    setState((prev) => ({ ...prev, blocks: [...prev.blocks, newBlock] }));
  };

  const updateBlock = (idx, patch) => {
    setState((prev) => {
      const next = [...prev.blocks];
      next[idx] = { ...next[idx], ...patch };
      return { ...prev, blocks: next };
    });
  };

  const moveBlock = (idx, dir) => {
    const target = idx + dir;
    if (target < 0 || target >= state.blocks.length) return;
    setState((prev) => {
      const next = [...prev.blocks];
      const [item] = next.splice(idx, 1);
      next.splice(target, 0, item);
      return { ...prev, blocks: next };
    });
  };

  const removeBlock = (idx) => {
    setState((prev) => ({
      ...prev,
      blocks: prev.blocks.filter((_, i) => i !== idx)
    }));
  };

  const handleSave = async () => {
    try {
      const payload = {
        ...state,
        captureFormId: state.captureFormId || null,
        whatsappTrackingLinkId: state.whatsappTrackingLinkId || null
      };
      if (editing?.id) {
        await captureService.updateLandingPage(editing.id, payload);
        toast.success("Landing Page atualizada!");
      } else {
        await captureService.createLandingPage(payload);
        toast.success("Landing Page criada!");
      }
      setOpen(false);
      await loadAll();
      onChanged && onChanged();
    } catch (err) {
      toast.error(err?.response?.data?.message || "Erro ao salvar Landing Page.");
    }
  };

  const handleTogglePublish = async (lp) => {
    try {
      await captureService.updateLandingPage(lp.id, { published: !lp.published });
      await loadAll();
      onChanged && onChanged();
    } catch (err) {
      toast.error("Erro ao alterar publicação.");
    }
  };

  return (
    <Box p={2}>
      <Paper variant="outlined" style={{ padding: 16, borderRadius: 12 }}>
        <Box display="flex" justifyContent="space-between" alignItems="center" mb={2} flexWrap="wrap" gridGap={12}>
          <Box>
            <Typography variant="h6" style={{ fontWeight: 700 }}>
              Landing Pages (Editor por Blocos)
            </Typography>
            <Typography variant="body2" color="textSecondary">
              Monte páginas rápidas com hero, texto, imagem, formulário de captura embutido, botão WhatsApp e Pixel Meta.
            </Typography>
          </Box>
          <Button variant="contained" color="primary" startIcon={<Plus size={16} />} onClick={openCreate}>
            Nova Landing Page
          </Button>
        </Box>

        <TableContainer>
          <Table size="small">
            <TableHead>
              <TableRow>
                <TableCell>Título / Slug</TableCell>
                <TableCell>Publicada</TableCell>
                <TableCell align="center">Visitas</TableCell>
                <TableCell align="center">Conversões</TableCell>
                <TableCell align="center">Taxa</TableCell>
                <TableCell align="right">Ações</TableCell>
              </TableRow>
            </TableHead>
            <TableBody>
              {pages.length === 0 ? (
                <TableRow>
                  <TableCell colSpan={6} align="center">
                    <Typography variant="body2" color="textSecondary" style={{ padding: 20 }}>
                      Nenhuma landing page criada ainda.
                    </Typography>
                  </TableCell>
                </TableRow>
              ) : (
                pages.map((lp) => {
                  const views = Number(lp.viewsCount || 0);
                  const conv = Number(lp.conversionsCount || 0);
                  const rate = views > 0 ? `${Math.round((conv / views) * 100)}%` : "0%";
                  return (
                    <TableRow key={lp.id}>
                      <TableCell>
                        <Typography variant="subtitle2" style={{ fontWeight: 600 }}>{lp.title}</Typography>
                        <Typography variant="caption" color="textSecondary">/lp/{lp.slug}</Typography>
                      </TableCell>
                      <TableCell>
                        <Switch
                          size="small"
                          color="primary"
                          checked={Boolean(lp.published)}
                          onChange={() => handleTogglePublish(lp)}
                        />
                      </TableCell>
                      <TableCell align="center">{views}</TableCell>
                      <TableCell align="center">{conv}</TableCell>
                      <TableCell align="center">
                        <Chip size="small" label={rate} color={conv > 0 ? "primary" : "default"} />
                      </TableCell>
                      <TableCell align="right">
                        <Tooltip title="Abrir Landing Page">
                          <span>
                            <IconButton
                              size="small"
                              disabled={!lp.published}
                              onClick={() => window.open(captureService.getLandingPagePublicUrl(lp.slug), "_blank")}
                            >
                              <ExternalLink size={15} />
                            </IconButton>
                          </span>
                        </Tooltip>
                        <Tooltip title="Editar blocos">
                          <IconButton size="small" onClick={() => openEdit(lp)}>
                            <Edit2 size={15} />
                          </IconButton>
                        </Tooltip>
                        <Tooltip title="Excluir">
                          <IconButton
                            size="small"
                            onClick={async () => {
                              if (window.confirm(`Excluir "${lp.title}"?`)) {
                                await captureService.deleteLandingPage(lp.id);
                                loadAll();
                                onChanged && onChanged();
                              }
                            }}
                          >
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
        <DialogTitle>{editing?.id ? `Editar LP: ${editing.title}` : "Nova Landing Page"}</DialogTitle>
        <DialogContent dividers>
          <Grid container spacing={2} style={{ marginBottom: 16 }}>
            <Grid item xs={12} sm={6}>
              <TextField
                label="Título da Página *"
                fullWidth
                size="small"
                variant="outlined"
                value={state.title}
                onChange={(e) => setState({ ...state, title: e.target.value })}
              />
            </Grid>
            <Grid item xs={12} sm={3}>
              <TextField
                label="Slug (/lp/slug)"
                fullWidth
                size="small"
                variant="outlined"
                value={state.slug}
                onChange={(e) => setState({ ...state, slug: e.target.value })}
              />
            </Grid>
            <Grid item xs={12} sm={3}>
              <FormControlLabel
                control={
                  <Switch
                    color="primary"
                    checked={Boolean(state.published)}
                    onChange={(e) => setState({ ...state, published: e.target.checked })}
                  />
                }
                label="Publicada"
              />
            </Grid>
            <Grid item xs={12} sm={4}>
              <TextField
                select
                label="Formulário embutido"
                fullWidth
                size="small"
                variant="outlined"
                value={state.captureFormId || ""}
                onChange={(e) => setState({ ...state, captureFormId: e.target.value })}
              >
                <MenuItem value="">Nenhum</MenuItem>
                {forms.map((f) => (
                  <MenuItem key={f.id} value={f.id}>{f.name}</MenuItem>
                ))}
              </TextField>
            </Grid>
            <Grid item xs={12} sm={4}>
              <TextField
                select
                label="Link UTM do botão WhatsApp"
                fullWidth
                size="small"
                variant="outlined"
                value={state.whatsappTrackingLinkId || ""}
                onChange={(e) => setState({ ...state, whatsappTrackingLinkId: e.target.value })}
              >
                <MenuItem value="">Nenhum</MenuItem>
                {links.map((l) => (
                  <MenuItem key={l.id} value={l.id}>{l.name}</MenuItem>
                ))}
              </TextField>
            </Grid>
            <Grid item xs={12} sm={2}>
              <TextField
                label="Cor Primária"
                type="color"
                fullWidth
                size="small"
                variant="outlined"
                value={state.primaryColor || "#1976d2"}
                onChange={(e) => setState({ ...state, primaryColor: e.target.value })}
              />
            </Grid>
            <Grid item xs={12} sm={2}>
              <TextField
                label="Pixel Meta"
                fullWidth
                size="small"
                variant="outlined"
                value={state.metaPixelId || ""}
                onChange={(e) => setState({ ...state, metaPixelId: e.target.value })}
              />
            </Grid>
          </Grid>

          <Box display="flex" justifyContent="space-between" alignItems="center" mb={1.5} flexWrap="wrap" gridGap={8}>
            <Typography variant="subtitle2" style={{ fontWeight: 700 }}>
              Blocos da Página ({state.blocks.length})
            </Typography>
            <Box display="flex" gridGap={6} flexWrap="wrap">
              {BLOCK_TYPES.map((bt) => (
                <Button key={bt.value} size="small" variant="outlined" onClick={() => addBlock(bt.value)}>
                  + {bt.value}
                </Button>
              ))}
            </Box>
          </Box>

          <Box display="flex" flexDirection="column" gridGap={12}>
            {state.blocks.map((block, idx) => (
              <Paper key={idx} variant="outlined" style={{ padding: 12, borderRadius: 10 }}>
                <Box display="flex" justifyContent="space-between" alignItems="center" mb={1}>
                  <Chip size="small" label={block.type.toUpperCase()} color="primary" />
                  <Box>
                    <IconButton size="small" onClick={() => moveBlock(idx, -1)} disabled={idx === 0}>
                      <ArrowUp size={15} />
                    </IconButton>
                    <IconButton
                      size="small"
                      onClick={() => moveBlock(idx, 1)}
                      disabled={idx === state.blocks.length - 1}
                    >
                      <ArrowDown size={15} />
                    </IconButton>
                    <IconButton size="small" onClick={() => removeBlock(idx)}>
                      <Trash2 size={15} />
                    </IconButton>
                  </Box>
                </Box>
                <Grid container spacing={1.5}>
                  {block.type !== "image" && (
                    <Grid item xs={12} sm={6}>
                      <TextField
                        label="Título"
                        fullWidth
                        size="small"
                        variant="outlined"
                        value={block.heading || ""}
                        onChange={(e) => updateBlock(idx, { heading: e.target.value })}
                      />
                    </Grid>
                  )}
                  {block.type === "hero" && (
                    <Grid item xs={12} sm={6}>
                      <TextField
                        label="Subtítulo"
                        fullWidth
                        size="small"
                        variant="outlined"
                        value={block.subheading || ""}
                        onChange={(e) => updateBlock(idx, { subheading: e.target.value })}
                      />
                    </Grid>
                  )}
                  {block.type === "text" && (
                    <Grid item xs={12}>
                      <TextField
                        label="Conteúdo de texto"
                        fullWidth
                        multiline
                        rows={3}
                        size="small"
                        variant="outlined"
                        value={block.body || ""}
                        onChange={(e) => updateBlock(idx, { body: e.target.value })}
                      />
                    </Grid>
                  )}
                  {block.type === "image" && (
                    <Grid item xs={12}>
                      <TextField
                        label="URL da Imagem"
                        fullWidth
                        size="small"
                        variant="outlined"
                        value={block.imageUrl || ""}
                        onChange={(e) => updateBlock(idx, { imageUrl: e.target.value })}
                      />
                    </Grid>
                  )}
                  {block.type === "whatsapp_button" && (
                    <Grid item xs={12} sm={6}>
                      <TextField
                        label="Texto do Botão WhatsApp"
                        fullWidth
                        size="small"
                        variant="outlined"
                        value={block.buttonText || ""}
                        onChange={(e) => updateBlock(idx, { buttonText: e.target.value })}
                      />
                    </Grid>
                  )}
                </Grid>
              </Paper>
            ))}
          </Box>
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setOpen(false)}>Cancelar</Button>
          <Button variant="contained" color="primary" onClick={handleSave}>Salvar Landing Page</Button>
        </DialogActions>
      </Dialog>
    </Box>
  );
}
