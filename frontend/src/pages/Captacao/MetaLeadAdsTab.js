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
  Switch,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableRow,
  TextField,
  Typography
} from "@material-ui/core";
import { Download, Plus, RefreshCw, Settings, Trash2 } from "lucide-react";
import captureService from "../../services/captureService";
import { toast } from "react-toastify";

const CRM_MAPPING_OPTIONS = [
  { value: "contact.name", label: "Nome do Contato" },
  { value: "contact.email", label: "E-mail" },
  { value: "contact.number", label: "Telefone / WhatsApp" },
  { value: "lead.companyName", label: "Empresa (Oportunidade)" },
  { value: "custom", label: "Campo Personalizado" }
];

export default function MetaLeadAdsTab({ options, onChanged }) {
  const [pages, setPages] = useState([]);
  const [metaForms, setMetaForms] = useState([]);
  const [submissions, setSubmissions] = useState([]);
  const [connectOpen, setConnectOpen] = useState(false);
  const [connForm, setConnForm] = useState({
    pageId: "",
    pageName: "",
    instagramAccountId: "",
    accessToken: "",
    adAccountId: "",
    pixelId: ""
  });
  const [editingMetaForm, setEditingMetaForm] = useState(null);
  const [importModalForm, setImportModalForm] = useState(null);
  const [importDates, setImportDates] = useState({ since: "", until: "" });

  const loadAll = async () => {
    try {
      const [p, f, s] = await Promise.all([
        captureService.listMetaPages(),
        captureService.listMetaForms(),
        captureService.listSubmissions({ sourceType: "lead_ads", limit: 100 })
      ]);
      setPages(Array.isArray(p) ? p : []);
      setMetaForms(Array.isArray(f) ? f : []);
      setSubmissions(Array.isArray(s) ? s : []);
    } catch (err) {
      toast.error(err?.response?.data?.message || "Erro ao carregar Meta Lead Ads.");
    }
  };

  useEffect(() => {
    loadAll();
  }, []);

  const handleConnect = async () => {
    try {
      await captureService.connectMetaPage(connForm);
      toast.success("Página Meta conectada!");
      setConnectOpen(false);
      setConnForm({ pageId: "", pageName: "", instagramAccountId: "", accessToken: "", adAccountId: "", pixelId: "" });
      await loadAll();
      onChanged && onChanged();
    } catch (err) {
      toast.error(err?.response?.data?.message || "Erro ao conectar página Meta.");
    }
  };

  const handleImportExisting = async () => {
    try {
      const res = await captureService.importExistingMetaPages();
      toast.success(`${res.importedCount || 0} conexão(ões) Facebook/Instagram importadas.`);
      await loadAll();
    } catch (err) {
      toast.error(err?.response?.data?.message || "Erro ao importar conexões.");
    }
  };

  const handleSyncForms = async (pageId) => {
    try {
      const res = await captureService.syncMetaForms(pageId);
      toast.success(`${res.length || 0} formulários sincronizados.`);
      await loadAll();
      onChanged && onChanged();
    } catch (err) {
      toast.error(err?.response?.data?.message || "Erro ao sincronizar formulários Meta.");
    }
  };

  const handleToggleAutoSync = async (mf) => {
    try {
      await captureService.updateMetaForm(mf.id, { autoSync: !mf.autoSync });
      await loadAll();
    } catch (err) {
      toast.error("Erro ao atualizar sincronização automática.");
    }
  };

  const handleSaveMappingAndDest = async () => {
    if (!editingMetaForm) return;
    try {
      await captureService.updateMetaForm(editingMetaForm.id, {
        ...editingMetaForm,
        tagNames: String(editingMetaForm.tagsCsv || "")
          .split(",")
          .map((s) => s.trim())
          .filter(Boolean)
      });
      toast.success("Mapeamento e destino atualizados!");
      setEditingMetaForm(null);
      await loadAll();
    } catch (err) {
      toast.error(err?.response?.data?.message || "Erro ao salvar configuração.");
    }
  };

  const handleImportRetroactive = async () => {
    if (!importModalForm) return;
    try {
      const res = await captureService.importRetroactiveLeads(importModalForm.id, importDates);
      toast.success(
        `Importação concluída: ${res.imported} novos, ${res.duplicated} duplicados ignorados, ${res.errors} erros.`
      );
      setImportModalForm(null);
      await loadAll();
      onChanged && onChanged();
    } catch (err) {
      toast.error(err?.response?.data?.message || "Erro ao importar leads retroativos.");
    }
  };

  const handleReprocessLead = async (subId) => {
    try {
      await captureService.reprocessSubmission(subId);
      toast.success("Lead reprocessado!");
      await loadAll();
    } catch (err) {
      toast.error(err?.response?.data?.message || "Erro ao reprocessar lead.");
    }
  };

  return (
    <Box p={2} display="flex" flexDirection="column" gridGap={20}>
      <Paper variant="outlined" style={{ padding: 16, borderRadius: 12 }}>
        <Box display="flex" justifyContent="space-between" alignItems="center" flexWrap="wrap" gridGap={12} mb={2}>
          <Box>
            <Typography variant="h6" style={{ fontWeight: 700 }}>
              Páginas Conectadas (Facebook / Instagram)
            </Typography>
            <Typography variant="body2" color="textSecondary">
              Permissões necessárias: leads_retrieval, pages_manage_metadata, pages_read_engagement, pages_show_list
            </Typography>
          </Box>
          <Box display="flex" gridGap={8}>
            <Button variant="outlined" onClick={handleImportExisting}>
              Importar das Conexões Vértice
            </Button>
            <Button
              variant="contained"
              color="primary"
              startIcon={<Plus size={16} />}
              onClick={() => setConnectOpen(true)}
            >
              Conectar Página Meta
            </Button>
          </Box>
        </Box>

        <TableContainer>
          <Table size="small">
            <TableHead>
              <TableRow>
                <TableCell>Página</TableCell>
                <TableCell>Page ID</TableCell>
                <TableCell>Conta de Anúncios / Pixel</TableCell>
                <TableCell>Status</TableCell>
                <TableCell align="right">Ações</TableCell>
              </TableRow>
            </TableHead>
            <TableBody>
              {pages.length === 0 ? (
                <TableRow>
                  <TableCell colSpan={5} align="center">
                    Nenhuma página conectada ainda.
                  </TableCell>
                </TableRow>
              ) : (
                pages.map((p) => (
                  <TableRow key={p.id}>
                    <TableCell>{p.pageName || p.pageId}</TableCell>
                    <TableCell>{p.pageId}</TableCell>
                    <TableCell>
                      {p.adAccountId || "—"} / {p.pixelId || "—"}
                    </TableCell>
                    <TableCell>
                      <Chip size="small" label={p.status} color={p.status === "connected" ? "primary" : "default"} />
                    </TableCell>
                    <TableCell align="right">
                      <Button
                        size="small"
                        variant="outlined"
                        startIcon={<RefreshCw size={14} />}
                        onClick={() => handleSyncForms(p.id)}
                        style={{ marginRight: 8 }}
                      >
                        Sincronizar Formulários
                      </Button>
                      <IconButton
                        size="small"
                        onClick={async () => {
                          if (window.confirm("Remover conexão?")) {
                            await captureService.deleteMetaPage(p.id);
                            loadAll();
                          }
                        }}
                      >
                        <Trash2 size={15} />
                      </IconButton>
                    </TableCell>
                  </TableRow>
                ))
              )}
            </TableBody>
          </Table>
        </TableContainer>
      </Paper>

      <Paper variant="outlined" style={{ padding: 16, borderRadius: 12 }}>
        <Typography variant="h6" style={{ fontWeight: 700, marginBottom: 12 }}>
          Formulários Instantâneos (Meta Lead Ads)
        </Typography>
        <TableContainer>
          <Table size="small">
            <TableHead>
              <TableRow>
                <TableCell>Formulário</TableCell>
                <TableCell>Página</TableCell>
                <TableCell>Sync Auto</TableCell>
                <TableCell>Destino CRM</TableCell>
                <TableCell align="right">Ações</TableCell>
              </TableRow>
            </TableHead>
            <TableBody>
              {metaForms.length === 0 ? (
                <TableRow>
                  <TableCell colSpan={5} align="center">
                    Clique em "Sincronizar Formulários" em uma página conectada para listar seus Lead Ads.
                  </TableCell>
                </TableRow>
              ) : (
                metaForms.map((mf) => (
                  <TableRow key={mf.id}>
                    <TableCell>
                      <Typography variant="subtitle2" style={{ fontWeight: 600 }}>{mf.name}</Typography>
                      <Typography variant="caption" color="textSecondary">ID: {mf.metaFormId}</Typography>
                    </TableCell>
                    <TableCell>{mf.pageConnection?.pageName || "—"}</TableCell>
                    <TableCell>
                      <Switch
                        size="small"
                        color="primary"
                        checked={Boolean(mf.autoSync)}
                        onChange={() => handleToggleAutoSync(mf)}
                      />
                    </TableCell>
                    <TableCell>{mf.origin || `Meta Ads - ${mf.pageConnection?.pageName || ""}`}</TableCell>
                    <TableCell align="right">
                      <Button
                        size="small"
                        startIcon={<Settings size={14} />}
                        onClick={() =>
                          setEditingMetaForm({
                            ...mf,
                            tagsCsv: Array.isArray(mf.tagNames) ? mf.tagNames.join(", ") : ""
                          })
                        }
                        style={{ marginRight: 6 }}
                      >
                        Mapear & Destino
                      </Button>
                      <Button
                        size="small"
                        variant="outlined"
                        startIcon={<Download size={14} />}
                        onClick={() => {
                          setImportDates({ since: "", until: "" });
                          setImportModalForm(mf);
                        }}
                      >
                        Importar Retroativo
                      </Button>
                    </TableCell>
                  </TableRow>
                ))
              )}
            </TableBody>
          </Table>
        </TableContainer>
      </Paper>

      <Paper variant="outlined" style={{ padding: 16, borderRadius: 12 }}>
        <Typography variant="h6" style={{ fontWeight: 700, marginBottom: 12 }}>
          Histórico de Leads Meta Recebidos
        </Typography>
        <TableContainer>
          <Table size="small">
            <TableHead>
              <TableRow>
                <TableCell>Data</TableCell>
                <TableCell>Leadgen ID</TableCell>
                <TableCell>Status</TableCell>
                <TableCell>Erro / Detalhes</TableCell>
                <TableCell align="right">Reprocessar</TableCell>
              </TableRow>
            </TableHead>
            <TableBody>
              {submissions.length === 0 ? (
                <TableRow>
                  <TableCell colSpan={5} align="center">Nenhum lead recebido via Meta Lead Ads ainda.</TableCell>
                </TableRow>
              ) : (
                submissions.map((s) => (
                  <TableRow key={s.id}>
                    <TableCell>{new Date(s.createdAt).toLocaleString("pt-BR")}</TableCell>
                    <TableCell>{s.metaLeadgenId || "—"}</TableCell>
                    <TableCell>
                      <Chip size="small" label={s.status} color={s.status === "error" ? "secondary" : "primary"} />
                    </TableCell>
                    <TableCell>{s.errorMessage || (s.leadSaleId ? `Oportunidade #${s.leadSaleId}` : "OK")}</TableCell>
                    <TableCell align="right">
                      <IconButton size="small" onClick={() => handleReprocessLead(s.id)}>
                        <RefreshCw size={15} />
                      </IconButton>
                    </TableCell>
                  </TableRow>
                ))
              )}
            </TableBody>
          </Table>
        </TableContainer>
      </Paper>

      {/* Dialog Conectar Página */}
      <Dialog open={connectOpen} onClose={() => setConnectOpen(false)} maxWidth="sm" fullWidth>
        <DialogTitle>Conectar Página Facebook / Instagram</DialogTitle>
        <DialogContent dividers>
          <Grid container spacing={2}>
            <Grid item xs={12} sm={6}>
              <TextField
                label="Page ID *"
                fullWidth
                size="small"
                variant="outlined"
                value={connForm.pageId}
                onChange={(e) => setConnForm({ ...connForm, pageId: e.target.value })}
              />
            </Grid>
            <Grid item xs={12} sm={6}>
              <TextField
                label="Nome da Página"
                fullWidth
                size="small"
                variant="outlined"
                value={connForm.pageName}
                onChange={(e) => setConnForm({ ...connForm, pageName: e.target.value })}
              />
            </Grid>
            <Grid item xs={12}>
              <TextField
                label="Page Access Token *"
                fullWidth
                size="small"
                variant="outlined"
                value={connForm.accessToken}
                onChange={(e) => setConnForm({ ...connForm, accessToken: e.target.value })}
              />
            </Grid>
            <Grid item xs={12} sm={6}>
              <TextField
                label="Ad Account ID (act_...)"
                fullWidth
                size="small"
                variant="outlined"
                value={connForm.adAccountId}
                onChange={(e) => setConnForm({ ...connForm, adAccountId: e.target.value })}
              />
            </Grid>
            <Grid item xs={12} sm={6}>
              <TextField
                label="Pixel ID (opcional)"
                fullWidth
                size="small"
                variant="outlined"
                value={connForm.pixelId}
                onChange={(e) => setConnForm({ ...connForm, pixelId: e.target.value })}
              />
            </Grid>
          </Grid>
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setConnectOpen(false)}>Cancelar</Button>
          <Button variant="contained" color="primary" onClick={handleConnect}>
            Conectar Página
          </Button>
        </DialogActions>
      </Dialog>

      {/* Dialog Mapeamento + Destino */}
      <Dialog open={Boolean(editingMetaForm)} onClose={() => setEditingMetaForm(null)} maxWidth="md" fullWidth>
        <DialogTitle>Mapear Campos & Destino — {editingMetaForm?.name}</DialogTitle>
        {editingMetaForm && (
          <DialogContent dividers>
            <Grid container spacing={2} style={{ marginBottom: 16 }}>
              <Grid item xs={12} sm={6}>
                <TextField
                  select
                  label="Pipeline de destino"
                  fullWidth
                  size="small"
                  variant="outlined"
                  value={editingMetaForm.pipelineId || ""}
                  onChange={(e) => setEditingMetaForm({ ...editingMetaForm, pipelineId: e.target.value })}
                >
                  <MenuItem value="">Padrão</MenuItem>
                  {(options?.pipelines || []).map((p) => (
                    <MenuItem key={p.id} value={p.id}>{p.name}</MenuItem>
                  ))}
                </TextField>
              </Grid>
              <Grid item xs={12} sm={6}>
                <TextField
                  label="Etapa inicial (status)"
                  fullWidth
                  size="small"
                  variant="outlined"
                  value={editingMetaForm.stageKey || "new"}
                  onChange={(e) => setEditingMetaForm({ ...editingMetaForm, stageKey: e.target.value })}
                />
              </Grid>
              <Grid item xs={12} sm={6}>
                <TextField
                  label="Etiquetas (separadas por vírgula)"
                  fullWidth
                  size="small"
                  variant="outlined"
                  value={editingMetaForm.tagsCsv || ""}
                  onChange={(e) => setEditingMetaForm({ ...editingMetaForm, tagsCsv: e.target.value })}
                />
              </Grid>
              <Grid item xs={12} sm={6}>
                <TextField
                  select
                  label="Responsável fixo / distribuição"
                  fullWidth
                  size="small"
                  variant="outlined"
                  value={editingMetaForm.responsibleUserId || ""}
                  onChange={(e) =>
                    setEditingMetaForm({
                      ...editingMetaForm,
                      responsibleUserId: e.target.value,
                      distributionMode: e.target.value ? "fixed" : "queue"
                    })
                  }
                >
                  <MenuItem value="">Sem usuário fixo</MenuItem>
                  {(options?.users || []).map((u) => (
                    <MenuItem key={u.id} value={u.id}>{u.name}</MenuItem>
                  ))}
                </TextField>
              </Grid>
              <Grid item xs={12}>
                <TextField
                  label="Mensagem de boas-vindas automática (WhatsApp)"
                  fullWidth
                  size="small"
                  variant="outlined"
                  value={editingMetaForm.welcomeMessage || ""}
                  onChange={(e) => setEditingMetaForm({ ...editingMetaForm, welcomeMessage: e.target.value })}
                />
              </Grid>
            </Grid>

            <Typography variant="subtitle2" style={{ fontWeight: 700, marginBottom: 8 }}>
              Mapeamento de Campos Meta → CRM (Prévia)
            </Typography>
            <Table size="small">
              <TableHead>
                <TableRow>
                  <TableCell>Pergunta / Campo Meta</TableCell>
                  <TableCell>Campo Destino CRM</TableCell>
                </TableRow>
              </TableHead>
              <TableBody>
                {(editingMetaForm.mappings || []).map((m, idx) => (
                  <TableRow key={m.metaFieldName || idx}>
                    <TableCell>
                      <strong>{m.metaFieldLabel || m.metaFieldName}</strong> ({m.metaFieldName})
                    </TableCell>
                    <TableCell>
                      <TextField
                        select
                        size="small"
                        fullWidth
                        variant="outlined"
                        value={m.crmTarget || "custom"}
                        onChange={(e) => {
                          const next = [...editingMetaForm.mappings];
                          next[idx] = { ...next[idx], crmTarget: e.target.value };
                          setEditingMetaForm({ ...editingMetaForm, mappings: next });
                        }}
                      >
                        {CRM_MAPPING_OPTIONS.map((opt) => (
                          <MenuItem key={opt.value} value={opt.value}>{opt.label}</MenuItem>
                        ))}
                      </TextField>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </DialogContent>
        )}
        <DialogActions>
          <Button onClick={() => setEditingMetaForm(null)}>Cancelar</Button>
          <Button variant="contained" color="primary" onClick={handleSaveMappingAndDest}>
            Salvar Mapeamento
          </Button>
        </DialogActions>
      </Dialog>

      {/* Dialog Importação Retroativa */}
      <Dialog open={Boolean(importModalForm)} onClose={() => setImportModalForm(null)} maxWidth="xs" fullWidth>
        <DialogTitle>Importar Leads Retroativos</DialogTitle>
        <DialogContent dividers>
          <Box display="flex" flexDirection="column" gridGap={12}>
            <Typography variant="body2" color="textSecondary">
              Leads já capturados pelo MetaLeadgenId ou telefone/e-mail existentes serão deduplicados automaticamente.
            </Typography>
            <TextField
              type="date"
              label="Data inicial (opcional)"
              size="small"
              fullWidth
              variant="outlined"
              InputLabelProps={{ shrink: true }}
              value={importDates.since}
              onChange={(e) => setImportDates({ ...importDates, since: e.target.value })}
            />
            <TextField
              type="date"
              label="Data final (opcional)"
              size="small"
              fullWidth
              variant="outlined"
              InputLabelProps={{ shrink: true }}
              value={importDates.until}
              onChange={(e) => setImportDates({ ...importDates, until: e.target.value })}
            />
          </Box>
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setImportModalForm(null)}>Cancelar</Button>
          <Button variant="contained" color="primary" onClick={handleImportRetroactive}>
            Importar Agora
          </Button>
        </DialogActions>
      </Dialog>
    </Box>
  );
}
