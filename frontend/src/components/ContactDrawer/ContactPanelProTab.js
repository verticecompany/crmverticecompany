import React, { useEffect, useState } from "react";
import {
  Box,
  Button,
  Chip,
  CircularProgress,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  Divider,
  Paper,
  TextField,
  Typography
} from "@material-ui/core";
import conversasProService from "../../services/conversasProService";
import api from "../../services/api";
import { toast } from "react-toastify";

export default function ContactPanelProTab({ ticketId, contactId }) {
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(false);
  const [newFact, setNewFact] = useState("");
  const [quickModal, setQuickModal] = useState(null); // "opportunity" | "schedule" | "task"
  const [quickTitle, setQuickTitle] = useState("");
  const [quickDate, setQuickDate] = useState("");
  const [quickValue, setQuickValue] = useState("");

  const loadPanel = async () => {
    if (!ticketId) return;
    setLoading(true);
    try {
      const res = await conversasProService.getContactPanel(ticketId);
      setData(res);
    } catch {
      setData(null);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadPanel();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ticketId]);

  const handleAnalyzeSentiment = async () => {
    try {
      await conversasProService.analyzeSentiment(ticketId);
      toast.success("Sentimento e memória atualizados!");
      loadPanel();
    } catch {
      toast.error("Erro ao analisar sentimento.");
    }
  };

  const handleAddMemory = async () => {
    if (!newFact.trim() || !contactId) return;
    const nextMem = [
      { id: `m_${Date.now()}`, fact: newFact.trim(), updatedAt: new Date().toISOString() },
      ...(data?.aiMemory || [])
    ];
    try {
      await conversasProService.updateContactAiMemory(contactId, nextMem);
      setNewFact("");
      toast.success("Memória IA salva!");
      loadPanel();
    } catch {
      toast.error("Erro ao salvar memória.");
    }
  };

  const handleQuickCreate = async () => {
    try {
      if (quickModal === "opportunity") {
        await api.post("/leads-sales", {
          name: quickTitle || data?.contact?.name || "Nova Oportunidade",
          value: Number(quickValue || 0),
          phone: data?.contact?.number,
          email: data?.contact?.email,
          contactId,
          status: "new"
        });
        toast.success("Oportunidade criada!");
      } else if (quickModal === "schedule") {
        await api.post("/schedules", {
          body: quickTitle || "Follow-up agendado",
          sendAt: quickDate || new Date(Date.now() + 3600000).toISOString().slice(0, 16),
          contactId
        });
        toast.success("Agendamento criado!");
      } else if (quickModal === "task") {
        await api.post("/activities", {
          title: quickTitle || `Retornar ${data?.contact?.name || "cliente"}`,
          description: `Protocolo: ${data?.ticket?.protocol || ticketId}`,
          status: "pending"
        });
        toast.success("Tarefa criada!");
      }
      setQuickModal(null);
      setQuickTitle("");
      setQuickValue("");
      setQuickDate("");
      loadPanel();
    } catch (err) {
      toast.error(err?.response?.data?.message || "Erro na ação rápida.");
    }
  };

  if (loading && !data) {
    return (
      <Box display="flex" justifyContent="center" p={3}>
        <CircularProgress size={24} />
      </Box>
    );
  }

  if (!data) {
    return (
      <Typography variant="body2" color="textSecondary">
        Painel avançado indisponível para este atendimento.
      </Typography>
    );
  }

  const sentimentLabel =
    data.ticket?.sentiment === "positive"
      ? "Positivo"
      : data.ticket?.sentiment === "negative"
      ? "Negativo"
      : "Neutro";

  return (
    <Box display="flex" flexDirection="column" gridGap={12}>
      <Paper variant="outlined" style={{ padding: 10, borderRadius: 10 }}>
        <Box display="flex" justifyContent="space-between" alignItems="center" mb={1}>
          <Typography variant="caption" color="textSecondary">
            Protocolo: <strong>{data.ticket?.protocol}</strong>
          </Typography>
          <Chip
            size="small"
            label={`Sentimento: ${sentimentLabel}`}
            color={data.ticket?.sentiment === "negative" ? "secondary" : data.ticket?.sentiment === "positive" ? "primary" : "default"}
          />
        </Box>
        {data.ticket?.aiSummary && (
          <Typography variant="caption" color="textSecondary" style={{ display: "block", marginBottom: 8 }}>
            {data.ticket.aiSummary}
          </Typography>
        )}
        <Box display="flex" gridGap={6} flexWrap="wrap">
          <Button size="small" variant="outlined" onClick={() => setQuickModal("opportunity")}>+ Oportunidade</Button>
          <Button size="small" variant="outlined" onClick={() => setQuickModal("schedule")}>+ Agendamento</Button>
          <Button size="small" variant="outlined" onClick={() => setQuickModal("task")}>+ Tarefa</Button>
          <Button size="small" onClick={handleAnalyzeSentiment}>Analisar IA</Button>
        </Box>
      </Paper>

      <Paper variant="outlined" style={{ padding: 10, borderRadius: 10 }}>
        <Typography variant="subtitle2" style={{ fontWeight: 700, marginBottom: 6 }}>
          Memória IA do Contato ({(data.aiMemory || []).length})
        </Typography>
        <Box display="flex" gridGap={6} mb={1}>
          <TextField
            size="small"
            fullWidth
            variant="outlined"
            placeholder="Adicionar fato sobre o cliente..."
            value={newFact}
            onChange={(e) => setNewFact(e.target.value)}
          />
          <Button size="small" variant="contained" color="primary" onClick={handleAddMemory}>Salvar</Button>
        </Box>
        {(data.aiMemory || []).slice(0, 5).map((m, idx) => (
          <Typography key={m.id || idx} variant="caption" style={{ display: "block", marginBottom: 4 }}>
            • {m.fact}
          </Typography>
        ))}
      </Paper>

      <Paper variant="outlined" style={{ padding: 10, borderRadius: 10 }}>
        <Typography variant="subtitle2" style={{ fontWeight: 700, marginBottom: 6 }}>
          Oportunidades ({(data.opportunities || []).length}) • Agendamentos ({(data.schedules || []).length})
        </Typography>
        {(data.opportunities || []).slice(0, 3).map((opp) => (
          <Typography key={opp.id} variant="caption" style={{ display: "block" }}>
            💼 {opp.name} — R$ {opp.value || 0} ({opp.status})
          </Typography>
        ))}
        {(data.schedules || []).slice(0, 3).map((sch) => (
          <Typography key={sch.id} variant="caption" style={{ display: "block" }}>
            📅 {new Date(sch.sendAt).toLocaleString("pt-BR")} — {sch.body?.slice(0, 40)}
          </Typography>
        ))}
        <Divider style={{ margin: "8px 0" }} />
        <Typography variant="subtitle2" style={{ fontWeight: 700, marginBottom: 4 }}>
          Histórico de Atendimentos ({(data.recentTickets || []).length})
        </Typography>
        {(data.recentTickets || []).slice(0, 5).map((rt) => (
          <Typography key={rt.id} variant="caption" color="textSecondary" style={{ display: "block" }}>
            {rt.protocol} • {rt.queueName} • {rt.status}
          </Typography>
        ))}
      </Paper>

      <Dialog open={Boolean(quickModal)} onClose={() => setQuickModal(null)} maxWidth="xs" fullWidth>
        <DialogTitle>
          {quickModal === "opportunity"
            ? "Criar Oportunidade Rápida"
            : quickModal === "schedule"
            ? "Novo Agendamento Rápido"
            : "Nova Tarefa"}
        </DialogTitle>
        <DialogContent dividers>
          <Box display="flex" flexDirection="column" gridGap={12}>
            <TextField
              label={quickModal === "schedule" ? "Mensagem / Compromisso *" : "Título *"}
              fullWidth
              size="small"
              variant="outlined"
              value={quickTitle}
              onChange={(e) => setQuickTitle(e.target.value)}
            />
            {quickModal === "opportunity" && (
              <TextField
                label="Valor (R$)"
                type="number"
                fullWidth
                size="small"
                variant="outlined"
                value={quickValue}
                onChange={(e) => setQuickValue(e.target.value)}
              />
            )}
            {quickModal === "schedule" && (
              <TextField
                label="Data/Hora"
                type="datetime-local"
                fullWidth
                size="small"
                variant="outlined"
                InputLabelProps={{ shrink: true }}
                value={quickDate}
                onChange={(e) => setQuickDate(e.target.value)}
              />
            )}
          </Box>
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setQuickModal(null)}>Cancelar</Button>
          <Button variant="contained" color="primary" onClick={handleQuickCreate}>Criar</Button>
        </DialogActions>
      </Dialog>
    </Box>
  );
}
