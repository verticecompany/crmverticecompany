import React, { useEffect, useState } from "react";
import {
  Box, Button, Chip, Paper, Table, TableBody, TableCell, TableHead, TableRow, TextField, Typography
} from "@material-ui/core";
import { toast } from "react-toastify";
import phase6Service from "../../services/phase6Service";

export default function HelpCenterRoadmapTab() {
  const [tickets, setTickets] = useState([]);
  const [kb, setKb] = useState([]);
  const [ticketForm, setTicketForm] = useState({ subject: "", priority: "normal", category: "suporte", description: "" });
  const [kbForm, setKbForm] = useState({ kind: "kb", title: "", category: "geral", content: "" });

  const load = async () => {
    try {
      const [t, k] = await Promise.all([phase6Service.listHelpTickets(), phase6Service.listKbAndRoadmap()]);
      setTickets(Array.isArray(t) ? t : []);
      setKb(Array.isArray(k) ? k : []);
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
          Central de Ajuda — Chamados com SLA
        </Typography>
        <form
          onSubmit={async (e) => {
            e.preventDefault();
            await phase6Service.createHelpTicket(ticketForm);
            toast.success("Chamado aberto com prazo de SLA!");
            setTicketForm({ subject: "", priority: "normal", category: "suporte", description: "" });
            load();
          }}
          style={{ display: "grid", gap: 10, gridTemplateColumns: "repeat(auto-fit, minmax(170px, 1fr))", marginBottom: 12 }}
        >
          <TextField label="Assunto" size="small" variant="outlined" required value={ticketForm.subject} onChange={(e) => setTicketForm({ ...ticketForm, subject: e.target.value })} />
          <TextField select SelectProps={{ native: true }} size="small" variant="outlined" label="Prioridade" value={ticketForm.priority} onChange={(e) => setTicketForm({ ...ticketForm, priority: e.target.value })}>
            <option value="normal">Normal (24h)</option>
            <option value="high">Alta (4h)</option>
            <option value="urgent">Urgente (2h)</option>
          </TextField>
          <TextField label="Descrição" size="small" variant="outlined" value={ticketForm.description} onChange={(e) => setTicketForm({ ...ticketForm, description: e.target.value })} />
          <Button type="submit" variant="contained" color="primary">Abrir Chamado</Button>
        </form>

        <Table size="small">
          <TableHead><TableRow><TableCell>Assunto</TableCell><TableCell>Prioridade</TableCell><TableCell>Vencimento SLA</TableCell><TableCell>Status</TableCell><TableCell align="right">Ação</TableCell></TableRow></TableHead>
          <TableBody>
            {tickets.map((t) => (
              <TableRow key={t.id}>
                <TableCell><strong>{t.subject}</strong></TableCell>
                <TableCell>{t.priority}</TableCell>
                <TableCell>{t.slaDueAt ? new Date(t.slaDueAt).toLocaleString("pt-BR") : "—"}</TableCell>
                <TableCell><Chip size="small" label={t.status} /></TableCell>
                <TableCell align="right">
                  {t.status !== "resolved" && (
                    <Button size="small" color="primary" onClick={async () => { await phase6Service.resolveHelpTicket(t.id, { status: "resolved" }); load(); }}>
                      Resolver
                    </Button>
                  )}
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </Paper>

      <Paper style={{ padding: 16 }}>
        <Typography variant="subtitle1" style={{ fontWeight: 700, marginBottom: 10 }}>
          Base de Conhecimento, Novidades & Roadmap
        </Typography>
        <form
          onSubmit={async (e) => {
            e.preventDefault();
            await phase6Service.saveKbArticle(kbForm);
            toast.success("Publicação adicionada!");
            setKbForm({ kind: "kb", title: "", category: "geral", content: "" });
            load();
          }}
          style={{ display: "grid", gap: 10, gridTemplateColumns: "repeat(auto-fit, minmax(170px, 1fr))", marginBottom: 14 }}
        >
          <TextField select SelectProps={{ native: true }} size="small" variant="outlined" label="Seção" value={kbForm.kind} onChange={(e) => setKbForm({ ...kbForm, kind: e.target.value })}>
            <option value="kb">Base de Conhecimento</option>
            <option value="changelog">Novidades</option>
            <option value="roadmap">Roadmap</option>
          </TextField>
          <TextField label="Título" size="small" variant="outlined" required value={kbForm.title} onChange={(e) => setKbForm({ ...kbForm, title: e.target.value })} />
          <TextField label="Conteúdo" size="small" variant="outlined" required value={kbForm.content} onChange={(e) => setKbForm({ ...kbForm, content: e.target.value })} />
          <Button type="submit" variant="contained" color="primary">Publicar</Button>
        </form>

        <Box display="grid" style={{ gap: 10 }}>
          {kb.map((item, idx) => (
            <Paper key={idx} variant="outlined" style={{ padding: 12 }}>
              <Box display="flex" justifyContent="space-between" alignItems="center">
                <Typography variant="subtitle2" style={{ fontWeight: 700 }}>{item.title}</Typography>
                <Chip size="small" label={`${item.kind?.toUpperCase()} • ${item.statusTag || item.category}`} />
              </Box>
              <Typography variant="body2" color="textSecondary" style={{ marginTop: 4 }}>{item.content}</Typography>
            </Paper>
          ))}
        </Box>
      </Paper>
    </Box>
  );
}
