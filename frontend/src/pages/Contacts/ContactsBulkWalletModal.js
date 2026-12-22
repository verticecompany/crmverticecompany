import React, { useEffect, useState } from "react";
import {
  Button,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  FormControl,
  InputLabel,
  MenuItem,
  Select,
  Typography,
} from "@material-ui/core";
import { toast } from "react-toastify";
import api from "../../services/api";
import toastError from "../../errors/toastError";

export default function ContactsBulkWalletModal({
  open,
  onClose,
  selectedContactIds,
  onDone,
}) {
  const [users, setUsers] = useState([]);
  const [walletId, setWalletId] = useState("");
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!open) return;
    let cancelled = false;
    (async () => {
      try {
        const { data } = await api.get("/users/");
        if (!cancelled) {
          setUsers(Array.isArray(data?.users) ? data.users : []);
        }
      } catch (err) {
        toastError(err);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [open]);

  const handleSubmit = async () => {
    if (!selectedContactIds?.length) return;
    setSaving(true);
    try {
      await api.post("/contacts/bulk-wallet", {
        contactIds: selectedContactIds,
        walletId: walletId === "none" || !walletId ? null : Number(walletId),
        replaceExisting: true,
      });
      toast.success(
        walletId && walletId !== "none"
          ? `Carteira atribuída a ${selectedContactIds.length} contato(s).`
          : `Carteira removida de ${selectedContactIds.length} contato(s).`
      );
      if (onDone) onDone();
      onClose();
    } catch (err) {
      toastError(err);
    } finally {
      setSaving(false);
    }
  };

  return (
    <Dialog open={open} onClose={onClose} maxWidth="xs" fullWidth>
      <DialogTitle>Atribuir Carteira em Massa</DialogTitle>
      <DialogContent>
        <Typography variant="body2" color="textSecondary" style={{ marginBottom: 14 }}>
          {selectedContactIds?.length || 0} contato(s) selecionado(s).
        </Typography>
        <FormControl fullWidth variant="outlined" size="small">
          <InputLabel id="bulk-wallet-select-label">Responsável (Carteira)</InputLabel>
          <Select
            labelId="bulk-wallet-select-label"
            label="Responsável (Carteira)"
            value={walletId}
            onChange={(e) => setWalletId(e.target.value)}
          >
            <MenuItem value="none">Remover carteira atual</MenuItem>
            {users.map((u) => (
              <MenuItem key={u.id} value={u.id}>
                {u.name} ({u.email})
              </MenuItem>
            ))}
          </Select>
        </FormControl>
      </DialogContent>
      <DialogActions>
        <Button onClick={onClose} style={{ textTransform: "none" }}>
          Cancelar
        </Button>
        <Button
          variant="contained"
          color="primary"
          disabled={saving || !walletId || !selectedContactIds?.length}
          onClick={handleSubmit}
          style={{ textTransform: "none" }}
        >
          {saving ? "Salvando..." : "Aplicar"}
        </Button>
      </DialogActions>
    </Dialog>
  );
}
