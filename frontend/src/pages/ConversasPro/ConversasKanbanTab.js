import React, { useEffect, useState } from "react";
import { useHistory } from "react-router-dom";
import {
  Box,
  Button,
  Checkbox,
  Chip,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  FormControlLabel,
  IconButton,
  MenuItem,
  Paper,
  TextField,
  Typography
} from "@material-ui/core";
import { DragDropContext, Droppable, Draggable } from "react-beautiful-dnd";
import { ArrowDown, ArrowUp, Settings } from "lucide-react";
import conversasProService from "../../services/conversasProService";
import { toast } from "react-toastify";

export default function ConversasKanbanTab() {
  const history = useHistory();
  const [groupBy, setGroupBy] = useState("status");
  const [board, setBoard] = useState({ lanes: [], columns: [] });
  const [configOpen, setConfigOpen] = useState(false);
  const [editableCols, setEditableCols] = useState([]);

  const loadBoard = async (gb = groupBy) => {
    try {
      const data = await conversasProService.getKanbanBoard(gb);
      setBoard(data || { lanes: [], columns: [] });
      setEditableCols(Array.isArray(data?.columns) ? data.columns : []);
    } catch (err) {
      toast.error(err?.response?.data?.message || "Erro ao carregar Kanban de conversas.");
    }
  };

  useEffect(() => {
    loadBoard(groupBy);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [groupBy]);

  const onDragEnd = async (result) => {
    if (!result.destination) return;
    const { draggableId, source, destination } = result;
    if (source.droppableId === destination.droppableId) return;

    const ticketId = Number(String(draggableId).replace("t_", ""));
    try {
      await conversasProService.moveKanbanCard(ticketId, {
        groupBy,
        targetKey: destination.droppableId
      });
      toast.success("Conversa movida com sucesso!");
      loadBoard(groupBy);
    } catch (err) {
      toast.error("Erro ao mover conversa no Kanban.");
    }
  };

  const moveCol = (idx, dir) => {
    const target = idx + dir;
    if (target < 0 || target >= editableCols.length) return;
    const next = [...editableCols];
    const [item] = next.splice(idx, 1);
    next.splice(target, 0, item);
    setEditableCols(next);
  };

  const handleSaveConfig = async () => {
    try {
      await conversasProService.saveKanbanConfig({
        groupBy,
        columns: editableCols
      });
      toast.success("Colunas do Kanban personalizadas!");
      setConfigOpen(false);
      loadBoard(groupBy);
    } catch {
      toast.error("Erro ao salvar configuração do Kanban.");
    }
  };

  return (
    <Box p={2}>
      <Box display="flex" justifyContent="space-between" alignItems="center" mb={2} flexWrap="wrap" gridGap={12}>
        <Box display="flex" alignItems="center" gridGap={10}>
          <Typography variant="h6" style={{ fontWeight: 700 }}>
            Kanban de Conversas Personalizável
          </Typography>
          <TextField
            select
            size="small"
            variant="outlined"
            label="Agrupar por"
            value={groupBy}
            onChange={(e) => setGroupBy(e.target.value)}
            style={{ width: 200 }}
          >
            <MenuItem value="status">Status do Atendimento</MenuItem>
            <MenuItem value="queue">Departamento / Fila</MenuItem>
            <MenuItem value="tag">Etiquetas</MenuItem>
          </TextField>
        </Box>
        <Button startIcon={<Settings size={15} />} variant="outlined" onClick={() => setConfigOpen(true)}>
          Personalizar Colunas
        </Button>
      </Box>

      <DragDropContext onDragEnd={onDragEnd}>
        <Box display="flex" gridGap={14} style={{ overflowX: "auto", paddingBottom: 12 }}>
          {(board?.lanes || []).map((lane) => (
            <Paper
              key={lane.key}
              variant="outlined"
              style={{
                minWidth: 290,
                maxWidth: 320,
                flex: "0 0 auto",
                borderRadius: 12,
                padding: 12,
                backgroundColor: "rgba(15, 23, 42, 0.02)"
              }}
            >
              <Box display="flex" justifyContent="space-between" alignItems="center" mb={1.5}>
                <Typography variant="subtitle2" style={{ fontWeight: 700, color: lane.color }}>
                  {lane.label}
                </Typography>
                <Chip size="small" label={(lane.items || []).length} />
              </Box>
              <Droppable droppableId={String(lane.key)}>
                {(provided) => (
                  <Box
                    ref={provided.innerRef}
                    {...provided.droppableProps}
                    display="flex"
                    flexDirection="column"
                    gridGap={10}
                    style={{ minHeight: 360 }}
                  >
                    {(lane.items || []).map((item, idx) => (
                      <Draggable key={item.id} draggableId={`t_${item.id}`} index={idx}>
                        {(dragProvided) => (
                          <Paper
                            ref={dragProvided.innerRef}
                            {...dragProvided.draggableProps}
                            {...dragProvided.dragHandleProps}
                            variant="outlined"
                            style={{
                              padding: 10,
                              borderRadius: 10,
                              cursor: "grab",
                              ...dragProvided.draggableProps.style
                            }}
                            onClick={() => history.push(`/tickets/${item.id}`)}
                          >
                            <Typography variant="body2" style={{ fontWeight: 700 }}>
                              {item.contact?.name || "Sem nome"}
                            </Typography>
                            <Typography variant="caption" color="textSecondary" style={{ display: "block" }}>
                              {item.protocol || `#${item.id}`} • {item.queue?.name || "Sem fila"}
                            </Typography>
                            <Typography variant="caption" style={{ display: "block", marginTop: 4 }} noWrap>
                              {item.lastMessage || "Sem mensagens"}
                            </Typography>
                            <Box display="flex" justifyContent="space-between" alignItems="center" mt={1}>
                              <Typography variant="caption" color="textSecondary">
                                {item.user?.name || "Sem atendente"}
                              </Typography>
                              {item.sentiment && (
                                <Chip size="small" label={item.sentiment} style={{ height: 18, fontSize: 10 }} />
                              )}
                            </Box>
                          </Paper>
                        )}
                      </Draggable>
                    ))}
                    {provided.placeholder}
                  </Box>
                )}
              </Droppable>
            </Paper>
          ))}
        </Box>
      </DragDropContext>

      <Dialog open={configOpen} onClose={() => setConfigOpen(false)} maxWidth="sm" fullWidth>
        <DialogTitle>Personalizar Colunas do Kanban</DialogTitle>
        <DialogContent dividers>
          <Box display="flex" flexDirection="column" gridGap={10}>
            {editableCols.map((col, idx) => (
              <Paper key={col.key} variant="outlined" style={{ padding: 10, display: "flex", alignItems: "center", justifyContent: "space-between" }}>
                <FormControlLabel
                  control={
                    <Checkbox
                      size="small"
                      color="primary"
                      checked={col.visible !== false}
                      onChange={(e) => {
                        const next = [...editableCols];
                        next[idx] = { ...next[idx], visible: e.target.checked };
                        setEditableCols(next);
                      }}
                    />
                  }
                  label={col.label}
                />
                <Box>
                  <IconButton size="small" onClick={() => moveCol(idx, -1)} disabled={idx === 0}>
                    <ArrowUp size={15} />
                  </IconButton>
                  <IconButton size="small" onClick={() => moveCol(idx, 1)} disabled={idx === editableCols.length - 1}>
                    <ArrowDown size={15} />
                  </IconButton>
                </Box>
              </Paper>
            ))}
          </Box>
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setConfigOpen(false)}>Cancelar</Button>
          <Button variant="contained" color="primary" onClick={handleSaveConfig}>Salvar Colunas</Button>
        </DialogActions>
      </Dialog>
    </Box>
  );
}
