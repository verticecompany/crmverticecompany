import React, { useEffect, useState } from "react";
import {
  Box,
  Button,
  Checkbox,
  Paper,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableRow,
  Typography
} from "@material-ui/core";
import conversasProService from "../../services/conversasProService";
import { toast } from "react-toastify";

const ROLES = [
  { key: "admin", label: "Administrador" },
  { key: "supervisor", label: "Supervisor / Gerente" },
  { key: "user", label: "Atendente" }
];

const ACTIONS = [
  { key: "view", label: "Painel & Kanban" },
  { key: "supervise", label: "Supervisão & Chamadas" },
  { key: "manageSla", label: "Gerenciar SLA" },
  { key: "manageSurveys", label: "Gerenciar Pesquisas" },
  { key: "exportHistory", label: "Exportar Histórico" },
  { key: "managePresence", label: "Alterar Presença" }
];

export default function ConversasGovernanceTab() {
  const [permissions, setPermissions] = useState({});
  const [logs, setLogs] = useState([]);
  const [saving, setSaving] = useState(false);

  const loadData = async () => {
    try {
      const [perms, audit] = await Promise.all([
        conversasProService.getPermissions(),
        conversasProService.getAuditLogs()
      ]);
      setPermissions(perms || {});
      setLogs(Array.isArray(audit) ? audit : []);
    } catch (err) {
      toast.error(err?.response?.data?.message || "Erro ao carregar permissões.");
    }
  };

  useEffect(() => {
    loadData();
  }, []);

  const togglePerm = (role, action) => {
    setPermissions((prev) => ({
      ...prev,
      [role]: { ...(prev[role] || {}), [action]: !prev?.[role]?.[action] }
    }));
  };

  const handleSave = async () => {
    setSaving(true);
    try {
      const saved = await conversasProService.updatePermissions(permissions);
      setPermissions(saved);
      toast.success("Permissões de Conversas Pro atualizadas!");
      loadData();
    } catch (err) {
      toast.error(err?.response?.data?.message || "Erro ao salvar permissões.");
    } finally {
      setSaving(false);
    }
  };

  return (
    <Box p={2} display="flex" flexDirection="column" gridGap={18}>
      <Paper variant="outlined" style={{ padding: 16, borderRadius: 12 }}>
        <Box display="flex" justifyContent="space-between" alignItems="center" mb={2}>
          <Typography variant="h6" style={{ fontWeight: 700 }}>
            Permissões por Papel — Conversas Pro & Supervisão
          </Typography>
          <Button variant="contained" color="primary" onClick={handleSave} disabled={saving}>
            {saving ? "Salvando..." : "Salvar Permissões"}
          </Button>
        </Box>
        <TableContainer>
          <Table size="small">
            <TableHead>
              <TableRow>
                <TableCell>Papel</TableCell>
                {ACTIONS.map((a) => (
                  <TableCell key={a.key} align="center">{a.label}</TableCell>
                ))}
              </TableRow>
            </TableHead>
            <TableBody>
              {ROLES.map((r) => (
                <TableRow key={r.key}>
                  <TableCell style={{ fontWeight: 600 }}>{r.label}</TableCell>
                  {ACTIONS.map((a) => (
                    <TableCell key={a.key} align="center">
                      <Checkbox
                        size="small"
                        color="primary"
                        disabled={r.key === "admin"}
                        checked={r.key === "admin" ? true : Boolean(permissions?.[r.key]?.[a.key])}
                        onChange={() => togglePerm(r.key, a.key)}
                      />
                    </TableCell>
                  ))}
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </TableContainer>
      </Paper>

      <Paper variant="outlined" style={{ padding: 16, borderRadius: 12 }}>
        <Typography variant="h6" style={{ fontWeight: 700, marginBottom: 10 }}>
          Logs de Auditoria Operacional
        </Typography>
        <TableContainer>
          <Table size="small">
            <TableHead>
              <TableRow>
                <TableCell>Data/Hora</TableCell>
                <TableCell>Ação</TableCell>
                <TableCell>Entidade</TableCell>
                <TableCell>ID</TableCell>
                <TableCell>Detalhes</TableCell>
              </TableRow>
            </TableHead>
            <TableBody>
              {logs.length === 0 ? (
                <TableRow><TableCell colSpan={5} align="center">Nenhum log registrado.</TableCell></TableRow>
              ) : (
                logs.map((l, idx) => (
                  <TableRow key={`${l.ts}-${idx}`}>
                    <TableCell>{l.ts ? new Date(l.ts).toLocaleString("pt-BR") : "—"}</TableCell>
                    <TableCell>{l.action}</TableCell>
                    <TableCell>{l.entity}</TableCell>
                    <TableCell>{l.entityId || "—"}</TableCell>
                    <TableCell><code style={{ fontSize: 11 }}>{l.details ? JSON.stringify(l.details) : "{}"}</code></TableCell>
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
