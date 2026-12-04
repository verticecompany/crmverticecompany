import React, { useEffect, useState, useCallback } from "react";
import {
  Box,
  Grid,
  Paper,
  List,
  ListItem,
  ListItemText,
  IconButton,
  TextField,
  Button,
  Typography,
  Divider,
} from "@material-ui/core";
import { Plus, Trash2, Save } from "lucide-react";
import { v4 as uuidv4 } from "uuid";
import toastError from "../../errors/toastError";
import { toast } from "react-toastify";
import { listDocs, upsertDoc, deleteDoc } from "../../services/verticeStationApi";

/**
 * Painel genérico de uma coleção da Estação Vértice: lista de docs (id + JSON
 * livre em "data") com criar/editar/salvar/excluir. Serve como banco de
 * dados de uso geral (projetos, clientes, financeiro, tarefas, etc.).
 */
export default function DocCollectionPanel({ collection, title }) {
  const [docs, setDocs] = useState([]);
  const [selectedId, setSelectedId] = useState(null);
  const [jsonText, setJsonText] = useState("");
  const [loading, setLoading] = useState(false);

  const reload = useCallback(async () => {
    setLoading(true);
    try {
      const data = await listDocs(collection);
      setDocs(data);
    } catch (err) {
      toastError(err);
    } finally {
      setLoading(false);
    }
  }, [collection]);

  useEffect(() => {
    reload();
    setSelectedId(null);
    setJsonText("");
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [collection]);

  const selected = docs.find((d) => d.docId === selectedId);

  useEffect(() => {
    if (selected) {
      setJsonText(JSON.stringify(selected.data, null, 2));
    }
  }, [selectedId]); // eslint-disable-line react-hooks/exhaustive-deps

  const handleSelect = (docId) => {
    setSelectedId(docId);
  };

  const handleNew = () => {
    const docId = uuidv4();
    setSelectedId(docId);
    setJsonText("{\n  \n}");
  };

  const handleSave = async () => {
    let parsed;
    try {
      parsed = JSON.parse(jsonText || "{}");
    } catch (err) {
      toast.error("JSON inválido — confira a sintaxe antes de salvar.");
      return;
    }
    try {
      await upsertDoc(collection, selectedId, parsed);
      toast.success("Salvo.");
      reload();
    } catch (err) {
      toastError(err);
    }
  };

  const handleDelete = async (docId, e) => {
    e.stopPropagation();
    try {
      await deleteDoc(collection, docId);
      toast.success("Excluído.");
      if (selectedId === docId) {
        setSelectedId(null);
        setJsonText("");
      }
      reload();
    } catch (err) {
      toastError(err);
    }
  };

  return (
    <Box p={2}>
      <Grid container spacing={2}>
        <Grid item xs={12} md={4}>
          <Paper variant="outlined" style={{ padding: 8 }}>
            <Box display="flex" justifyContent="space-between" alignItems="center" mb={1}>
              <Typography variant="subtitle2">{title}</Typography>
              <IconButton size="small" onClick={handleNew} title="Novo item">
                <Plus size={18} />
              </IconButton>
            </Box>
            <Divider />
            <List dense style={{ maxHeight: 480, overflowY: "auto" }}>
              {docs.map((d) => (
                <ListItem
                  key={d.docId}
                  button
                  selected={d.docId === selectedId}
                  onClick={() => handleSelect(d.docId)}
                >
                  <ListItemText
                    primary={d.data?.nome || d.data?.name || d.docId}
                    secondary={d.docId}
                  />
                  <IconButton size="small" onClick={(e) => handleDelete(d.docId, e)}>
                    <Trash2 size={16} />
                  </IconButton>
                </ListItem>
              ))}
              {!loading && docs.length === 0 && (
                <Box p={1}>
                  <Typography variant="caption" color="textSecondary">
                    Nenhum item ainda.
                  </Typography>
                </Box>
              )}
            </List>
          </Paper>
        </Grid>
        <Grid item xs={12} md={8}>
          {selectedId ? (
            <Paper variant="outlined" style={{ padding: 12 }}>
              <Box display="flex" justifyContent="space-between" alignItems="center" mb={1}>
                <Typography variant="caption" color="textSecondary">
                  ID: {selectedId}
                </Typography>
                <Button
                  size="small"
                  variant="contained"
                  color="primary"
                  startIcon={<Save size={16} />}
                  onClick={handleSave}
                >
                  Salvar
                </Button>
              </Box>
              <TextField
                multiline
                fullWidth
                minRows={18}
                variant="outlined"
                value={jsonText}
                onChange={(e) => setJsonText(e.target.value)}
                InputProps={{ style: { fontFamily: "monospace", fontSize: 13 } }}
              />
            </Paper>
          ) : (
            <Box p={4} textAlign="center">
              <Typography variant="body2" color="textSecondary">
                Selecione um item à esquerda ou crie um novo.
              </Typography>
            </Box>
          )}
        </Grid>
      </Grid>
    </Box>
  );
}
