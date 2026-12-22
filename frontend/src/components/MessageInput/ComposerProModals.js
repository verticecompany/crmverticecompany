import React, { useEffect, useState } from "react";
import {
  Box,
  Button,
  Chip,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  Grid,
  MenuItem,
  Select,
  TextField,
  Typography
} from "@material-ui/core";
import conversasProService from "../../services/conversasProService";
import api from "../../services/api";
import { toast } from "react-toastify";

export function LocationComposerDialog({ open, ticketId, onClose }) {
  const [form, setForm] = useState({
    latitude: "",
    longitude: "",
    name: "",
    address: ""
  });
  const [sending, setSending] = useState(false);

  const handleUseBrowserGps = () => {
    if (!navigator.geolocation) {
      toast.error("Geolocalização não suportada neste navegador.");
      return;
    }
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setForm((p) => ({
          ...p,
          latitude: String(pos.coords.latitude),
          longitude: String(pos.coords.longitude)
        }));
      },
      () => toast.error("Não foi possível obter localização do navegador.")
    );
  };

  const handleSend = async () => {
    setSending(true);
    try {
      await conversasProService.sendComposerLocation(ticketId, form);
      toast.success("Localização enviada com sucesso!");
      setForm({ latitude: "", longitude: "", name: "", address: "" });
      onClose();
    } catch (err) {
      toast.error(err?.response?.data?.message || "Erro ao enviar localização.");
    } finally {
      setSending(false);
    }
  };

  return (
    <Dialog open={open} onClose={onClose} maxWidth="xs" fullWidth>
      <DialogTitle>Enviar Localização</DialogTitle>
      <DialogContent dividers>
        <Grid container spacing={2}>
          <Grid item xs={12}>
            <Button size="small" variant="outlined" color="primary" onClick={handleUseBrowserGps}>
              Capturar GPS atual
            </Button>
          </Grid>
          <Grid item xs={6}>
            <TextField
              label="Latitude *"
              fullWidth
              size="small"
              variant="outlined"
              value={form.latitude}
              onChange={(e) => setForm({ ...form, latitude: e.target.value })}
            />
          </Grid>
          <Grid item xs={6}>
            <TextField
              label="Longitude *"
              fullWidth
              size="small"
              variant="outlined"
              value={form.longitude}
              onChange={(e) => setForm({ ...form, longitude: e.target.value })}
            />
          </Grid>
          <Grid item xs={12}>
            <TextField
              label="Nome do local (opcional)"
              fullWidth
              size="small"
              variant="outlined"
              value={form.name}
              onChange={(e) => setForm({ ...form, name: e.target.value })}
            />
          </Grid>
          <Grid item xs={12}>
            <TextField
              label="Endereço (opcional)"
              fullWidth
              size="small"
              variant="outlined"
              value={form.address}
              onChange={(e) => setForm({ ...form, address: e.target.value })}
            />
          </Grid>
        </Grid>
      </DialogContent>
      <DialogActions>
        <Button onClick={onClose}>Cancelar</Button>
        <Button variant="contained" color="primary" onClick={handleSend} disabled={sending}>
          {sending ? "Enviando..." : "Enviar Localização"}
        </Button>
      </DialogActions>
    </Dialog>
  );
}

export function MentionNoteComposerDialog({ open, ticketId, onClose }) {
  const [users, setUsers] = useState([]);
  const [mentionedUserIds, setMentionedUserIds] = useState([]);
  const [note, setNote] = useState("");
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!open) return;
    api
      .get("/users/list")
      .then(({ data }) => setUsers(Array.isArray(data) ? data : []))
      .catch(() => setUsers([]));
  }, [open]);

  const handleSave = async () => {
    if (!note.trim()) return;
    setSaving(true);
    try {
      await conversasProService.createMentionNote(ticketId, { note, mentionedUserIds });
      toast.success("Nota interna com menção salva e notificada!");
      setNote("");
      setMentionedUserIds([]);
      onClose();
    } catch (err) {
      toast.error(err?.response?.data?.message || "Erro ao salvar nota interna.");
    } finally {
      setSaving(false);
    }
  };

  return (
    <Dialog open={open} onClose={onClose} maxWidth="sm" fullWidth>
      <DialogTitle>Nota Interna com Menção (@)</DialogTitle>
      <DialogContent dividers>
        <Box display="flex" flexDirection="column" gridGap={14}>
          <Box>
            <Typography variant="caption" color="textSecondary">Mencionar colegas da equipe</Typography>
            <Select
              multiple
              fullWidth
              variant="outlined"
              margin="dense"
              value={mentionedUserIds}
              onChange={(e) => setMentionedUserIds(e.target.value)}
              renderValue={(selected) => (
                <Box display="flex" flexWrap="wrap" gridGap={4}>
                  {selected.map((id) => {
                    const u = users.find((x) => Number(x.id) === Number(id));
                    return <Chip key={id} size="small" label={`@${u ? u.name : id}`} />;
                  })}
                </Box>
              )}
            >
              {users.map((u) => (
                <MenuItem key={u.id} value={u.id}>@{u.name}</MenuItem>
              ))}
            </Select>
          </Box>
          <TextField
            label="Nota interna *"
            fullWidth
            multiline
            rows={3}
            variant="outlined"
            size="small"
            value={note}
            onChange={(e) => setNote(e.target.value)}
          />
        </Box>
      </DialogContent>
      <DialogActions>
        <Button onClick={onClose}>Cancelar</Button>
        <Button variant="contained" color="primary" onClick={handleSave} disabled={saving || !note.trim()}>
          {saving ? "Salvando..." : "Enviar Nota"}
        </Button>
      </DialogActions>
    </Dialog>
  );
}
