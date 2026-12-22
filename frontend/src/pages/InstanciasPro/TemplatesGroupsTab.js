import React, { useEffect, useState } from "react";
import {
  Box,
  Button,
  Chip,
  Paper,
  Switch,
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableRow,
  TextField,
  Typography
} from "@material-ui/core";
import { toast } from "react-toastify";
import phase4Service from "../../services/phase4Service";

export default function TemplatesGroupsTab({ whatsapps }) {
  const [selectedWhatsappId, setSelectedWhatsappId] = useState("");
  const [templates, setTemplates] = useState([]);
  const [groups, setGroups] = useState([]);
  const [tplForm, setTplForm] = useState({
    name: "",
    category: "UTILITY",
    language: "pt_BR",
    bodyText: ""
  });

  const activeWppId = selectedWhatsappId || String(whatsapps[0]?.id || "");

  const loadAll = async () => {
    try {
      const [tpls, grps] = await Promise.all([
        phase4Service.listMetaTemplates(activeWppId || undefined),
        phase4Service.listMonitoredGroups(activeWppId || undefined)
      ]);
      setTemplates(Array.isArray(tpls) ? tpls : []);
      setGroups(Array.isArray(grps) ? grps : []);
    } catch {
      /* ignore */
    }
  };

  useEffect(() => {
    loadAll();
  }, [activeWppId]);

  const handleSyncTemplates = async () => {
    if (!activeWppId) return;
    try {
      await phase4Service.syncMetaTemplates(activeWppId);
      toast.success("Templates sincronizados com a Meta!");
      loadAll();
    } catch (e) {
      toast.error(e?.response?.data?.message || "Verifique se a instância selecionada é WhatsApp API Oficial.");
    }
  };

  const handleSubmitTemplate = async (e) => {
    e.preventDefault();
    if (!activeWppId) return;
    try {
      const res = await phase4Service.submitMetaTemplate({
        whatsappId: Number(activeWppId),
        ...tplForm
      });
      toast.success(
        res.submittedRemote
          ? "Template enviado para aprovação da Meta!"
          : "Template salvo localmente (configure token/WABA para envio direto à Meta)."
      );
      setTplForm({ name: "", category: "UTILITY", language: "pt_BR", bodyText: "" });
      loadAll();
    } catch (err) {
      toast.error(err?.response?.data?.message || "Erro ao enviar template.");
    }
  };

  return (
    <Box display="grid" style={{ gap: 16 }}>
      <Paper style={{ padding: 14, display: "flex", gap: 10, alignItems: "center", flexWrap: "wrap" }}>
        <TextField select SelectProps={{ native: true }} size="small" variant="outlined" label="Instância" value={activeWppId} onChange={(e) => setSelectedWhatsappId(e.target.value)}>
          {whatsapps.map((w) => (
            <option key={w.id} value={w.id}>{w.name} ({w.channel})</option>
          ))}
        </TextField>
        <Button variant="outlined" color="primary" onClick={handleSyncTemplates}>Sincronizar Templates Meta</Button>
        <Button variant="outlined" onClick={loadAll}>Sincronizar Grupos Monitorados</Button>
      </Paper>

      <Paper style={{ padding: 16 }}>
        <Typography variant="subtitle1" style={{ fontWeight: 700, marginBottom: 10 }}>
          Enviar Novo Template Meta para Aprovação
        </Typography>
        <form onSubmit={handleSubmitTemplate} style={{ display: "grid", gap: 10, gridTemplateColumns: "repeat(auto-fit, minmax(180px, 1fr))" }}>
          <TextField label="Nome (ex: lembrete_consulta)" size="small" variant="outlined" required value={tplForm.name} onChange={(e) => setTplForm({ ...tplForm, name: e.target.value })} />
          <TextField select SelectProps={{ native: true }} label="Categoria" size="small" variant="outlined" value={tplForm.category} onChange={(e) => setTplForm({ ...tplForm, category: e.target.value })}>
            <option value="UTILITY">Utilidade</option>
            <option value="MARKETING">Marketing</option>
            <option value="AUTHENTICATION">Autenticação</option>
          </TextField>
          <TextField label="Texto da mensagem ({{1}}, {{2}})" size="small" variant="outlined" required value={tplForm.bodyText} onChange={(e) => setTplForm({ ...tplForm, bodyText: e.target.value })} />
          <Button type="submit" variant="contained" color="primary">Submeter Template</Button>
        </form>

        <Table size="small" style={{ marginTop: 14 }}>
          <TableHead><TableRow><TableCell>Nome</TableCell><TableCell>Categoria</TableCell><TableCell>Idioma</TableCell><TableCell>Status Aprovação</TableCell><TableCell>Conteúdo</TableCell></TableRow></TableHead>
          <TableBody>
            {templates.map((t) => (
              <TableRow key={t.id}>
                <TableCell><strong>{t.shortcode}</strong></TableCell>
                <TableCell>{t.category || "—"}</TableCell>
                <TableCell>{t.language || "pt_BR"}</TableCell>
                <TableCell><Chip size="small" label={t.status || "PENDING"} /></TableCell>
                <TableCell>{String(t.message || "").slice(0, 80)}</TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </Paper>

      <Paper style={{ padding: 16 }}>
        <Typography variant="subtitle1" style={{ fontWeight: 700, marginBottom: 10 }}>
          Grupos WhatsApp Monitorados ({groups.length})
        </Typography>
        <Table size="small">
          <TableHead><TableRow><TableCell>Grupo</TableCell><TableCell>Participantes</TableCell><TableCell>Monitorado</TableCell><TableCell>Bot Responde</TableCell><TableCell>Extrair Leads</TableCell></TableRow></TableHead>
          <TableBody>
            {groups.map((g) => (
              <TableRow key={g.id}>
                <TableCell>{g.subject}</TableCell>
                <TableCell>{g.participantsCount}</TableCell>
                <TableCell>
                  <Switch size="small" checked={Boolean(g.isMonitored)} onChange={async (e) => { await phase4Service.updateMonitoredGroup(g.id, { isMonitored: e.target.checked }); loadAll(); }} />
                </TableCell>
                <TableCell>
                  <Switch size="small" checked={Boolean(g.allowBotReply)} onChange={async (e) => { await phase4Service.updateMonitoredGroup(g.id, { allowBotReply: e.target.checked }); loadAll(); }} />
                </TableCell>
                <TableCell>
                  <Switch size="small" checked={Boolean(g.autoExtractLeads)} onChange={async (e) => { await phase4Service.updateMonitoredGroup(g.id, { autoExtractLeads: e.target.checked }); loadAll(); }} />
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </Paper>
    </Box>
  );
}
