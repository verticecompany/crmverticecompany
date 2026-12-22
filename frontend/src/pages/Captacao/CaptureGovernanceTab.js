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
import captureService from "../../services/captureService";
import { toast } from "react-toastify";

const ROLES = [
  { key: "admin", label: "Administrador" },
  { key: "supervisor", label: "Supervisor / Gerente" },
  { key: "user", label: "Atendente / Usuário" }
];

const ACTIONS = [
  { key: "view", label: "Visualizar" },
  { key: "create", label: "Criar" },
  { key: "edit", label: "Editar" },
  { key: "delete", label: "Excluir" }
];

export default function CaptureGovernanceTab() {
  const [permissions, setPermissions] = useState({});
  const [logs, setLogs] = useState([]);
  const [saving, setSaving] = useState(false);

  const loadData = async () => {
    try {
      const [permData, auditData] = await Promise.all([
        captureService.getPermissions(),
        captureService.getAuditLogs()
      ]);
      setPermissions(permData || {});
      setLogs(Array.isArray(auditData) ? auditData : []);
    } catch (err) {
      toast.error(err?.response?.data?.message || "Erro ao carregar governança.");
    }
  };

  useEffect(() => {
    loadData();
  }, []);

  const togglePerm = (roleKey, actionKey) => {
    setPermissions((prev) => ({
      ...prev,
      [roleKey]: {
        ...(prev[roleKey] || {}),
        [actionKey]: !prev?.[roleKey]?.[actionKey]
      }
    }));
  };

  const handleSave = async () => {
    setSaving(true);
    try {
      const saved = await captureService.updatePermissions(permissions);
      setPermissions(saved);
      toast.success("Permissões de Captação salvas com sucesso.");
      loadData();
    } catch (err) {
      toast.error(err?.response?.data?.message || "Erro ao salvar permissões.");
    } finally {
      setSaving(false);
    }
  };

  return (
    <Box p={2} display="flex" flexDirection="column" gridGap={20}>
      <Paper variant="outlined" style={{ padding: 16, borderRadius: 12 }}>
        <Box display="flex" justifyContent="space-between" alignItems="center" mb={2}>
          <Box>
            <Typography variant="h6" style={{ fontWeight: 700 }}>
              Permissões por Papel — Módulo Captação
            </Typography>
            <Typography variant="body2" color="textSecondary">
              Controle quem pode visualizar, criar, editar e excluir formulários, integrações Meta, CAPI, links UTM e landing pages.
            </Typography>
          </Box>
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
              {ROLES.map((role) => (
                <TableRow key={role.key}>
                  <TableCell style={{ fontWeight: 600 }}>{role.label}</TableCell>
                  {ACTIONS.map((action) => (
                    <TableCell key={action.key} align="center">
                      <Checkbox
                        color="primary"
                        disabled={role.key === "admin"}
                        checked={role.key === "admin" ? true : Boolean(permissions?.[role.key]?.[action.key])}
                        onChange={() => togglePerm(role.key, action.key)}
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
        <Typography variant="h6" style={{ fontWeight: 700, marginBottom: 12 }}>
          Logs de Auditoria de Captação
        </Typography>
        <TableContainer>
          <Table size="small">
            <TableHead>
              <TableRow>
                <TableCell>Data/Hora</TableCell>
                <TableCell>Ação</TableCell>
                <TableCell>Entidade</TableCell>
                <TableCell>ID</TableCell>
                <TableCell>Usuário ID</TableCell>
                <TableCell>Detalhes</TableCell>
              </TableRow>
            </TableHead>
            <TableBody>
              {logs.length === 0 ? (
                <TableRow>
                  <TableCell colSpan={6} align="center">
                    <Typography variant="body2" color="textSecondary" style={{ padding: 12 }}>
                      Nenhuma ação auditada registrada ainda.
                    </Typography>
                  </TableCell>
                </TableRow>
              ) : (
                logs.map((log, idx) => (
                  <TableRow key={`${log.ts}-${idx}`}>
                    <TableCell>{log.ts ? new Date(log.ts).toLocaleString("pt-BR") : "—"}</TableCell>
                    <TableCell>{log.action}</TableCell>
                    <TableCell>{log.entity}</TableCell>
                    <TableCell>{log.entityId || "—"}</TableCell>
                    <TableCell>{log.userId || "—"}</TableCell>
                    <TableCell>
                      <code style={{ fontSize: 11 }}>
                        {log.details ? JSON.stringify(log.details) : "{}"}
                      </code>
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
