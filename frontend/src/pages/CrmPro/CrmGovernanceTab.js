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
import crmProService from "../../services/crmProService";
import { toast } from "react-toastify";

const ROLES = [
  { key: "admin", label: "Administrador" },
  { key: "supervisor", label: "Supervisor / Gerente" },
  { key: "user", label: "Vendedor / Atendente" }
];

const ACTIONS = [
  { key: "view", label: "Visualizar" },
  { key: "manageProducts", label: "Produtos" },
  { key: "manageCadences", label: "Cadências" },
  { key: "manageRecovery", label: "Recuperação" },
  { key: "manageDocuments", label: "Documentos" },
  { key: "manageBaseCleanup", label: "Limpeza Base" },
  { key: "manageReports", label: "Relatórios" },
  { key: "manageAutomations", label: "Automações" }
];

export default function CrmGovernanceTab() {
  const [permissions, setPermissions] = useState({});
  const [logs, setLogs] = useState([]);
  const [saving, setSaving] = useState(false);

  const loadData = async () => {
    try {
      const [p, l] = await Promise.all([
        crmProService.getPermissions(),
        crmProService.getAuditLogs()
      ]);
      setPermissions(p || {});
      setLogs(Array.isArray(l) ? l : []);
    } catch (err) {
      toast.error(err?.response?.data?.message || "Erro ao carregar governança.");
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
      const saved = await crmProService.updatePermissions(permissions);
      setPermissions(saved);
      toast.success("Permissões do CRM Pro atualizadas!");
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
            Permissões por Papel — CRM Pro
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
                {ACTIONS.map((a) => (<TableCell key={a.key} align="center">{a.label}</TableCell>))}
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
        <Typography variant="h6" style={{ fontWeight: 700, marginBottom: 10 }}>Logs de Auditoria CRM Pro</Typography>
        <TableContainer>
          <Table size="small">
            <TableHead>
              <TableRow><TableCell>Data/Hora</TableCell><TableCell>Ação</TableCell><TableCell>Entidade</TableCell><TableCell>ID</TableCell><TableCell>Detalhes</TableCell></TableRow>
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
