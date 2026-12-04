import React, { useEffect, useState, useCallback } from "react";
import {
  Box,
  Grid,
  Paper,
  List,
  ListItem,
  ListItemAvatar,
  Avatar,
  ListItemText,
  IconButton,
  TextField,
  Button,
  Typography,
  Divider,
  MenuItem,
} from "@material-ui/core";
import { Plus, Trash2, Save, Play, Bot } from "lucide-react";
import { v4 as uuidv4 } from "uuid";
import toastError from "../../errors/toastError";
import { toast } from "react-toastify";
import { listDocs, upsertDoc, deleteDoc, testAgent } from "../../services/verticeStationApi";
import { collectionColor, withAlpha } from "./stationUtils";

const AGENTE_COLOR = collectionColor("agentes");

const EMPTY_AGENT = {
  nome: "",
  provider: "anthropic",
  model: "claude-sonnet-4-5-20250929",
  systemPrompt: "",
  temperature: 1,
};

/**
 * Banco de agentes de IA da Estação Vértice: cada agente guarda nome,
 * modelo e prompt de sistema. A chave de API é colada na hora, só para o
 * teste — não fica salva no banco. Serve para treinar/testar antes de
 * decidir replicar o agente para um cliente específico no CRM.
 */
export default function AgentesPanel() {
  const [docs, setDocs] = useState([]);
  const [selectedId, setSelectedId] = useState(null);
  const [form, setForm] = useState(EMPTY_AGENT);
  const [apiKey, setApiKey] = useState("");
  const [userMessage, setUserMessage] = useState("");
  const [testing, setTesting] = useState(false);
  const [testResult, setTestResult] = useState("");

  const reload = useCallback(async () => {
    try {
      const data = await listDocs("agentes");
      setDocs(data);
    } catch (err) {
      toastError(err);
    }
  }, []);

  useEffect(() => {
    reload();
  }, [reload]);

  useEffect(() => {
    const selected = docs.find((d) => d.docId === selectedId);
    if (selected) {
      setForm({ ...EMPTY_AGENT, ...selected.data });
    }
  }, [selectedId]); // eslint-disable-line react-hooks/exhaustive-deps

  const handleNew = () => {
    setSelectedId(uuidv4());
    setForm(EMPTY_AGENT);
    setTestResult("");
  };

  const handleSelect = (docId) => {
    setSelectedId(docId);
    setTestResult("");
  };

  const handleChange = (field) => (e) => {
    setForm((f) => ({ ...f, [field]: e.target.value }));
  };

  const handleSave = async () => {
    if (!selectedId) return;
    try {
      await upsertDoc("agentes", selectedId, form);
      toast.success("Agente salvo.");
      reload();
    } catch (err) {
      toastError(err);
    }
  };

  const handleDelete = async (docId, e) => {
    e.stopPropagation();
    try {
      await deleteDoc("agentes", docId);
      toast.success("Agente excluído.");
      if (selectedId === docId) {
        setSelectedId(null);
        setForm(EMPTY_AGENT);
      }
      reload();
    } catch (err) {
      toastError(err);
    }
  };

  const handleTest = async () => {
    if (!apiKey.trim()) {
      toast.error("Cole a sua API Key da Anthropic para testar.");
      return;
    }
    if (!userMessage.trim()) {
      toast.error("Escreva uma mensagem de teste.");
      return;
    }
    setTesting(true);
    setTestResult("");
    try {
      const result = await testAgent({
        apiKey: apiKey.trim(),
        model: form.model,
        systemPrompt: form.systemPrompt,
        userMessage: userMessage.trim(),
        temperature: Number(form.temperature) || 1,
      });
      setTestResult(result.text || "(resposta vazia)");
    } catch (err) {
      toastError(err);
      setTestResult(
        err?.response?.data?.error || "Erro ao chamar a API. Confira a chave e tente de novo."
      );
    } finally {
      setTesting(false);
    }
  };

  return (
    <Box p={2}>
      <Grid container spacing={2}>
        <Grid item xs={12} md={3}>
          <Paper variant="outlined" style={{ borderTop: `3px solid ${AGENTE_COLOR}`, padding: 8 }}>
            <Box display="flex" justifyContent="space-between" alignItems="center" mb={1} px={0.5} pt={0.5}>
              <Box display="flex" alignItems="center" style={{ gap: 8 }}>
                <Bot size={18} color={AGENTE_COLOR} />
                <Typography variant="subtitle2" style={{ fontWeight: 600 }}>
                  Agentes
                </Typography>
              </Box>
              <IconButton
                size="small"
                onClick={handleNew}
                title="Novo agente"
                style={{ background: withAlpha(AGENTE_COLOR, 0.12), color: AGENTE_COLOR }}
              >
                <Plus size={18} />
              </IconButton>
            </Box>
            <Divider />
            <List dense style={{ maxHeight: 520, overflowY: "auto" }}>
              {docs.length === 0 && (
                <Box p={2}>
                  <Typography variant="caption" color="textSecondary">
                    Nenhum agente ainda. Clique em + para criar o primeiro.
                  </Typography>
                </Box>
              )}
              {docs.map((d) => {
                const isSelected = d.docId === selectedId;
                return (
                  <ListItem
                    key={d.docId}
                    button
                    selected={isSelected}
                    onClick={() => handleSelect(d.docId)}
                    style={{
                      borderRadius: 8,
                      marginBottom: 2,
                      background: isSelected ? withAlpha(AGENTE_COLOR, 0.1) : "transparent",
                    }}
                  >
                    <ListItemAvatar style={{ minWidth: 44 }}>
                      <Avatar
                        style={{
                          width: 32,
                          height: 32,
                          background: withAlpha(AGENTE_COLOR, 0.18),
                          color: AGENTE_COLOR,
                          fontSize: 14,
                          fontWeight: 700,
                        }}
                      >
                        {(d.data?.nome || "?").trim().charAt(0).toUpperCase()}
                      </Avatar>
                    </ListItemAvatar>
                    <ListItemText
                      primary={d.data?.nome || "(sem nome)"}
                      secondary={d.data?.model}
                    />
                    <IconButton size="small" onClick={(e) => handleDelete(d.docId, e)}>
                      <Trash2 size={16} />
                    </IconButton>
                  </ListItem>
                );
              })}
            </List>
          </Paper>
        </Grid>

        <Grid item xs={12} md={5}>
          {selectedId ? (
            <Paper variant="outlined" style={{ borderTop: `3px solid ${AGENTE_COLOR}`, padding: 12 }}>
              <Box display="flex" justifyContent="space-between" alignItems="center" mb={1}>
                <Typography variant="subtitle2" style={{ fontWeight: 600 }}>
                  Configuração do agente
                </Typography>
                <Button
                  size="small"
                  variant="contained"
                  style={{ background: AGENTE_COLOR, color: "#fff" }}
                  startIcon={<Save size={16} />}
                  onClick={handleSave}
                >
                  Salvar
                </Button>
              </Box>
              <TextField
                fullWidth
                margin="dense"
                label="Nome"
                value={form.nome}
                onChange={handleChange("nome")}
              />
              <TextField
                fullWidth
                select
                margin="dense"
                label="Provedor"
                value={form.provider}
                onChange={handleChange("provider")}
              >
                <MenuItem value="anthropic">Anthropic (Claude)</MenuItem>
              </TextField>
              <TextField
                fullWidth
                margin="dense"
                label="Modelo"
                value={form.model}
                onChange={handleChange("model")}
                helperText="Ex.: claude-sonnet-4-5-20250929"
              />
              <TextField
                fullWidth
                margin="dense"
                type="number"
                label="Temperatura"
                inputProps={{ step: 0.1, min: 0, max: 2 }}
                value={form.temperature}
                onChange={handleChange("temperature")}
              />
              <TextField
                fullWidth
                margin="dense"
                multiline
                minRows={10}
                label="Prompt de sistema"
                value={form.systemPrompt}
                onChange={handleChange("systemPrompt")}
              />
            </Paper>
          ) : (
            <Box p={4} textAlign="center">
              <Typography variant="body2" color="textSecondary">
                Selecione um agente ou crie um novo para configurar.
              </Typography>
            </Box>
          )}
        </Grid>

        <Grid item xs={12} md={4}>
          <Paper variant="outlined" style={{ borderTop: `3px solid ${AGENTE_COLOR}`, padding: 12 }}>
            <Box display="flex" alignItems="center" style={{ gap: 8 }} mb={1}>
              <Play size={16} color={AGENTE_COLOR} />
              <Typography variant="subtitle2" style={{ fontWeight: 600 }}>
                Testar agora
              </Typography>
            </Box>
            <TextField
              fullWidth
              margin="dense"
              type="password"
              label="Sua API Key (Anthropic)"
              placeholder="sk-ant-..."
              value={apiKey}
              onChange={(e) => setApiKey(e.target.value)}
              helperText="Usada só nesta chamada de teste; não é salva."
            />
            <TextField
              fullWidth
              margin="dense"
              multiline
              minRows={4}
              label="Mensagem de teste"
              value={userMessage}
              onChange={(e) => setUserMessage(e.target.value)}
            />
            <Button
              fullWidth
              variant="contained"
              color="primary"
              startIcon={<Play size={16} />}
              onClick={handleTest}
              disabled={testing || !selectedId}
              style={{ marginTop: 8 }}
            >
              {testing ? "Testando..." : "Rodar teste"}
            </Button>
            {testResult && (
              <Box mt={2} p={1.5} style={{ background: "rgba(0,0,0,0.04)", borderRadius: 6 }}>
                <Typography variant="body2" style={{ whiteSpace: "pre-wrap" }}>
                  {testResult}
                </Typography>
              </Box>
            )}
          </Paper>
        </Grid>
      </Grid>
    </Box>
  );
}
