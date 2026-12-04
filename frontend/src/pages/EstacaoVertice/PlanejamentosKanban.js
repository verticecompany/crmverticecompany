import React, { useEffect, useState, useCallback } from "react";
import {
  Box,
  Dialog,
  DialogTitle,
  DialogContent,
  DialogActions,
  TextField,
  Button,
  Typography,
  IconButton,
} from "@material-ui/core";
import { X } from "lucide-react";
import { toast } from "react-toastify";
import toastError from "../../errors/toastError";
import ProjectKanbanBoard from "../../components/ProjectKanbanBoard";
import { listDocs, upsertDoc, deleteDoc } from "../../services/verticeStationApi";
import { GenericFields } from "./SmartCollectionPanel";

const COLUMNS = [
  { id: "backlog", title: "Planejando", color: "#6b7280" },
  { id: "pending", title: "Aguardando aprovação", color: "#F59E0B" },
  { id: "in_progress", title: "Em produção", color: "#2563eb" },
  { id: "completed", title: "Publicado", color: "#10B981" },
];

function docToProject(doc) {
  const d = doc.data || {};
  const excerpt =
    (d.objetivo || d.entrega || "").toString().slice(0, 140) || "Sem descrição ainda.";
  return {
    id: doc.docId,
    name: d.titulo || d.cliente || doc.docId,
    description: excerpt,
    status: d.status || "backlog",
    createdAt: d.criadoEm || doc.createdAt,
    _doc: doc,
  };
}

export default function PlanejamentosKanban() {
  const [projects, setProjects] = useState([]);
  const [newDialog, setNewDialog] = useState(null); // { columnId, cliente, titulo }
  const [detail, setDetail] = useState(null); // selected project

  const reload = useCallback(async () => {
    try {
      const docs = await listDocs("planejamentos");
      setProjects(docs.map(docToProject));
    } catch (err) {
      toastError(err);
    }
  }, []);

  useEffect(() => {
    reload();
  }, [reload]);

  const handleMove = async (docId, _from, toColumnId) => {
    const project = projects.find((p) => p.id === docId);
    if (!project) return;
    setProjects((prev) => prev.map((p) => (p.id === docId ? { ...p, status: toColumnId } : p)));
    try {
      await upsertDoc("planejamentos", docId, { ...project._doc.data, status: toColumnId });
    } catch (err) {
      toastError(err);
      reload();
    }
  };

  const handleAdd = (columnId) => {
    setNewDialog({ columnId, cliente: "", titulo: "" });
  };

  const handleCreate = async () => {
    if (!newDialog.titulo && !newDialog.cliente) {
      toast.error("Informe ao menos o título ou o cliente.");
      return;
    }
    try {
      const docId =
        (typeof crypto !== "undefined" && crypto.randomUUID && crypto.randomUUID()) ||
        `${Date.now()}-${Math.random().toString(16).slice(2)}`;
      await upsertDoc("planejamentos", docId, {
        cliente: newDialog.cliente,
        titulo: newDialog.titulo,
        status: newDialog.columnId,
        criadoEm: new Date().toISOString(),
      });
      toast.success("Planejamento criado.");
      setNewDialog(null);
      reload();
    } catch (err) {
      toastError(err);
    }
  };

  const handleDelete = async (project) => {
    try {
      await deleteDoc("planejamentos", project.id);
      toast.success("Excluído.");
      reload();
    } catch (err) {
      toastError(err);
    }
  };

  return (
    <Box style={{ height: "calc(100vh - 220px)" }}>
      <ProjectKanbanBoard
        projects={projects}
        columns={COLUMNS}
        onProjectClick={(p) => setDetail(p)}
        onAdd={handleAdd}
        onMove={handleMove}
        onDelete={handleDelete}
      />

      <Dialog open={!!newDialog} onClose={() => setNewDialog(null)} maxWidth="xs" fullWidth>
        <DialogTitle>Novo planejamento</DialogTitle>
        <DialogContent>
          <TextField
            label="Cliente"
            fullWidth
            margin="dense"
            value={newDialog?.cliente || ""}
            onChange={(e) => setNewDialog((d) => ({ ...d, cliente: e.target.value }))}
          />
          <TextField
            label="Título"
            fullWidth
            margin="dense"
            value={newDialog?.titulo || ""}
            onChange={(e) => setNewDialog((d) => ({ ...d, titulo: e.target.value }))}
          />
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setNewDialog(null)}>Cancelar</Button>
          <Button variant="contained" color="primary" onClick={handleCreate}>
            Criar
          </Button>
        </DialogActions>
      </Dialog>

      <Dialog open={!!detail} onClose={() => setDetail(null)} maxWidth="sm" fullWidth>
        <DialogTitle>
          {detail?.name}
          <IconButton size="small" onClick={() => setDetail(null)} style={{ position: "absolute", right: 8, top: 8 }}>
            <X size={16} />
          </IconButton>
        </DialogTitle>
        <DialogContent>
          {detail && (
            <>
              <Typography variant="caption" color="textSecondary">
                status: {COLUMNS.find((c) => c.id === detail.status)?.title || detail.status}
              </Typography>
              <Box mt={1}>
                <GenericFields data={detail._doc?.data} />
              </Box>
            </>
          )}
        </DialogContent>
      </Dialog>
    </Box>
  );
}
