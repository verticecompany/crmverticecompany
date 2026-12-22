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
import { ExternalLink, FileText, Plus, Send, Trash2 } from "lucide-react";
import crmProService from "../../services/crmProService";
import { toast } from "react-toastify";

export default function DocumentsProposalsTab({ options }) {
  const [templates, setTemplates] = useState([]);
  const [documents, setDocuments] = useState([]);
  const [tplOpen, setTplOpen] = useState(false);
  const [tplForm, setTplForm] = useState({
    name: "",
    docType: "proposal",
    bodyContent: "<h2>Proposta Comercial — {{cliente}}</h2>\n<p>Preparado em {{data}} por {{responsavel}}:</p>\n{{itens}}\n<p><strong>Valor total: {{valor}}</strong></p>",
    footerText: "Validade da proposta: 7 dias."
  });
  const [docOpen, setDocOpen] = useState(false);
  const [docForm, setDocForm] = useState({
    title: "",
    docType: "proposal",
    templateId: "",
    leadSaleId: "",
    items: []
  });

  const loadAll = async () => {
    try {
      const [tList, dList] = await Promise.all([
        crmProService.listDocumentTemplates(),
        crmProService.listDocuments()
      ]);
      setTemplates(Array.isArray(tList) ? tList : []);
      setDocuments(Array.isArray(dList) ? dList : []);
    } catch (err) {
      toast.error(err?.response?.data?.message || "Erro ao carregar documentos.");
    }
  };

  useEffect(() => {
    loadAll();
  }, []);

  const handleSaveTemplate = async () => {
    try {
      await crmProService.saveDocumentTemplate(tplForm);
      toast.success("Template salvo!");
      setTplOpen(false);
      loadAll();
    } catch (err) {
      toast.error(err?.response?.data?.message || "Erro ao salvar template.");
    }
  };

  const handleCreateDoc = async () => {
    try {
      await crmProService.createDocument({
        ...docForm,
        templateId: docForm.templateId || null,
        leadSaleId: docForm.leadSaleId || null
      });
      toast.success("Documento gerado com sucesso!");
      setDocOpen(false);
      loadAll();
    } catch (err) {
      toast.error(err?.response?.data?.message || "Erro ao gerar documento.");
    }
  };

  const handleSendForSign = async (doc) => {
    try {
      const res = await crmProService.sendDocument(doc.id, { channels: ["whatsapp", "email"] });
      toast.success(`Documento enviado! Link de assinatura: /documento/${doc.signToken}`);
      if (res?.signUrl) {
        navigator.clipboard?.writeText(res.signUrl).catch(() => {});
      }
      loadAll();
    } catch (err) {
      toast.error(err?.response?.data?.message || "Erro ao enviar documento.");
    }
  };

  const statusColor = (st) =>
    st === "signed" ? "primary" : st === "sent" ? "default" : "default";

  return (
    <Box p={2} display="flex" flexDirection="column" gridGap={18}>
      <Paper variant="outlined" style={{ padding: 16, borderRadius: 12 }}>
        <Box display="flex" justifyContent="space-between" alignItems="center" mb={2} flexWrap="wrap" gridGap={10}>
          <Box>
            <Typography variant="h6" style={{ fontWeight: 700 }}>
              Propostas & Contratos com Assinatura Eletrônica
            </Typography>
            <Typography variant="body2" color="textSecondary">
              Gere propostas/contratos em HTML/PDF com produtos vinculados e envie link público para assinatura digital.
            </Typography>
          </Box>
          <Box display="flex" gridGap={8}>
            <Button variant="outlined" startIcon={<FileText size={15} />} onClick={() => setTplOpen(true)}>
              Novo Template
            </Button>
            <Button
              variant="contained"
              color="primary"
              startIcon={<Plus size={15} />}
              onClick={() => {
                setDocForm({
                  title: "",
                  docType: "proposal",
                  templateId: templates?.[0]?.id || "",
                  leadSaleId: options?.leads?.[0]?.id || "",
                  items: []
                });
                setDocOpen(true);
              }}
            >
              Gerar Proposta / Contrato
            </Button>
          </Box>
        </Box>

        <TableContainer>
          <Table size="small">
            <TableHead>
              <TableRow>
                <TableCell>Título</TableCell>
                <TableCell>Tipo</TableCell>
                <TableCell>Oportunidade / Contato</TableCell>
                <TableCell align="right">Valor Total</TableCell>
                <TableCell>Status</TableCell>
                <TableCell>Assinante</TableCell>
                <TableCell align="right">Ações</TableCell>
              </TableRow>
            </TableHead>
            <TableBody>
              {documents.length === 0 ? (
                <TableRow><TableCell colSpan={7} align="center">Nenhum documento gerado ainda.</TableCell></TableRow>
              ) : (
                documents.map((d) => (
                  <TableRow key={d.id}>
                    <TableCell style={{ fontWeight: 600 }}>{d.title}</TableCell>
                    <TableCell>{d.docType === "contract" ? "Contrato" : "Proposta"}</TableCell>
                    <TableCell>{d.leadSale?.name || d.contact?.name || "—"}</TableCell>
                    <TableCell align="right">R$ {Number(d.totalValue || 0).toFixed(2)}</TableCell>
                    <TableCell>
                      <Chip
                        size="small"
                        color={statusColor(d.status)}
                        label={d.status === "signed" ? "Assinado" : d.status === "sent" ? "Enviado" : "Rascunho"}
                      />
                    </TableCell>
                    <TableCell>{d.signerName || "Aguardando"}</TableCell>
                    <TableCell align="right">
                      <Button size="small" startIcon={<ExternalLink size={14} />} onClick={() => window.open(`/documento/${d.signToken}`, "_blank")}>
                        PDF / Assinar
                      </Button>
                      {d.status !== "signed" && (
                        <Button size="small" color="primary" startIcon={<Send size={14} />} onClick={() => handleSendForSign(d)}>
                          Enviar
                        </Button>
                      )}
                      <IconButton size="small" onClick={async () => { await crmProService.deleteDocument(d.id); loadAll(); }}>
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
        <Typography variant="subtitle1" style={{ fontWeight: 700, marginBottom: 8 }}>
          Templates Disponíveis ({templates.length})
        </Typography>
        <Box display="flex" flexWrap="wrap" gridGap={8}>
          {templates.map((t) => (
            <Chip
              key={t.id}
              label={`${t.name} (${t.docType})`}
              onDelete={async () => {
                await crmProService.deleteDocumentTemplate(t.id);
                loadAll();
              }}
            />
          ))}
        </Box>
      </Paper>

      <Dialog open={tplOpen} onClose={() => setTplOpen(false)} maxWidth="md" fullWidth>
        <DialogTitle>Novo Template de Documento</DialogTitle>
        <DialogContent dividers>
          <Grid container spacing={2}>
            <Grid item xs={12} sm={8}>
              <TextField label="Nome do Template *" fullWidth size="small" variant="outlined" value={tplForm.name} onChange={(e) => setTplForm({ ...tplForm, name: e.target.value })} />
            </Grid>
            <Grid item xs={12} sm={4}>
              <TextField select label="Tipo" fullWidth size="small" variant="outlined" value={tplForm.docType} onChange={(e) => setTplForm({ ...tplForm, docType: e.target.value })}>
                <MenuItem value="proposal">Proposta</MenuItem>
                <MenuItem value="contract">Contrato</MenuItem>
              </TextField>
            </Grid>
            <Grid item xs={12}>
              <TextField
                label="Conteúdo HTML (variáveis: {{cliente}}, {{empresa}}, {{itens}}, {{valor}}, {{data}}, {{responsavel}})"
                fullWidth
                multiline
                rows={7}
                variant="outlined"
                value={tplForm.bodyContent}
                onChange={(e) => setTplForm({ ...tplForm, bodyContent: e.target.value })}
              />
            </Grid>
            <Grid item xs={12}>
              <TextField label="Rodapé" fullWidth size="small" variant="outlined" value={tplForm.footerText} onChange={(e) => setTplForm({ ...tplForm, footerText: e.target.value })} />
            </Grid>
          </Grid>
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setTplOpen(false)}>Cancelar</Button>
          <Button variant="contained" color="primary" onClick={handleSaveTemplate}>Salvar Template</Button>
        </DialogActions>
      </Dialog>

      <Dialog open={docOpen} onClose={() => setDocOpen(false)} maxWidth="sm" fullWidth>
        <DialogTitle>Gerar Proposta / Contrato</DialogTitle>
        <DialogContent dividers>
          <Grid container spacing={2}>
            <Grid item xs={12}>
              <TextField label="Título do Documento" fullWidth size="small" variant="outlined" value={docForm.title} onChange={(e) => setDocForm({ ...docForm, title: e.target.value })} />
            </Grid>
            <Grid item xs={12} sm={6}>
              <TextField select label="Oportunidade" fullWidth size="small" variant="outlined" value={docForm.leadSaleId} onChange={(e) => setDocForm({ ...docForm, leadSaleId: e.target.value })}>
                {(options?.leads || []).map((l) => (
                  <MenuItem key={l.id} value={l.id}>{l.name} (R$ {l.value || 0})</MenuItem>
                ))}
              </TextField>
            </Grid>
            <Grid item xs={12} sm={6}>
              <TextField select label="Template" fullWidth size="small" variant="outlined" value={docForm.templateId} onChange={(e) => setDocForm({ ...docForm, templateId: e.target.value })}>
                <MenuItem value="">Modelo padrão</MenuItem>
                {templates.map((t) => (
                  <MenuItem key={t.id} value={t.id}>{t.name}</MenuItem>
                ))}
              </TextField>
            </Grid>
          </Grid>
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setDocOpen(false)}>Cancelar</Button>
          <Button variant="contained" color="primary" onClick={handleCreateDoc}>Gerar Documento</Button>
        </DialogActions>
      </Dialog>
    </Box>
  );
}
