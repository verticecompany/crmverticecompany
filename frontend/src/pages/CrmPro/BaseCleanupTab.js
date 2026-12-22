import React, { useEffect, useState } from "react";
import {
  Box,
  Button,
  Checkbox,
  Chip,
  Paper,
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
import crmProService from "../../services/crmProService";
import { toast } from "react-toastify";

export default function BaseCleanupTab() {
  const [inactiveDays, setInactiveDays] = useState(60);
  const [preview, setPreview] = useState(null);
  const [tab, setTab] = useState(0);
  const [selectedIds, setSelectedIds] = useState([]);

  const loadPreview = async () => {
    try {
      const data = await crmProService.previewBaseCleanup(inactiveDays);
      setPreview(data);
      setSelectedIds([]);
    } catch (err) {
      toast.error(err?.response?.data?.message || "Erro ao analisar base.");
    }
  };

  useEffect(() => {
    loadPreview();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const currentList =
    tab === 0
      ? preview?.duplicates || []
      : tab === 1
      ? preview?.invalid || []
      : preview?.inactive || [];

  const toggleId = (id) => {
    setSelectedIds((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]));
  };

  const toggleAll = () => {
    if (selectedIds.length === currentList.length) setSelectedIds([]);
    else setSelectedIds(currentList.map((r) => r.id));
  };

  const handleCleanup = async (mode) => {
    if (selectedIds.length === 0) return;
    if (mode === "delete" && !window.confirm(`Excluir permanentemente ${selectedIds.length} contato(s)?`)) {
      return;
    }
    try {
      const res = await crmProService.executeBaseCleanup({ contactIds: selectedIds, mode });
      toast.success(`${res.affected} registros ${mode === "delete" ? "excluídos" : "arquivados"}!`);
      loadPreview();
    } catch (err) {
      toast.error(err?.response?.data?.message || "Erro na limpeza de base.");
    }
  };

  return (
    <Box p={2} display="flex" flexDirection="column" gridGap={16}>
      <Paper variant="outlined" style={{ padding: 16, borderRadius: 12 }}>
        <Box display="flex" justifyContent="space-between" alignItems="center" flexWrap="wrap" gridGap={12}>
          <Box>
            <Typography variant="h6" style={{ fontWeight: 700 }}>
              Limpeza de Base (Com Prévia Auditável)
            </Typography>
            <Typography variant="body2" color="textSecondary">
              Identifique duplicados, números inválidos/grupos e contatos sem interação há X dias antes de arquivar ou excluir.
            </Typography>
          </Box>
          <Box display="flex" gridGap={8} alignItems="center">
            <TextField
              type="number"
              label="Sem contato há (dias)"
              size="small"
              variant="outlined"
              style={{ width: 170 }}
              value={inactiveDays}
              onChange={(e) => setInactiveDays(Number(e.target.value || 60))}
            />
            <Button variant="contained" color="primary" onClick={loadPreview}>
              Gerar Prévia ({preview?.totalScanned ?? 0} analisados)
            </Button>
          </Box>
        </Box>
      </Paper>

      <Paper variant="outlined" style={{ padding: 16, borderRadius: 12 }}>
        <Box display="flex" justifyContent="space-between" alignItems="center" flexWrap="wrap" gridGap={10} mb={1}>
          <Tabs value={tab} onChange={(_, v) => { setTab(v); setSelectedIds([]); }} indicatorColor="primary" textColor="primary">
            <Tab label={`Duplicados (${preview?.duplicatesCount ?? 0})`} />
            <Tab label={`Inválidos (${preview?.invalidCount ?? 0})`} />
            <Tab label={`Sem contato há ${inactiveDays}d (${preview?.inactiveCount ?? 0})`} />
          </Tabs>

          <Box display="flex" gridGap={8}>
            <Button size="small" variant="outlined" disabled={selectedIds.length === 0} onClick={() => handleCleanup("archive")}>
              Arquivar Selecionados ({selectedIds.length})
            </Button>
            <Button size="small" variant="contained" color="secondary" disabled={selectedIds.length === 0} onClick={() => handleCleanup("delete")}>
              Excluir Selecionados ({selectedIds.length})
            </Button>
          </Box>
        </Box>

        <TableContainer>
          <Table size="small">
            <TableHead>
              <TableRow>
                <TableCell padding="checkbox">
                  <Checkbox
                    size="small"
                    checked={currentList.length > 0 && selectedIds.length === currentList.length}
                    onChange={toggleAll}
                  />
                </TableCell>
                <TableCell>ID</TableCell>
                <TableCell>Nome</TableCell>
                <TableCell>Telefone</TableCell>
                <TableCell>E-mail</TableCell>
                <TableCell>Motivo / Detalhe</TableCell>
              </TableRow>
            </TableHead>
            <TableBody>
              {currentList.length === 0 ? (
                <TableRow><TableCell colSpan={6} align="center">Nenhum registro encontrado nesta categoria.</TableCell></TableRow>
              ) : (
                currentList.map((row) => (
                  <TableRow key={row.id}>
                    <TableCell padding="checkbox">
                      <Checkbox size="small" checked={selectedIds.includes(row.id)} onChange={() => toggleId(row.id)} />
                    </TableCell>
                    <TableCell>#{row.id}</TableCell>
                    <TableCell>{row.name || "—"}</TableCell>
                    <TableCell>{row.number || "—"}</TableCell>
                    <TableCell>{row.email || "—"}</TableCell>
                    <TableCell>
                      <Chip
                        size="small"
                        label={
                          row.duplicateOfId
                            ? `Duplicado de #${row.duplicateOfId} (${row.matchBy})`
                            : row.reason || `Inativo desde ${new Date(row.updatedAt).toLocaleDateString("pt-BR")}`
                        }
                      />
                    </TableCell>
                  </TableRow>
                ))
              )}
            </TableBody>
          </Table>
        </TableContainer>
      </Paper>
    </Box>
  );
}
