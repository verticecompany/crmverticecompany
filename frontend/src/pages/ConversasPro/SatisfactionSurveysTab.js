import React, { useEffect, useState } from "react";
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
  FormControlLabel,
  Grid,
  IconButton,
  MenuItem,
  Paper,
  Switch,
  Tab,
  Tabs,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableRow,
  TextField,
  Typography
} from "@material-ui/core";
import { Edit2, ExternalLink, Plus, Trash2 } from "lucide-react";
import conversasProService from "../../services/conversasProService";
import { toast } from "react-toastify";

const EMPTY_SURVEY = {
  name: "",
  triggerOnClose: true,
  introMessage: "Olá! Como foi seu atendimento hoje? Avalie rapidamente no link:",
  active: true,
  questions: [
    { id: "q1", label: "Como você avalia o atendimento? (1 a 5)", type: "rating", required: true },
    { id: "q2", label: "Qual a chance de recomendar nossa empresa? (0 a 10)", type: "scale", required: true },
    { id: "q3", label: "Deixe um comentário opcional", type: "text", required: false }
  ]
};

export default function SatisfactionSurveysTab() {
  const [surveys, setSurveys] = useState([]);
  const [results, setResults] = useState({ pending: [], completed: [], agentAverages: [] });
  const [subTab, setSubTab] = useState(0);
  const [dialogOpen, setDialogOpen] = useState(false);
  const [form, setForm] = useState(EMPTY_SURVEY);

  const loadAll = async () => {
    try {
      const [sList, rData] = await Promise.all([
        conversasProService.listSurveys(),
        conversasProService.getSurveyResults()
      ]);
      setSurveys(Array.isArray(sList) ? sList : []);
      setResults(rData || { pending: [], completed: [], agentAverages: [] });
    } catch (err) {
      toast.error(err?.response?.data?.message || "Erro ao carregar pesquisas de satisfação.");
    }
  };

  useEffect(() => {
    loadAll();
  }, []);

  const handleSave = async () => {
    try {
      await conversasProService.saveSurvey(form);
      toast.success("Pesquisa de satisfação salva!");
      setDialogOpen(false);
      loadAll();
    } catch (err) {
      toast.error(err?.response?.data?.message || "Erro ao salvar pesquisa.");
    }
  };

  const addQuestion = () => {
    const id = `q${Date.now().toString(36)}`;
    setForm((prev) => ({
      ...prev,
      questions: [...prev.questions, { id, label: "Nova pergunta", type: "rating", required: false, options: [] }]
    }));
  };

  const updateQuestion = (idx, patch) => {
    setForm((prev) => {
      const next = [...prev.questions];
      next[idx] = { ...next[idx], ...patch };
      return { ...prev, questions: next };
    });
  };

  return (
    <Box p={2} display="flex" flexDirection="column" gridGap={18}>
      <Grid container spacing={2}>
        <Grid item xs={6} sm={3}>
          <Card variant="outlined" style={{ borderRadius: 12 }}>
            <CardContent style={{ padding: 14 }}>
              <Typography variant="caption" color="textSecondary">Nota Média Geral</Typography>
              <Typography variant="h5" style={{ fontWeight: 800 }}>{results?.avgScore ?? 0}</Typography>
            </CardContent>
          </Card>
        </Grid>
        <Grid item xs={6} sm={3}>
          <Card variant="outlined" style={{ borderRadius: 12 }}>
            <CardContent style={{ padding: 14 }}>
              <Typography variant="caption" color="textSecondary">Taxa de Resposta</Typography>
              <Typography variant="h5" style={{ fontWeight: 800 }}>{results?.responseRate ?? 0}%</Typography>
            </CardContent>
          </Card>
        </Grid>
        <Grid item xs={6} sm={3}>
          <Card variant="outlined" style={{ borderRadius: 12 }}>
            <CardContent style={{ padding: 14 }}>
              <Typography variant="caption" color="textSecondary">Respondidas</Typography>
              <Typography variant="h5" style={{ fontWeight: 800 }}>{results?.completedCount ?? 0}</Typography>
            </CardContent>
          </Card>
        </Grid>
        <Grid item xs={6} sm={3}>
          <Card variant="outlined" style={{ borderRadius: 12 }}>
            <CardContent style={{ padding: 14 }}>
              <Typography variant="caption" color="textSecondary">Em Andamento (Aguardando)</Typography>
              <Typography variant="h5" style={{ fontWeight: 800 }}>{results?.pendingCount ?? 0}</Typography>
            </CardContent>
          </Card>
        </Grid>
      </Grid>

      <Paper variant="outlined" style={{ padding: 16, borderRadius: 12 }}>
        <Box display="flex" justifyContent="space-between" alignItems="center" mb={1.5}>
          <Typography variant="h6" style={{ fontWeight: 700 }}>
            Pesquisas de Satisfação (Gatilho ao Finalizar Atendimento)
          </Typography>
          <Button
            variant="contained"
            color="primary"
            startIcon={<Plus size={15} />}
            onClick={() => {
              setForm(EMPTY_SURVEY);
              setDialogOpen(true);
            }}
          >
            Nova Pesquisa
          </Button>
        </Box>
        <TableContainer>
          <Table size="small">
            <TableHead>
              <TableRow>
                <TableCell>Pesquisa</TableCell>
                <TableCell>Disparo ao Finalizar</TableCell>
                <TableCell align="center">Perguntas</TableCell>
                <TableCell>Status</TableCell>
                <TableCell align="right">Ações</TableCell>
              </TableRow>
            </TableHead>
            <TableBody>
              {surveys.length === 0 ? (
                <TableRow>
                  <TableCell colSpan={5} align="center">Nenhuma pesquisa cadastrada ainda.</TableCell>
                </TableRow>
              ) : (
                surveys.map((s) => (
                  <TableRow key={s.id}>
                    <TableCell style={{ fontWeight: 600 }}>{s.name}</TableCell>
                    <TableCell>{s.triggerOnClose ? "Sim (automático)" : "Manual"}</TableCell>
                    <TableCell align="center">{(s.questions || []).length}</TableCell>
                    <TableCell><Chip size="small" label={s.active ? "Ativa" : "Inativa"} color={s.active ? "primary" : "default"} /></TableCell>
                    <TableCell align="right">
                      <IconButton
                        size="small"
                        onClick={() => {
                          setForm(s);
                          setDialogOpen(true);
                        }}
                      >
                        <Edit2 size={15} />
                      </IconButton>
                      <IconButton
                        size="small"
                        onClick={async () => {
                          await conversasProService.deleteSurvey(s.id);
                          loadAll();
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
        <Tabs value={subTab} onChange={(_, v) => setSubTab(v)} indicatorColor="primary" textColor="primary">
          <Tab label={`Resultados Respondidos (${(results.completed || []).length})`} />
          <Tab label={`Em Andamento (${(results.pending || []).length})`} />
          <Tab label="Média por Atendente" />
        </Tabs>

        {subTab === 0 && (
          <TableContainer style={{ marginTop: 12 }}>
            <Table size="small">
              <TableHead>
                <TableRow>
                  <TableCell>Respondido em</TableCell>
                  <TableCell>Contato</TableCell>
                  <TableCell>Atendente</TableCell>
                  <TableCell align="center">Nota Geral</TableCell>
                  <TableCell>Respostas</TableCell>
                </TableRow>
              </TableHead>
              <TableBody>
                {(results.completed || []).map((r) => (
                  <TableRow key={r.id}>
                    <TableCell>{r.respondedAt ? new Date(r.respondedAt).toLocaleString("pt-BR") : "—"}</TableCell>
                    <TableCell>{r.contact?.name || "—"}</TableCell>
                    <TableCell>{r.user?.name || "—"}</TableCell>
                    <TableCell align="center"><Chip size="small" color="primary" label={r.overallScore ?? "—"} /></TableCell>
                    <TableCell>
                      {(r.answers || []).map((a) => `${a.label}: ${a.value}`).join(" | ")}
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </TableContainer>
        )}

        {subTab === 1 && (
          <TableContainer style={{ marginTop: 12 }}>
            <Table size="small">
              <TableHead>
                <TableRow>
                  <TableCell>Enviada em</TableCell>
                  <TableCell>Contato</TableCell>
                  <TableCell>Protocolo</TableCell>
                  <TableCell>Link Público</TableCell>
                </TableRow>
              </TableHead>
              <TableBody>
                {(results.pending || []).map((r) => (
                  <TableRow key={r.id}>
                    <TableCell>{new Date(r.sentAt).toLocaleString("pt-BR")}</TableCell>
                    <TableCell>{r.contact?.name || "—"}</TableCell>
                    <TableCell>{r.ticket?.protocol || `#${r.ticketId}`}</TableCell>
                    <TableCell>
                      <Button
                        size="small"
                        startIcon={<ExternalLink size={14} />}
                        onClick={() => window.open(`/avaliacao/${r.token}`, "_blank")}
                      >
                        Abrir Pesquisa
                      </Button>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </TableContainer>
        )}

        {subTab === 2 && (
          <TableContainer style={{ marginTop: 12 }}>
            <Table size="small">
              <TableHead>
                <TableRow>
                  <TableCell>Atendente</TableCell>
                  <TableCell align="center">Avaliações</TableCell>
                  <TableCell align="center">Nota Média</TableCell>
                </TableRow>
              </TableHead>
              <TableBody>
                {(results.agentAverages || []).map((a) => (
                  <TableRow key={a.userId}>
                    <TableCell style={{ fontWeight: 600 }}>{a.name}</TableCell>
                    <TableCell align="center">{a.count}</TableCell>
                    <TableCell align="center"><Chip size="small" color="primary" label={a.avgScore} /></TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </TableContainer>
        )}
      </Paper>

      <Dialog open={dialogOpen} onClose={() => setDialogOpen(false)} maxWidth="md" fullWidth>
        <DialogTitle>{form.id ? "Editar Pesquisa" : "Nova Pesquisa de Satisfação"}</DialogTitle>
        <DialogContent dividers>
          <Grid container spacing={2}>
            <Grid item xs={12} sm={6}>
              <TextField
                label="Nome da Pesquisa *"
                fullWidth
                size="small"
                variant="outlined"
                value={form.name}
                onChange={(e) => setForm({ ...form, name: e.target.value })}
              />
            </Grid>
            <Grid item xs={6} sm={3}>
              <FormControlLabel
                control={<Switch color="primary" checked={Boolean(form.triggerOnClose)} onChange={(e) => setForm({ ...form, triggerOnClose: e.target.checked })} />}
                label="Ao finalizar"
              />
            </Grid>
            <Grid item xs={6} sm={3}>
              <FormControlLabel
                control={<Switch color="primary" checked={Boolean(form.active)} onChange={(e) => setForm({ ...form, active: e.target.checked })} />}
                label="Ativa"
              />
            </Grid>
            <Grid item xs={12}>
              <TextField
                label="Mensagem de convite WhatsApp"
                fullWidth
                size="small"
                variant="outlined"
                value={form.introMessage || ""}
                onChange={(e) => setForm({ ...form, introMessage: e.target.value })}
              />
            </Grid>
          </Grid>

          <Box display="flex" justifyContent="space-between" alignItems="center" mt={2} mb={1}>
            <Typography variant="subtitle2" style={{ fontWeight: 700 }}>
              Perguntas ({(form.questions || []).length})
            </Typography>
            <Button size="small" variant="outlined" onClick={addQuestion}>+ Adicionar Pergunta</Button>
          </Box>

          <Box display="flex" flexDirection="column" gridGap={10}>
            {(form.questions || []).map((q, idx) => (
              <Paper key={q.id || idx} variant="outlined" style={{ padding: 10 }}>
                <Grid container spacing={1.5} alignItems="center">
                  <Grid item xs={12} sm={6}>
                    <TextField
                      label="Pergunta"
                      fullWidth
                      size="small"
                      variant="outlined"
                      value={q.label}
                      onChange={(e) => updateQuestion(idx, { label: e.target.value })}
                    />
                  </Grid>
                  <Grid item xs={12} sm={3}>
                    <TextField
                      select
                      label="Tipo"
                      fullWidth
                      size="small"
                      variant="outlined"
                      value={q.type}
                      onChange={(e) => updateQuestion(idx, { type: e.target.value })}
                    >
                      <MenuItem value="rating">Nota (1 a 5)</MenuItem>
                      <MenuItem value="scale">Escala NPS (0 a 10)</MenuItem>
                      <MenuItem value="multiple">Múltipla Escolha</MenuItem>
                      <MenuItem value="text">Texto Aberto</MenuItem>
                    </TextField>
                  </Grid>
                  <Grid item xs={12} sm={3}>
                    <Box display="flex" alignItems="center" justifyContent="space-between">
                      <FormControlLabel
                        control={<Switch size="small" checked={Boolean(q.required)} onChange={(e) => updateQuestion(idx, { required: e.target.checked })} />}
                        label="Obrig."
                      />
                      <IconButton
                        size="small"
                        onClick={() =>
                          setForm((prev) => ({
                            ...prev,
                            questions: prev.questions.filter((_, i) => i !== idx)
                          }))
                        }
                      >
                        <Trash2 size={15} />
                      </IconButton>
                    </Box>
                  </Grid>
                  {q.type === "multiple" && (
                    <Grid item xs={12}>
                      <TextField
                        label="Opções separadas por vírgula"
                        fullWidth
                        size="small"
                        variant="outlined"
                        value={Array.isArray(q.options) ? q.options.join(", ") : ""}
                        onChange={(e) =>
                          updateQuestion(idx, {
                            options: e.target.value
                              .split(",")
                              .map((x) => x.trim())
                              .filter(Boolean)
                          })
                        }
                      />
                    </Grid>
                  )}
                </Grid>
              </Paper>
            ))}
          </Box>
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setDialogOpen(false)}>Cancelar</Button>
          <Button variant="contained" color="primary" onClick={handleSave}>Salvar Pesquisa</Button>
        </DialogActions>
      </Dialog>
    </Box>
  );
}
