import React, { useEffect, useState } from "react";
import {
  Box, Button, Checkbox, Chip, Dialog, DialogActions, DialogContent, DialogTitle,
  FormControlLabel, Paper, Table, TableBody, TableCell, TableHead, TableRow, TextField, Typography
} from "@material-ui/core";
import { toast } from "react-toastify";
import phase6Service from "../../services/phase6Service";

const MODULES = ["conversas", "crm", "agendamentos", "instancias", "financeiro", "plataforma"];
const ACTIONS = ["view", "create", "edit", "delete"];

export default function CustomFieldsRolesDeptsTab() {
  const [fields, setFields] = useState([]);
  const [rolesData, setRolesData] = useState({ roles: [], permissionLogs: [] });
  const [depts, setDepts] = useState([]);

  const [cfForm, setCfForm] = useState({ entityType: "contact", label: "", fieldType: "text", isRequired: false });
  const [roleForm, setRoleForm] = useState({ name: "", description: "", matrix: {} });
  const [confirmRoleOpen, setConfirmRoleOpen] = useState(false);
  const [deptForm, setDeptForm] = useState({ name: "", teamName: "", distributionMode: "round_robin", greetingMessage: "" });

  const load = async () => {
    try {
      const [cf, r, d] = await Promise.all([
        phase6Service.listCustomFields(),
        phase6Service.listRolesAndAudit(),
        phase6Service.listDepartments()
      ]);
      setFields(Array.isArray(cf) ? cf : []);
      setRolesData(r || { roles: [], permissionLogs: [] });
      setDepts(Array.isArray(d) ? d : []);
    } catch {
      toast.error("Erro ao carregar campos, papéis e departamentos.");
    }
  };

  useEffect(() => {
    load();
  }, []);

  const toggleMatrixCell = (mod, act) => {
    setRoleForm((prev) => ({
      ...prev,
      matrix: {
        ...prev.matrix,
        [mod]: { ...(prev.matrix[mod] || {}), [act]: !(prev.matrix[mod]?.[act]) }
      }
    }));
  };

  const handleConfirmSaveRole = async () => {
    try {
      await phase6Service.saveCustomRole({ ...roleForm, confirmed: true });
      toast.success("Papel customizado salvo com log antes/depois!");
      setConfirmRoleOpen(false);
      setRoleForm({ name: "", description: "", matrix: {} });
      load();
    } catch (e) {
      toast.error(e?.response?.data?.message || "Erro ao salvar papel.");
    }
  };

  return (
    <Box display="grid" style={{ gap: 16 }}>
      <Paper style={{ padding: 16 }}>
        <Typography variant="subtitle1" style={{ fontWeight: 700, marginBottom: 10 }}>
          Campos Personalizados em 3 Níveis (Contato / Oportunidade / Tenant)
        </Typography>
        <form
          onSubmit={async (e) => {
            e.preventDefault();
            await phase6Service.saveCustomField(cfForm);
            toast.success("Campo personalizado criado!");
            setCfForm({ entityType: "contact", label: "", fieldType: "text", isRequired: false });
            load();
          }}
          style={{ display: "grid", gap: 10, gridTemplateColumns: "repeat(auto-fit, minmax(150px, 1fr))", marginBottom: 12 }}
        >
          <TextField select SelectProps={{ native: true }} size="small" variant="outlined" label="Nível" value={cfForm.entityType} onChange={(e) => setCfForm({ ...cfForm, entityType: e.target.value })}>
            <option value="contact">Contato</option>
            <option value="opportunity">Oportunidade</option>
            <option value="tenant">Tenant</option>
          </TextField>
          <TextField label="Rótulo do Campo" size="small" variant="outlined" required value={cfForm.label} onChange={(e) => setCfForm({ ...cfForm, label: e.target.value })} />
          <TextField select SelectProps={{ native: true }} size="small" variant="outlined" label="Tipo" value={cfForm.fieldType} onChange={(e) => setCfForm({ ...cfForm, fieldType: e.target.value })}>
            <option value="text">Texto</option>
            <option value="number">Número</option>
            <option value="date">Data</option>
            <option value="select">Lista</option>
            <option value="boolean">Sim/Não</option>
          </TextField>
          <FormControlLabel control={<Checkbox checked={cfForm.isRequired} onChange={(e) => setCfForm({ ...cfForm, isRequired: e.target.checked })} />} label="Obrigatório" />
          <Button type="submit" variant="contained" color="primary">Criar Campo</Button>
        </form>
        <Table size="small">
          <TableHead><TableRow><TableCell>Nível</TableCell><TableCell>Chave</TableCell><TableCell>Rótulo</TableCell><TableCell>Tipo</TableCell><TableCell>Obrigatório</TableCell></TableRow></TableHead>
          <TableBody>
            {fields.map((f) => (
              <TableRow key={f.id}>
                <TableCell><Chip size="small" label={f.entityType} /></TableCell>
                <TableCell><code>{f.fieldKey}</code></TableCell>
                <TableCell>{f.label}</TableCell>
                <TableCell>{f.fieldType}</TableCell>
                <TableCell>{f.isRequired ? "Sim" : "Não"}</TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </Paper>

      <Paper style={{ padding: 16 }}>
        <Typography variant="subtitle1" style={{ fontWeight: 700, marginBottom: 10 }}>
          Papéis Customizados (Matriz Módulo × Ação com Confirmação Antes de Salvar)
        </Typography>
        <Box display="grid" style={{ gap: 10, gridTemplateColumns: "1fr 1fr", marginBottom: 10 }}>
          <TextField label="Nome do Papel" size="small" variant="outlined" value={roleForm.name} onChange={(e) => setRoleForm({ ...roleForm, name: e.target.value })} />
          <TextField label="Descrição" size="small" variant="outlined" value={roleForm.description} onChange={(e) => setRoleForm({ ...roleForm, description: e.target.value })} />
        </Box>
        <Table size="small" style={{ marginBottom: 12 }}>
          <TableHead>
            <TableRow>
              <TableCell>Módulo</TableCell>
              {ACTIONS.map((a) => <TableCell key={a} align="center">{a.toUpperCase()}</TableCell>)}
            </TableRow>
          </TableHead>
          <TableBody>
            {MODULES.map((m) => (
              <TableRow key={m}>
                <TableCell style={{ textTransform: "capitalize" }}><strong>{m}</strong></TableCell>
                {ACTIONS.map((a) => (
                  <TableCell key={a} align="center">
                    <Checkbox size="small" checked={Boolean(roleForm.matrix[m]?.[a])} onChange={() => toggleMatrixCell(m, a)} />
                  </TableCell>
                ))}
              </TableRow>
            ))}
          </TableBody>
        </Table>
        <Button variant="contained" color="primary" disabled={!roleForm.name.trim()} onClick={() => setConfirmRoleOpen(true)}>
          Revisar e Salvar Papel
        </Button>

        {(rolesData.permissionLogs || []).length > 0 && (
          <Box mt={2}>
            <Typography variant="caption" color="textSecondary">
              Última alteração de permissão auditada: {rolesData.permissionLogs[0].roleName} em{" "}
              {new Date(rolesData.permissionLogs[0].timestamp).toLocaleString("pt-BR")}
            </Typography>
          </Box>
        )}
      </Paper>

      <Paper style={{ padding: 16 }}>
        <Typography variant="subtitle1" style={{ fontWeight: 700, marginBottom: 10 }}>
          Departamentos como Entidade & Equipes
        </Typography>
        <form
          onSubmit={async (e) => {
            e.preventDefault();
            await phase6Service.saveDepartment(deptForm);
            toast.success("Departamento salvo!");
            setDeptForm({ name: "", teamName: "", distributionMode: "round_robin", greetingMessage: "" });
            load();
          }}
          style={{ display: "grid", gap: 10, gridTemplateColumns: "repeat(auto-fit, minmax(160px, 1fr))", marginBottom: 12 }}
        >
          <TextField label="Nome do Departamento" size="small" variant="outlined" required value={deptForm.name} onChange={(e) => setDeptForm({ ...deptForm, name: e.target.value })} />
          <TextField label="Equipe / Time" size="small" variant="outlined" value={deptForm.teamName} onChange={(e) => setDeptForm({ ...deptForm, teamName: e.target.value })} />
          <TextField select SelectProps={{ native: true }} size="small" variant="outlined" label="Distribuição" value={deptForm.distributionMode} onChange={(e) => setDeptForm({ ...deptForm, distributionMode: e.target.value })}>
            <option value="round_robin">Rodízio (Round Robin)</option>
            <option value="load_balanced">Menor Fila</option>
            <option value="random">Aleatória</option>
            <option value="manual">Manual</option>
          </TextField>
          <TextField label="Mensagem Padrão" size="small" variant="outlined" value={deptForm.greetingMessage} onChange={(e) => setDeptForm({ ...deptForm, greetingMessage: e.target.value })} />
          <Button type="submit" variant="contained" color="primary">Salvar Departamento</Button>
        </form>
        <Table size="small">
          <TableHead><TableRow><TableCell>Departamento</TableCell><TableCell>Equipe</TableCell><TableCell>Distribuição</TableCell><TableCell>Saudação</TableCell></TableRow></TableHead>
          <TableBody>
            {depts.map((d) => (
              <TableRow key={d.id}>
                <TableCell><strong>{d.name}</strong></TableCell>
                <TableCell>{d.teamName || "—"}</TableCell>
                <TableCell><Chip size="small" label={d.distributionMode} /></TableCell>
                <TableCell>{d.greetingMessage || "—"}</TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </Paper>

      <Dialog open={confirmRoleOpen} onClose={() => setConfirmRoleOpen(false)}>
        <DialogTitle>Confirmar alteração de permissões</DialogTitle>
        <DialogContent>
          <Typography variant="body2">
            Confirma salvar o papel <strong>{roleForm.name}</strong> com a matriz de permissões configurada? Esta ação gera log comparativo antes/depois.
          </Typography>
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setConfirmRoleOpen(false)}>Cancelar</Button>
          <Button variant="contained" color="primary" onClick={handleConfirmSaveRole}>Confirmar e Salvar</Button>
        </DialogActions>
      </Dialog>
    </Box>
  );
}
