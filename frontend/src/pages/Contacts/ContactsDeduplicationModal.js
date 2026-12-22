import React, { useEffect, useState } from "react";
import {
  Box,
  Button,
  Checkbox,
  CircularProgress,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  Divider,
  FormControlLabel,
  Paper,
  Radio,
  Typography,
} from "@material-ui/core";
import { toast } from "react-toastify";
import api from "../../services/api";
import toastError from "../../errors/toastError";

export default function ContactsDeduplicationModal({ open, onClose, onChanged }) {
  const [loading, setLoading] = useState(false);
  const [busyKey, setBusyKey] = useState(null);
  const [groups, setGroups] = useState([]);
  const [invalidItems, setInvalidItems] = useState([]);
  const [selectedPrimary, setSelectedPrimary] = useState({});
  const [selectedInvalidIds, setSelectedInvalidIds] = useState([]);

  const fetchReport = async () => {
    setLoading(true);
    try {
      const { data } = await api.get("/contacts/duplicates");
      const dups = Array.isArray(data?.duplicateGroups)
        ? data.duplicateGroups
        : Array.isArray(data?.duplicates)
          ? data.duplicates
          : [];
      const invalid = Array.isArray(data?.invalidContacts)
        ? data.invalidContacts
        : Array.isArray(data?.invalidGroupsOrIds)
          ? data.invalidGroupsOrIds
          : [];
      setGroups(dups);
      setInvalidItems(invalid);
      const defaults = {};
      dups.forEach((g) => {
        if (g?.contacts?.length) {
          defaults[g.key] = g.contacts[0].id;
        }
      });
      setSelectedPrimary(defaults);
      setSelectedInvalidIds(invalid.map((c) => c.id));
    } catch (err) {
      toastError(err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (open) {
      fetchReport();
    }
  }, [open]);

  const handleMergeGroup = async (group) => {
    const primaryContactId = Number(
      selectedPrimary[group.key] || group.contacts?.[0]?.id
    );
    const duplicateIds = (group.contacts || [])
      .map((c) => Number(c.id))
      .filter((id) => id && id !== primaryContactId);
    if (!primaryContactId || duplicateIds.length === 0) return;

    setBusyKey(group.key);
    try {
      await api.post("/contacts/merge", { primaryContactId, duplicateIds });
      toast.success("Contatos duplicados mesclados com sucesso.");
      await fetchReport();
      if (onChanged) onChanged();
    } catch (err) {
      toastError(err);
    } finally {
      setBusyKey(null);
    }
  };

  const handleDeleteInvalid = async () => {
    if (!selectedInvalidIds.length) return;
    setBusyKey("invalid-cleanup");
    try {
      await api.post("/contacts/bulk-delete", {
        contactIds: selectedInvalidIds,
      });
      toast.success(`${selectedInvalidIds.length} registro(s) inválido(s) removido(s).`);
      await fetchReport();
      if (onChanged) onChanged();
    } catch (err) {
      toastError(err);
    } finally {
      setBusyKey(null);
    }
  };

  return (
    <Dialog open={open} onClose={onClose} maxWidth="md" fullWidth>
      <DialogTitle>Deduplicação e Limpeza de Contatos</DialogTitle>
      <DialogContent dividers>
        {loading ? (
          <Box display="flex" justifyContent="center" py={4}>
            <CircularProgress size={28} />
          </Box>
        ) : (
          <Box display="flex" flexDirection="column" style={{ gap: 20 }}>
            <Box>
              <Typography variant="subtitle1" style={{ fontWeight: 600, marginBottom: 6 }}>
                Contatos duplicados por telefone ou e-mail ({groups.length})
              </Typography>
              {groups.length === 0 ? (
                <Typography variant="body2" color="textSecondary">
                  Nenhum contato duplicado encontrado.
                </Typography>
              ) : (
                <Box display="flex" flexDirection="column" style={{ gap: 12 }}>
                  {groups.map((group) => (
                    <Paper key={group.key} variant="outlined" style={{ padding: 12, borderRadius: 10 }}>
                      <Box display="flex" alignItems="center" justifyContent="space-between" mb={1}>
                        <Typography variant="caption" color="textSecondary">
                          Chave: {group.matchBy === "email" ? "E-mail" : "Telefone"} — {group.key}
                        </Typography>
                        <Button
                          size="small"
                          variant="contained"
                          color="primary"
                          disabled={busyKey === group.key}
                          onClick={() => handleMergeGroup(group)}
                          style={{ textTransform: "none" }}
                        >
                          {busyKey === group.key ? "Mesclando..." : "Mesclar grupo"}
                        </Button>
                      </Box>
                      {(group.contacts || []).map((c) => {
                        const isPrimary =
                          Number(selectedPrimary[group.key]) === Number(c.id);
                        return (
                          <Box
                            key={c.id}
                            display="flex"
                            alignItems="center"
                            justifyContent="space-between"
                            py={0.5}
                          >
                            <FormControlLabel
                              control={
                                <Radio
                                  size="small"
                                  checked={isPrimary}
                                  onChange={() =>
                                    setSelectedPrimary((prev) => ({
                                      ...prev,
                                      [group.key]: c.id,
                                    }))
                                  }
                                />
                              }
                              label={
                                <Typography variant="body2">
                                  <strong>#{c.id} {c.name || "Sem nome"}</strong>
                                  {c.number ? ` · ${c.number}` : ""}
                                  {c.email ? ` · ${c.email}` : ""}
                                </Typography>
                              }
                            />
                            <Typography variant="caption" color="textSecondary">
                              {isPrimary ? "Principal (mantido)" : "Será mesclado"}
                            </Typography>
                          </Box>
                        );
                      })}
                    </Paper>
                  ))}
                </Box>
              )}
            </Box>

            <Divider />

            <Box>
              <Box display="flex" alignItems="center" justifyContent="space-between" mb={1}>
                <Typography variant="subtitle1" style={{ fontWeight: 600 }}>
                  Grupos / IDs numéricos inválidos ({invalidItems.length})
                </Typography>
                {invalidItems.length > 0 && (
                  <Button
                    size="small"
                    variant="outlined"
                    color="secondary"
                    disabled={busyKey === "invalid-cleanup" || selectedInvalidIds.length === 0}
                    onClick={handleDeleteInvalid}
                    style={{ textTransform: "none" }}
                  >
                    {busyKey === "invalid-cleanup"
                      ? "Removendo..."
                      : `Remover selecionados (${selectedInvalidIds.length})`}
                  </Button>
                )}
              </Box>
              {invalidItems.length === 0 ? (
                <Typography variant="body2" color="textSecondary">
                  Nenhum grupo ou ID numérico inválido detectado.
                </Typography>
              ) : (
                <Box display="flex" flexDirection="column" style={{ gap: 4, maxHeight: 220, overflowY: "auto" }}>
                  {invalidItems.map((c) => {
                    const checked = selectedInvalidIds.includes(c.id);
                    return (
                      <FormControlLabel
                        key={c.id}
                        control={
                          <Checkbox
                            size="small"
                            checked={checked}
                            onChange={() =>
                              setSelectedInvalidIds((prev) =>
                                checked ? prev.filter((id) => id !== c.id) : [...prev, c.id]
                              )
                            }
                          />
                        }
                        label={
                          <Typography variant="body2">
                            #{c.id} {c.name || "Sem nome"} ({c.number || "sem número"})
                          </Typography>
                        }
                      />
                    );
                  })}
                </Box>
              )}
            </Box>
          </Box>
        )}
      </DialogContent>
      <DialogActions>
        <Button onClick={onClose} style={{ textTransform: "none" }}>
          Fechar
        </Button>
      </DialogActions>
    </Dialog>
  );
}
