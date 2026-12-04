import React, { useEffect, useState, useCallback } from "react";
import {
  Box,
  Grid,
  Paper,
  Typography,
  IconButton,
  Button,
  Chip,
  Dialog,
  DialogTitle,
  DialogContent,
  DialogActions,
  TextField,
} from "@material-ui/core";
import { Plus, Trash2, Code, Save, X } from "lucide-react";
import { v4 as uuidv4 } from "uuid";
import { toast } from "react-toastify";
import toastError from "../../errors/toastError";
import { listDocs, upsertDoc, deleteDoc } from "../../services/verticeStationApi";
import { collectionColor, withAlpha, formatDate, ExpandableText } from "./stationUtils";

const LONG_TEXT_KEYS = ["marca", "notas", "descricao", "resumo", "analise", "ensinamentos", "entrega"];
const HIDE_KEYS = ["id"];

/** Renderizador genérico de campos: usado quando não há um card especializado. */
function GenericFields({ data }) {
  const entries = Object.entries(data || {}).filter(
    ([k, v]) => !HIDE_KEYS.includes(k) && v !== "" && v !== null && v !== undefined
  );
  return (
    <Box>
      {entries.map(([k, v]) => {
        if (LONG_TEXT_KEYS.includes(k) && typeof v === "string") {
          return (
            <Box key={k} mb={1}>
              <Typography variant="caption" color="textSecondary" style={{ textTransform: "uppercase" }}>
                {k}
              </Typography>
              <ExpandableText text={v} />
            </Box>
          );
        }
        if (Array.isArray(v)) {
          return (
            <Box key={k} mb={1}>
              <Typography variant="caption" color="textSecondary" style={{ textTransform: "uppercase" }}>
                {k}
              </Typography>
              <Box display="flex" flexWrap="wrap" style={{ gap: 4 }}>
                {v.map((item, i) => (
                  <Chip key={i} label={typeof item === "string" ? item : JSON.stringify(item)} size="small" />
                ))}
              </Box>
            </Box>
          );
        }
        if (typeof v === "object") {
          return (
            <Box key={k} mb={1}>
              <Typography variant="caption" color="textSecondary" style={{ textTransform: "uppercase" }}>
                {k}
              </Typography>
              <Typography variant="body2" style={{ whiteSpace: "pre-wrap", fontFamily: "monospace", fontSize: 12 }}>
                {JSON.stringify(v, null, 2)}
              </Typography>
            </Box>
          );
        }
        return (
          <Box key={k} mb={0.5} display="flex" style={{ gap: 6 }}>
            <Typography variant="body2" color="textSecondary" style={{ minWidth: 110, textTransform: "capitalize" }}>
              {k}:
            </Typography>
            <Typography variant="body2">{String(v)}</Typography>
          </Box>
        );
      })}
    </Box>
  );
}

/**
 * Painel "bonito" de uma coleção: grid de cards coloridos (em vez de lista
 * crua com JSON). Aceita um `renderCard(doc)` para um layout especializado;
 * sem isso, usa o renderizador genérico de campos. Sempre mantém um botão
 * "editar JSON" para ajuste avançado, e criar/excluir.
 */
export default function SmartCollectionPanel({ collection, title, renderCard, emptyLabel }) {
  const color = collectionColor(collection);
  const [docs, setDocs] = useState([]);
  const [loading, setLoading] = useState(false);
  const [jsonDialog, setJsonDialog] = useState(null); // { docId, text }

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
  }, [reload]);

  const handleNew = () => {
    setJsonDialog({ docId: uuidv4(), text: "{\n  \n}", isNew: true });
  };

  const openJsonEditor = (doc) => {
    setJsonDialog({ docId: doc.docId, text: JSON.stringify(doc.data, null, 2) });
  };

  const handleSaveJson = async () => {
    let parsed;
    try {
      parsed = JSON.parse(jsonDialog.text || "{}");
    } catch {
      toast.error("JSON inválido — confira a sintaxe antes de salvar.");
      return;
    }
    try {
      await upsertDoc(collection, jsonDialog.docId, parsed);
      toast.success("Salvo.");
      setJsonDialog(null);
      reload();
    } catch (err) {
      toastError(err);
    }
  };

  const handleDelete = async (docId) => {
    try {
      await deleteDoc(collection, docId);
      toast.success("Excluído.");
      reload();
    } catch (err) {
      toastError(err);
    }
  };

  return (
    <Box p={2}>
      <Box display="flex" justifyContent="space-between" alignItems="center" mb={2}>
        <Typography variant="subtitle1" style={{ color, fontWeight: 600 }}>
          {title}
        </Typography>
        <Button size="small" variant="outlined" startIcon={<Plus size={16} />} onClick={handleNew}>
          Novo
        </Button>
      </Box>

      <Grid container spacing={2}>
        {docs.map((doc) => (
          <Grid item xs={12} sm={6} md={4} key={doc.docId}>
            <Paper
              variant="outlined"
              style={{
                padding: 14,
                height: "100%",
                borderTop: `3px solid ${color}`,
                background: withAlpha(color, 0.03),
                position: "relative",
              }}
            >
              <Box display="flex" justifyContent="flex-end" style={{ gap: 2 }} mb={0.5}>
                <IconButton size="small" onClick={() => openJsonEditor(doc)} title="Editar (JSON)">
                  <Code size={15} />
                </IconButton>
                <IconButton size="small" onClick={() => handleDelete(doc.docId)} title="Excluir">
                  <Trash2 size={15} />
                </IconButton>
              </Box>
              {renderCard ? (
                renderCard(doc)
              ) : (
                <>
                  <Typography variant="subtitle2" gutterBottom>
                    {doc.data?.nome || doc.data?.titulo || doc.data?.name || doc.docId}
                  </Typography>
                  <GenericFields data={doc.data} />
                </>
              )}
              {doc.updatedAt && (
                <Typography variant="caption" color="textSecondary" style={{ display: "block", marginTop: 8 }}>
                  atualizado em {formatDate(doc.updatedAt)}
                </Typography>
              )}
            </Paper>
          </Grid>
        ))}
        {!loading && docs.length === 0 && (
          <Grid item xs={12}>
            <Box p={3} textAlign="center">
              <Typography variant="body2" color="textSecondary">
                {emptyLabel || "Nenhum item ainda."}
              </Typography>
            </Box>
          </Grid>
        )}
      </Grid>

      <Dialog open={!!jsonDialog} onClose={() => setJsonDialog(null)} maxWidth="sm" fullWidth>
        <DialogTitle>
          Editar item (JSON)
          <IconButton
            size="small"
            onClick={() => setJsonDialog(null)}
            style={{ position: "absolute", right: 8, top: 8 }}
          >
            <X size={16} />
          </IconButton>
        </DialogTitle>
        <DialogContent>
          <TextField
            multiline
            fullWidth
            minRows={16}
            variant="outlined"
            value={jsonDialog?.text || ""}
            onChange={(e) => setJsonDialog((d) => ({ ...d, text: e.target.value }))}
            InputProps={{ style: { fontFamily: "monospace", fontSize: 13 } }}
          />
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setJsonDialog(null)}>Cancelar</Button>
          <Button variant="contained" color="primary" startIcon={<Save size={16} />} onClick={handleSaveJson}>
            Salvar
          </Button>
        </DialogActions>
      </Dialog>
    </Box>
  );
}

export { GenericFields };
