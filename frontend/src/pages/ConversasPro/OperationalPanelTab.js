import React, { useEffect, useState } from "react";
import { useHistory } from "react-router-dom";
import {
  Box,
  Button,
  Card,
  CardContent,
  Chip,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  Grid,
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
import conversasProService from "../../services/conversasProService";
import { toast } from "react-toastify";

const PRESENCE_OPTIONS = [
  { value: "available", label: "Disponível", color: "#16a34a" },
  { value: "away", label: "Ausente", color: "#d97706" },
  { value: "busy", label: "Ocupado", color: "#dc2626" },
  { value: "meeting", label: "Em reunião", color: "#7c3aed" },
  { value: "paused", label: "Em pausa", color: "#0284c7" },
  { value: "offline", label: "Offline", color: "#64748b" }
];

const formatSec = (sec) => {
  const s = Number(sec || 0);
  if (!s) return "—";
  if (s < 60) return `${s}s`;
  const m = Math.floor(s / 60);
  if (m < 60) return `${m}m`;
  return `${Math.floor(m / 60)}h ${m % 60}m`;
};

export default function OperationalPanelTab() {
  const history = useHistory();
  const [panel, setPanel] = useState(null);
  const [kpiFilter, setKpiFilter] = useState("");
  const [myStatus, setMyStatus] = useState("available");
  const [maxConcurrent, setMaxConcurrent] = useState("");
  const [templates, setTemplates] = useState([]);
  const [extendModalTicket, setExtendModalTicket] = useState(null);
  const [selectedTemplateId, setSelectedTemplateId] = useState("");

  const loadPanel = async (filterVal = kpiFilter) => {
    try {
      const data = await conversasProService.getOperationalPanel({
        kpiFilter: filterVal || undefined
      });
      setPanel(data);
    } catch (err) {
      toast.error(err?.response?.data?.message || "Erro ao carregar painel operacional.");
    }
  };

  useEffect(() => {
    loadPanel(kpiFilter);
    const id = setInterval(() => loadPanel(kpiFilter), 20000);
    return () => clearInterval(id);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [kpiFilter]);

  const handlePresenceSave = async (nextStatus) => {
    setMyStatus(nextStatus);
    try {
      await conversasProService.updateMyPresence({
        status: nextStatus,
        maxConcurrentTickets: maxConcurrent === "" ? null : Number(maxConcurrent)
      });
      toast.success("Presença atualizada!");
      loadPanel(kpiFilter);
    } catch (err) {
      toast.error(err?.response?.data?.message || "Erro ao atualizar presença.");
    }
  };

  const openExtend24h = async (ticketRow) => {
    setExtendModalTicket(ticketRow);
    try {
      const tpls = await conversasProService.getOfficialTemplates();
      setTemplates(Array.isArray(tpls) ? tpls : []);
      if (tpls?.[0]?.id) setSelectedTemplateId(String(tpls[0].id));
    } catch {
      setTemplates([]);
    }
  };

  const handleSend24hTemplate = async () => {
    if (!extendModalTicket || !selectedTemplateId) return;
    try {
      await conversasProService.extend24hWindow(extendModalTicket.id, {
        templateId: Number(selectedTemplateId)
      });
      toast.success("Template oficial enviado para reabrir janela 24h!");
      setExtendModalTicket(null);
      loadPanel(kpiFilter);
    } catch (err) {
      toast.error(err?.response?.data?.message || "Erro ao enviar template oficial.");
    }
  };

  const kpis = panel?.kpis || {};
  const counts = panel?.presenceCounts || {};
  const conversations = Array.isArray(panel?.conversations) ? panel.conversations : [];
  const depts = Array.isArray(panel?.departmentsTable) ? panel.departmentsTable : [];
  const agents = Array.isArray(panel?.agentsTable) ? panel.agentsTable : [];
  const aiQueue = Array.isArray(panel?.aiHandoffQueue) ? panel.aiHandoffQueue : [];
  const h24Queue = Array.isArray(panel?.window24hQueue) ? panel.window24hQueue : [];

  const kpiCards = [
    { key: "waiting", label: "Em espera", value: kpis.waiting ?? 0, color: "#f59e0b" },
    { key: "awaitingReply", label: "Aguardando resposta", value: kpis.awaitingReply ?? 0, color: "#ef4444" },
    { key: "newToday", label: "Novas hoje", value: kpis.newToday ?? 0, color: "#06b6d4" },
    { key: "active", label: "Ativos", value: kpis.active ?? 0, color: "#2563eb" },
    { key: "inBot", label: "No Bot / IA", value: kpis.inBot ?? 0, color: "#8b5cf6" },
    { key: "expiring24h", label: "Expirando 24h", value: kpis.expiring24h ?? 0, color: "#ea580c" }
  ];

  return (
    <Box p={2} display="flex" flexDirection="column" gridGap={18}>
      {/* Barra de Presença + Limite Simultâneo */}
      <Paper variant="outlined" style={{ padding: 14, borderRadius: 12 }}>
        <Box display="flex" justifyContent="space-between" alignItems="center" flexWrap="wrap" gridGap={12}>
          <Box display="flex" alignItems="center" flexWrap="wrap" gridGap={8}>
            <Typography variant="subtitle2" style={{ fontWeight: 700, marginRight: 6 }}>
              Minha Presença:
            </Typography>
            {PRESENCE_OPTIONS.map((opt) => (
              <Chip
                key={opt.value}
                size="small"
                clickable
                label={`${opt.label} (${counts[opt.value] ?? 0})`}
                onClick={() => handlePresenceSave(opt.value)}
                style={{
                  backgroundColor: myStatus === opt.value ? opt.color : undefined,
                  color: myStatus === opt.value ? "#fff" : undefined,
                  fontWeight: 600
                }}
              />
            ))}
          </Box>
          <Box display="flex" alignItems="center" gridGap={8}>
            <TextField
              type="number"
              size="small"
              variant="outlined"
              label="Limite simultâneo"
              style={{ width: 150 }}
              value={maxConcurrent}
              onChange={(e) => setMaxConcurrent(e.target.value)}
            />
            <Button size="small" variant="outlined" color="primary" onClick={() => handlePresenceSave(myStatus)}>
              Aplicar
            </Button>
          </Box>
        </Box>
      </Paper>

      {/* KPIs clicáveis */}
      <Grid container spacing={2}>
        {kpiCards.map((card) => {
          const selected = kpiFilter === card.key;
          return (
            <Grid item xs={6} sm={4} md={2} key={card.key}>
              <Card
                variant="outlined"
                onClick={() => setKpiFilter(selected ? "" : card.key)}
                style={{
                  borderRadius: 12,
                  cursor: "pointer",
                  borderColor: selected ? card.color : undefined,
                  borderWidth: selected ? 2 : 1
                }}
              >
                <CardContent style={{ padding: 14 }}>
                  <Typography variant="caption" color="textSecondary">
                    {card.label}
                  </Typography>
                  <Typography variant="h5" style={{ fontWeight: 800, color: card.color }}>
                    {card.value}
                  </Typography>
                </CardContent>
              </Card>
            </Grid>
          );
        })}
      </Grid>

      {/* Fila / Conversas em Tempo Real */}
      <Paper variant="outlined" style={{ padding: 16, borderRadius: 12 }}>
        <Box display="flex" justifyContent="space-between" alignItems="center" mb={1.5}>
          <Typography variant="h6" style={{ fontWeight: 700 }}>
            Fila Operacional em Tempo Real {kpiFilter ? `(Filtro: ${kpiFilter})` : `(${conversations.length})`}
          </Typography>
          {kpiFilter && (
            <Button size="small" onClick={() => setKpiFilter("")}>
              Limpar Filtro
            </Button>
          )}
        </Box>
        <TableContainer style={{ maxHeight: 360 }}>
          <Table size="small" stickyHeader>
            <TableHead>
              <TableRow>
                <TableCell>Protocolo</TableCell>
                <TableCell>Contato</TableCell>
                <TableCell>Departamento</TableCell>
                <TableCell>Atendente</TableCell>
                <TableCell>Status / Bot</TableCell>
                <TableCell>Sentimento</TableCell>
                <TableCell>Janela 24h</TableCell>
                <TableCell>SLA</TableCell>
                <TableCell align="right">Ações</TableCell>
              </TableRow>
            </TableHead>
            <TableBody>
              {conversations.length === 0 ? (
                <TableRow>
                  <TableCell colSpan={9} align="center">Nenhuma conversa nesta visão.</TableCell>
                </TableRow>
              ) : (
                conversations.slice(0, 80).map((c) => (
                  <TableRow key={c.id} hover>
                    <TableCell><strong>{c.protocol}</strong></TableCell>
                    <TableCell>
                      <Typography variant="body2" style={{ fontWeight: 600 }}>{c.contact?.name || "Sem nome"}</Typography>
                      <Typography variant="caption" color="textSecondary">{c.contact?.number}</Typography>
                    </TableCell>
                    <TableCell>
                      <Chip size="small" label={c.queueName} style={{ backgroundColor: c.queueColor, color: "#fff" }} />
                    </TableCell>
                    <TableCell>{c.userName || "Não atribuído"}</TableCell>
                    <TableCell>
                      <Chip size="small" label={c.isBot ? "No Bot" : c.status} />
                    </TableCell>
                    <TableCell>
                      <Chip
                        size="small"
                        label={c.sentiment === "positive" ? "Positivo" : c.sentiment === "negative" ? "Negativo" : "Neutro"}
                        color={c.sentiment === "negative" ? "secondary" : c.sentiment === "positive" ? "primary" : "default"}
                      />
                    </TableCell>
                    <TableCell>
                      {c.channel === "whatsapp_oficial" ? (
                        <Chip
                          size="small"
                          label={
                            c.h24Status === "expired"
                              ? "Expirada"
                              : c.h24Status === "expiring"
                              ? `Expira ${c.h24HoursRemaining}h`
                              : `${c.h24HoursRemaining}h`
                          }
                          color={c.h24Status === "expired" ? "secondary" : "default"}
                        />
                      ) : (
                        "—"
                      )}
                    </TableCell>
                    <TableCell>
                      <Chip
                        size="small"
                        label={c.slaBreached ? `Estourado (${c.ageMinutes}m)` : `${c.ageMinutes}m / ${c.slaFirstResponseMinutes}m`}
                        color={c.slaBreached ? "secondary" : "default"}
                      />
                    </TableCell>
                    <TableCell align="right">
                      {c.channel === "whatsapp_oficial" && (c.h24Status === "expiring" || c.h24Status === "expired") && (
                        <Button size="small" color="secondary" onClick={() => openExtend24h(c)} style={{ marginRight: 6 }}>
                          Reabrir 24h
                        </Button>
                      )}
                      <Button size="small" variant="outlined" color="primary" onClick={() => history.push(`/tickets/${c.id}`)}>
                        Abrir
                      </Button>
                    </TableCell>
                  </TableRow>
                ))
              )}
            </TableBody>
          </Table>
        </TableContainer>
      </Paper>

      {/* Tabelas por Departamento e por Atendente */}
      <Grid container spacing={2}>
        <Grid item xs={12} md={6}>
          <Paper variant="outlined" style={{ padding: 16, borderRadius: 12 }}>
            <Typography variant="subtitle1" style={{ fontWeight: 700, marginBottom: 10 }}>
              Por Departamento / Fila
            </Typography>
            <TableContainer>
              <Table size="small">
                <TableHead>
                  <TableRow>
                    <TableCell>Departamento</TableCell>
                    <TableCell align="center">Espera</TableCell>
                    <TableCell align="center">Ativos</TableCell>
                    <TableCell align="center">Bot</TableCell>
                    <TableCell align="center">SLA 1ª Resp.</TableCell>
                    <TableCell align="center">Risco</TableCell>
                  </TableRow>
                </TableHead>
                <TableBody>
                  {depts.map((d) => (
                    <TableRow key={d.name}>
                      <TableCell style={{ fontWeight: 600 }}>{d.name}</TableCell>
                      <TableCell align="center">{d.waiting}</TableCell>
                      <TableCell align="center">{d.active}</TableCell>
                      <TableCell align="center">{d.inBot}</TableCell>
                      <TableCell align="center">{formatSec(d.avgFirstResponseSec)}</TableCell>
                      <TableCell align="center">{d.slaBreached}</TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </TableContainer>
          </Paper>
        </Grid>

        <Grid item xs={12} md={6}>
          <Paper variant="outlined" style={{ padding: 16, borderRadius: 12 }}>
            <Typography variant="subtitle1" style={{ fontWeight: 700, marginBottom: 10 }}>
              Por Atendente (Presença & Capacidade)
            </Typography>
            <TableContainer>
              <Table size="small">
                <TableHead>
                  <TableRow>
                    <TableCell>Atendente</TableCell>
                    <TableCell>Presença</TableCell>
                    <TableCell align="center">Ativos / Limite</TableCell>
                    <TableCell align="center">Aguard. Resp.</TableCell>
                    <TableCell align="center">1ª Resp.</TableCell>
                  </TableRow>
                </TableHead>
                <TableBody>
                  {agents.map((a) => (
                    <TableRow key={a.id}>
                      <TableCell style={{ fontWeight: 600 }}>{a.name}</TableCell>
                      <TableCell>
                        <Chip size="small" label={a.presenceLabel} />
                      </TableCell>
                      <TableCell align="center">
                        {a.activeTickets} / {a.maxConcurrentTickets ?? "∞"}
                      </TableCell>
                      <TableCell align="center">{a.awaitingReply}</TableCell>
                      <TableCell align="center">{formatSec(a.avgFirstResponseSec)}</TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </TableContainer>
          </Paper>
        </Grid>
      </Grid>

      {/* Fila Espera IA -> Humano + Extensão Janela 24h */}
      <Grid container spacing={2}>
        <Grid item xs={12} md={6}>
          <Paper variant="outlined" style={{ padding: 16, borderRadius: 12 }}>
            <Typography variant="subtitle1" style={{ fontWeight: 700, marginBottom: 10 }}>
              Espera IA → Humano ({aiQueue.length})
            </Typography>
            {aiQueue.length === 0 ? (
              <Typography variant="body2" color="textSecondary">Nenhuma conversa aguardando transbordo.</Typography>
            ) : (
              aiQueue.slice(0, 12).map((row) => (
                <Box key={row.id} display="flex" justifyContent="space-between" alignItems="center" py={0.75}>
                  <Box>
                    <Typography variant="body2" style={{ fontWeight: 600 }}>
                      {row.contact?.name || row.protocol}
                    </Typography>
                    <Typography variant="caption" color="textSecondary">
                      {row.queueName} • Aguardando há {row.aiHandoffWaitMinutes ?? row.ageMinutes} min
                    </Typography>
                  </Box>
                  <Button size="small" variant="outlined" onClick={() => history.push(`/tickets/${row.id}`)}>
                    Assumir
                  </Button>
                </Box>
              ))
            )}
          </Paper>
        </Grid>

        <Grid item xs={12} md={6}>
          <Paper variant="outlined" style={{ padding: 16, borderRadius: 12 }}>
            <Typography variant="subtitle1" style={{ fontWeight: 700, marginBottom: 10 }}>
              Alertas de Janela 24h Meta ({h24Queue.length})
            </Typography>
            {h24Queue.length === 0 ? (
              <Typography variant="body2" color="textSecondary">Nenhuma janela 24h expirando ou expirada no momento.</Typography>
            ) : (
              h24Queue.slice(0, 12).map((row) => (
                <Box key={row.id} display="flex" justifyContent="space-between" alignItems="center" py={0.75}>
                  <Box>
                    <Typography variant="body2" style={{ fontWeight: 600 }}>
                      {row.contact?.name || row.protocol}
                    </Typography>
                    <Typography variant="caption" color="textSecondary">
                      {row.h24Status === "expired" ? "Janela encerrada" : `Expira em ${row.h24HoursRemaining}h`}
                    </Typography>
                  </Box>
                  <Button size="small" variant="contained" color="primary" onClick={() => openExtend24h(row)}>
                    Estender c/ Template
                  </Button>
                </Box>
              ))
            )}
          </Paper>
        </Grid>
      </Grid>

      <Dialog open={Boolean(extendModalTicket)} onClose={() => setExtendModalTicket(null)} maxWidth="xs" fullWidth>
        <DialogTitle>Estender Janela 24h (Template Meta)</DialogTitle>
        <DialogContent dividers>
          <Typography variant="body2" style={{ marginBottom: 12 }}>
            Conversa: <strong>{extendModalTicket?.contact?.name}</strong> ({extendModalTicket?.protocol})
          </Typography>
          <TextField
            select
            fullWidth
            size="small"
            variant="outlined"
            label="Template Oficial Aprovado"
            value={selectedTemplateId}
            onChange={(e) => setSelectedTemplateId(e.target.value)}
          >
            {templates.map((t) => (
              <MenuItem key={t.id} value={t.id}>{t.shortcode}</MenuItem>
            ))}
          </TextField>
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setExtendModalTicket(null)}>Cancelar</Button>
          <Button variant="contained" color="primary" onClick={handleSend24hTemplate} disabled={!selectedTemplateId}>
            Enviar Template
          </Button>
        </DialogActions>
      </Dialog>
    </Box>
  );
}
