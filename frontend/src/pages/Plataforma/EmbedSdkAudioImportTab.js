import React, { useEffect, useState } from "react";
import {
  Box, Button, Chip, Paper, Table, TableBody, TableCell, TableHead, TableRow, TextField, Typography
} from "@material-ui/core";
import { toast } from "react-toastify";
import phase6Service from "../../services/phase6Service";

export default function EmbedSdkAudioImportTab() {
  const [embeds, setEmbeds] = useState([]);
  const [audios, setAudios] = useState([]);
  const [embedForm, setEmbedForm] = useState({ name: "", embedType: "whatsapp_widget", allowedDomains: "", welcomeText: "Olá! Como posso ajudar?" });
  const [audioForm, setAudioForm] = useState({ title: "", category: "vendas", fileUrl: "", durationSeconds: 15 });
  const [legacyJson, setLegacyJson] = useState('[{"name":"Contato Legado","number":"5511999990001","email":"legado@exemplo.com"}]');
  const [legacyEntity, setLegacyEntity] = useState("contacts");

  const load = async () => {
    try {
      const [e, a] = await Promise.all([phase6Service.listEmbeds(), phase6Service.listAudios()]);
      setEmbeds(Array.isArray(e) ? e : []);
      setAudios(Array.isArray(a) ? a : []);
    } catch {
      /* ignore */
    }
  };

  useEffect(() => {
    load();
  }, []);

  return (
    <Box display="grid" style={{ gap: 16 }}>
      <Paper style={{ padding: 16 }}>
        <Typography variant="subtitle1" style={{ fontWeight: 700, marginBottom: 10 }}>
          Embed / Widget WhatsApp, Inbox Embed & SDK (com Domínios e Escopos Permitidos)
        </Typography>
        <form
          onSubmit={async (e) => {
            e.preventDefault();
            await phase6Service.saveEmbed({
              ...embedForm,
              allowedDomains: String(embedForm.allowedDomains).split(",").map((s) => s.trim()).filter(Boolean)
            });
            toast.success("Embed / SDK criado!");
            setEmbedForm({ name: "", embedType: "whatsapp_widget", allowedDomains: "", welcomeText: "Olá! Como posso ajudar?" });
            load();
          }}
          style={{ display: "grid", gap: 10, gridTemplateColumns: "repeat(auto-fit, minmax(170px, 1fr))", marginBottom: 12 }}
        >
          <TextField label="Nome" size="small" variant="outlined" required value={embedForm.name} onChange={(e) => setEmbedForm({ ...embedForm, name: e.target.value })} />
          <TextField select SelectProps={{ native: true }} size="small" variant="outlined" label="Tipo" value={embedForm.embedType} onChange={(e) => setEmbedForm({ ...embedForm, embedType: e.target.value })}>
            <option value="whatsapp_widget">Widget WhatsApp Site</option>
            <option value="inbox_embed">Inbox Embed</option>
            <option value="sdk">SDK Externo</option>
          </TextField>
          <TextField label="Domínios permitidos (vírgula)" size="small" variant="outlined" value={embedForm.allowedDomains} onChange={(e) => setEmbedForm({ ...embedForm, allowedDomains: e.target.value })} />
          <TextField label="Saudação" size="small" variant="outlined" value={embedForm.welcomeText} onChange={(e) => setEmbedForm({ ...embedForm, welcomeText: e.target.value })} />
          <Button type="submit" variant="contained" color="primary">Gerar Embed</Button>
        </form>
        <Table size="small">
          <TableHead><TableRow><TableCell>Nome</TableCell><TableCell>Tipo</TableCell><TableCell>Domínios</TableCell><TableCell>Acessos Auditados</TableCell><TableCell align="right">Snippet</TableCell></TableRow></TableHead>
          <TableBody>
            {embeds.map((em) => (
              <TableRow key={em.id}>
                <TableCell><strong>{em.name}</strong></TableCell>
                <TableCell><Chip size="small" label={em.embedType} /></TableCell>
                <TableCell>{(em.allowedDomains || []).join(", ") || "* (Todos)"}</TableCell>
                <TableCell>{em.accessCount || 0}</TableCell>
                <TableCell align="right">
                  <Button
                    size="small"
                    variant="outlined"
                    onClick={() => {
                      const snippet = `<script src="${window.location.origin.replace("app.", "api.")}/public/embed/sdk.js?key=${em.publicKey}"></script>`;
                      navigator.clipboard?.writeText(snippet);
                      toast.info("Snippet SDK copiado!");
                    }}
                  >
                    Copiar Script SDK
                  </Button>
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </Paper>

      <Paper style={{ padding: 16 }}>
        <Typography variant="subtitle1" style={{ fontWeight: 700, marginBottom: 10 }}>
          Biblioteca de Áudios
        </Typography>
        <form
          onSubmit={async (e) => {
            e.preventDefault();
            await phase6Service.saveAudio(audioForm);
            toast.success("Áudio salvo na biblioteca!");
            setAudioForm({ title: "", category: "vendas", fileUrl: "", durationSeconds: 15 });
            load();
          }}
          style={{ display: "grid", gap: 10, gridTemplateColumns: "repeat(auto-fit, minmax(160px, 1fr))", marginBottom: 12 }}
        >
          <TextField label="Título" size="small" variant="outlined" required value={audioForm.title} onChange={(e) => setAudioForm({ ...audioForm, title: e.target.value })} />
          <TextField label="Categoria" size="small" variant="outlined" value={audioForm.category} onChange={(e) => setAudioForm({ ...audioForm, category: e.target.value })} />
          <TextField label="URL do Áudio (.ogg/.mp3)" size="small" variant="outlined" required value={audioForm.fileUrl} onChange={(e) => setAudioForm({ ...audioForm, fileUrl: e.target.value })} />
          <Button type="submit" variant="contained" color="primary">Adicionar Áudio</Button>
        </form>
        <Table size="small">
          <TableHead><TableRow><TableCell>Título</TableCell><TableCell>Categoria</TableCell><TableCell>URL</TableCell><TableCell align="right">Ação</TableCell></TableRow></TableHead>
          <TableBody>
            {audios.map((a) => (
              <TableRow key={a.id}>
                <TableCell>{a.title}</TableCell>
                <TableCell>{a.category}</TableCell>
                <TableCell>{a.fileUrl}</TableCell>
                <TableCell align="right">
                  <Button size="small" color="secondary" onClick={async () => { await phase6Service.deleteAudio(a.id); load(); }}>Excluir</Button>
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </Paper>

      <Paper style={{ padding: 16 }}>
        <Typography variant="subtitle1" style={{ fontWeight: 700, marginBottom: 10 }}>
          Importação de Legado (JSON em Lote)
        </Typography>
        <Box display="grid" style={{ gap: 10 }}>
          <TextField select SelectProps={{ native: true }} size="small" variant="outlined" label="Entidade" value={legacyEntity} onChange={(e) => setLegacyEntity(e.target.value)}>
            <option value="contacts">Contatos</option>
            <option value="opportunities">Oportunidades</option>
          </TextField>
          <TextField multiline rows={3} variant="outlined" size="small" label="Registros JSON" value={legacyJson} onChange={(e) => setLegacyJson(e.target.value)} />
          <Box>
            <Button
              variant="contained"
              color="primary"
              onClick={async () => {
                try {
                  const parsed = JSON.parse(legacyJson);
                  const res = await phase6Service.importLegacyBatch({ entityType: legacyEntity, records: parsed });
                  toast.success(`Importado: ${res.imported} registro(s), ${res.skippedDuplicates} duplicado(s) ignorado(s).`);
                } catch (err) {
                  toast.error(err?.response?.data?.message || "JSON inválido.");
                }
              }}
            >
              Executar Importação de Legado
            </Button>
          </Box>
        </Box>
      </Paper>
    </Box>
  );
}
