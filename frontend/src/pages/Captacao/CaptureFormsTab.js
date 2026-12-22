import React, { useEffect, useState } from "react";
import {
  Box,
  Button,
  Chip,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  IconButton,
  Paper,
  Switch,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableRow,
  Tooltip,
  Typography
} from "@material-ui/core";
import { Code, Copy, Edit2, ExternalLink, Plus, RefreshCw, Trash2, History } from "lucide-react";
import captureService from "../../services/captureService";
import CaptureFormBuilderDialog from "./CaptureFormBuilderDialog";
import { toast } from "react-toastify";

export default function CaptureFormsTab({ options, searchTerm = "", onChanged }) {
  const [forms, setForms] = useState([]);
  const [builderOpen, setBuilderOpen] = useState(false);
  const [editingForm, setEditingForm] = useState(null);
  const [embedForm, setEmbedForm] = useState(null);
  const [submissionsModal, setSubmissionsModal] = useState(null);
  const [submissions, setSubmissions] = useState([]);

  const loadForms = async () => {
    try {
      const data = await captureService.listForms();
      setForms(Array.isArray(data) ? data : []);
    } catch (err) {
      toast.error(err?.response?.data?.message || "Erro ao carregar formulários.");
    }
  };

  useEffect(() => {
    loadForms();
  }, []);

  const handleSave = async (payload) => {
    try {
      if (editingForm?.id) {
        await captureService.updateForm(editingForm.id, payload);
        toast.success("Formulário atualizado!");
      } else {
        await captureService.createForm(payload);
        toast.success("Formulário criado!");
      }
      setBuilderOpen(false);
      setEditingForm(null);
      await loadForms();
      onChanged && onChanged();
    } catch (err) {
      toast.error(err?.response?.data?.message || "Erro ao salvar formulário.");
    }
  };

  const handleToggleActive = async (form) => {
    try {
      await captureService.updateForm(form.id, { active: !form.active });
      await loadForms();
      onChanged && onChanged();
    } catch (err) {
      toast.error(err?.response?.data?.message || "Erro ao alterar status.");
    }
  };

  const handleDuplicate = async (form) => {
    try {
      await captureService.duplicateForm(form.id);
      toast.success("Formulário duplicado!");
      await loadForms();
    } catch (err) {
      toast.error(err?.response?.data?.message || "Erro ao duplicar formulário.");
    }
  };

  const handleDelete = async (form) => {
    if (!window.confirm(`Excluir o formulário "${form.name}"?`)) return;
    try {
      await captureService.deleteForm(form.id);
      toast.success("Formulário excluído.");
      await loadForms();
      onChanged && onChanged();
    } catch (err) {
      toast.error(err?.response?.data?.message || "Erro ao excluir formulário.");
    }
  };

  const openSubmissions = async (form) => {
    setSubmissionsModal(form);
    try {
      const data = await captureService.listSubmissions({ formId: form.id, limit: 100 });
      setSubmissions(Array.isArray(data) ? data : []);
    } catch (err) {
      toast.error("Erro ao carregar envios.");
    }
  };

  const handleReprocess = async (subId) => {
    try {
      await captureService.reprocessSubmission(subId);
      toast.success("Submissão reprocessada!");
      if (submissionsModal) openSubmissions(submissionsModal);
    } catch (err) {
      toast.error(err?.response?.data?.message || "Erro ao reprocessar.");
    }
  };

  const filtered = forms.filter((f) => {
    if (!searchTerm) return true;
    const q = searchTerm.toLowerCase();
    return String(f.name || "").toLowerCase().includes(q) || String(f.slug || "").toLowerCase().includes(q);
  });

  const copyText = (text) => {
    navigator.clipboard.writeText(text);
    toast.success("Copiado para a área de transferência.");
  };

  return (
    <Box p={2}>
      <Paper variant="outlined" style={{ padding: 16, borderRadius: 12 }}>
        <Box display="flex" justifyContent="space-between" alignItems="center" mb={2} flexWrap="wrap" gridGap={12}>
          <Box>
            <Typography variant="h6" style={{ fontWeight: 700 }}>
              Formulários de Captura Próprios
            </Typography>
            <Typography variant="body2" color="textSecondary">
              Construtor com pontuação/qualificação, rodízio, WhatsApp automático, webhooks e embed sem depender do Make.
            </Typography>
          </Box>
          <Button
            variant="contained"
            color="primary"
            startIcon={<Plus size={16} />}
            onClick={() => {
              setEditingForm(null);
              setBuilderOpen(true);
            }}
          >
            Novo Formulário
          </Button>
        </Box>

        <TableContainer>
          <Table size="small">
            <TableHead>
              <TableRow>
                <TableCell>Formulário</TableCell>
                <TableCell>Status</TableCell>
                <TableCell align="center">Respostas</TableCell>
                <TableCell align="center">Conversão CRM</TableCell>
                <TableCell>Distribuição</TableCell>
                <TableCell align="right">Ações</TableCell>
              </TableRow>
            </TableHead>
            <TableBody>
              {filtered.length === 0 ? (
                <TableRow>
                  <TableCell colSpan={6} align="center">
                    <Typography variant="body2" color="textSecondary" style={{ padding: 20 }}>
                      Nenhum formulário criado ainda. Clique em "Novo Formulário" para começar.
                    </Typography>
                  </TableCell>
                </TableRow>
              ) : (
                filtered.map((form) => {
                  const total = form.stats?.total || 0;
                  const leads = form.stats?.leads || 0;
                  const views = Number(form.viewsCount || 0);
                  const convRate = views > 0 ? `${Math.round((total / views) * 100)}%` : `${leads} leads`;
                  return (
                    <TableRow key={form.id}>
                      <TableCell>
                        <Typography variant="subtitle2" style={{ fontWeight: 600 }}>
                          {form.name}
                        </Typography>
                        <Typography variant="caption" color="textSecondary">
                          /f/{form.slug} • {(form.fields || []).length} campos
                        </Typography>
                      </TableCell>
                      <TableCell>
                        <Switch
                          size="small"
                          color="primary"
                          checked={Boolean(form.active)}
                          onChange={() => handleToggleActive(form)}
                        />
                      </TableCell>
                      <TableCell align="center">{total}</TableCell>
                      <TableCell align="center">
                        <Chip size="small" label={convRate} color={leads > 0 ? "primary" : "default"} />
                      </TableCell>
                      <TableCell>{form.distributionMode}</TableCell>
                      <TableCell align="right">
                        <Tooltip title="Abrir link público">
                          <IconButton
                            size="small"
                            onClick={() => window.open(captureService.getFormPublicUrl(form.slug), "_blank")}
                          >
                            <ExternalLink size={16} />
                          </IconButton>
                        </Tooltip>
                        <Tooltip title="Código Embed (iframe / script)">
                          <IconButton size="small" onClick={() => setEmbedForm(form)}>
                            <Code size={16} />
                          </IconButton>
                        </Tooltip>
                        <Tooltip title="Respostas & Logs">
                          <IconButton size="small" onClick={() => openSubmissions(form)}>
                            <History size={16} />
                          </IconButton>
                        </Tooltip>
                        <Tooltip title="Editar">
                          <IconButton
                            size="small"
                            onClick={() => {
                              setEditingForm(form);
                              setBuilderOpen(true);
                            }}
                          >
                            <Edit2 size={16} />
                          </IconButton>
                        </Tooltip>
                        <Tooltip title="Duplicar">
                          <IconButton size="small" onClick={() => handleDuplicate(form)}>
                            <Copy size={16} />
                          </IconButton>
                        </Tooltip>
                        <Tooltip title="Excluir">
                          <IconButton size="small" onClick={() => handleDelete(form)}>
                            <Trash2 size={16} />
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

      <CaptureFormBuilderDialog
        open={builderOpen}
        form={editingForm}
        options={options}
        onClose={() => setBuilderOpen(false)}
        onSave={handleSave}
      />

      <Dialog open={Boolean(embedForm)} onClose={() => setEmbedForm(null)} maxWidth="sm" fullWidth>
        <DialogTitle>Compartilhar & Incorporar Formulário</DialogTitle>
        {embedForm && (
          <DialogContent dividers>
            <Box display="flex" flexDirection="column" gridGap={14}>
              <Box>
                <Typography variant="caption" color="textSecondary">Link direto</Typography>
                <Paper variant="outlined" style={{ padding: 10, display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                  <code style={{ fontSize: 12, wordBreak: "break-all" }}>
                    {captureService.getFormPublicUrl(embedForm.slug)}
                  </code>
                  <Button size="small" onClick={() => copyText(captureService.getFormPublicUrl(embedForm.slug))}>
                    Copiar
                  </Button>
                </Paper>
              </Box>
              <Box>
                <Typography variant="caption" color="textSecondary">Iframe HTML</Typography>
                <Paper variant="outlined" style={{ padding: 10 }}>
                  <code style={{ fontSize: 11, wordBreak: "break-all", display: "block", marginBottom: 6 }}>
                    {`<iframe src="${captureService.getFormPublicUrl(embedForm.slug)}?embed=1" style="width:100%;min-height:560px;border:0;" loading="lazy"></iframe>`}
                  </code>
                  <Button
                    size="small"
                    onClick={() =>
                      copyText(
                        `<iframe src="${captureService.getFormPublicUrl(embedForm.slug)}?embed=1" style="width:100%;min-height:560px;border:0;" loading="lazy"></iframe>`
                      )
                    }
                  >
                    Copiar Iframe
                  </Button>
                </Paper>
              </Box>
              <Box>
                <Typography variant="caption" color="textSecondary">Script Embed JS</Typography>
                <Paper variant="outlined" style={{ padding: 10 }}>
                  <code style={{ fontSize: 11, wordBreak: "break-all", display: "block", marginBottom: 6 }}>
                    {`<div id="vertice-form-${embedForm.slug}"></div>\n<script src="${captureService.getFormEmbedScriptUrl(embedForm.slug)}" async></script>`}
                  </code>
                  <Button
                    size="small"
                    onClick={() =>
                      copyText(
                        `<div id="vertice-form-${embedForm.slug}"></div>\n<script src="${captureService.getFormEmbedScriptUrl(embedForm.slug)}" async></script>`
                      )
                    }
                  >
                    Copiar Script
                  </Button>
                </Paper>
              </Box>
            </Box>
          </DialogContent>
        )}
        <DialogActions>
          <Button onClick={() => setEmbedForm(null)}>Fechar</Button>
        </DialogActions>
      </Dialog>

      <Dialog open={Boolean(submissionsModal)} onClose={() => setSubmissionsModal(null)} maxWidth="md" fullWidth>
        <DialogTitle>Submissões — {submissionsModal?.name}</DialogTitle>
        <DialogContent dividers>
          <TableContainer>
            <Table size="small">
              <TableHead>
                <TableRow>
                  <TableCell>Data</TableCell>
                  <TableCell>Status</TableCell>
                  <TableCell>Score / Qualif.</TableCell>
                  <TableCell>Webhook</TableCell>
                  <TableCell>Dados</TableCell>
                  <TableCell align="right">Ação</TableCell>
                </TableRow>
              </TableHead>
              <TableBody>
                {submissions.length === 0 ? (
                  <TableRow>
                    <TableCell colSpan={6} align="center">Nenhum envio recebido ainda.</TableCell>
                  </TableRow>
                ) : (
                  submissions.map((sub) => (
                    <TableRow key={sub.id}>
                      <TableCell>{new Date(sub.createdAt).toLocaleString("pt-BR")}</TableCell>
                      <TableCell>
                        <Chip size="small" label={sub.status} color={sub.status === "error" ? "secondary" : "primary"} />
                      </TableCell>
                      <TableCell>{sub.computedScore ?? 0} ({sub.qualified ? "Sim" : "Não"})</TableCell>
                      <TableCell>{sub.webhookStatus || "—"}</TableCell>
                      <TableCell>
                        <code style={{ fontSize: 11 }}>{JSON.stringify(sub.payload)}</code>
                      </TableCell>
                      <TableCell align="right">
                        <IconButton size="small" title="Reprocessar" onClick={() => handleReprocess(sub.id)}>
                          <RefreshCw size={15} />
                        </IconButton>
                      </TableCell>
                    </TableRow>
                  ))
                )}
              </TableBody>
            </Table>
          </TableContainer>
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setSubmissionsModal(null)}>Fechar</Button>
        </DialogActions>
      </Dialog>
    </Box>
  );
}
