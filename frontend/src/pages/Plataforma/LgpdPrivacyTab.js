import React, { useEffect, useState } from "react";
import {
  Box, Button, Chip, Paper, Table, TableBody, TableCell, TableHead, TableRow, TextField, Typography
} from "@material-ui/core";
import { toast } from "react-toastify";
import phase6Service from "../../services/phase6Service";

export default function LgpdPrivacyTab() {
  const [records, setRecords] = useState([]);
  const [form, setForm] = useState({ subjectIdentifier: "", recordType: "opt_out", channel: "whatsapp", reason: "" });
  const [contactIdInput, setContactIdInput] = useState("");
  const [exportedJson, setExportedJson] = useState(null);

  const load = async () => {
    try {
      const rows = await phase6Service.listLgpdRecords();
      setRecords(Array.isArray(rows) ? rows : []);
    } catch {
      toast.error("Erro ao carregar registros LGPD.");
    }
  };

  useEffect(() => {
    load();
  }, []);

  return (
    <Box display="grid" style={{ gap: 16 }}>
      <Paper style={{ padding: 16 }}>
        <Typography variant="subtitle1" style={{ fontWeight: 700, marginBottom: 10 }}>
          Central de Privacidade LGPD — Consentimento, Opt-Out e Blacklist
        </Typography>
        <form
          onSubmit={async (e) => {
            e.preventDefault();
            await phase6Service.registerLgpdRecord(form);
            toast.success("Registro LGPD gravado!");
            setForm({ subjectIdentifier: "", recordType: "opt_out", channel: "whatsapp", reason: "" });
            load();
          }}
          style={{ display: "grid", gap: 10, gridTemplateColumns: "repeat(auto-fit, minmax(160px, 1fr))" }}
        >
          <TextField label="Telefone / E-mail Titular" size="small" variant="outlined" required value={form.subjectIdentifier} onChange={(e) => setForm({ ...form, subjectIdentifier: e.target.value })} />
          <TextField select SelectProps={{ native: true }} size="small" variant="outlined" label="Tipo" value={form.recordType} onChange={(e) => setForm({ ...form, recordType: e.target.value })}>
            <option value="opt_out">Opt-Out</option>
            <option value="blacklist">Blacklist</option>
            <option value="consent">Consentimento</option>
          </TextField>
          <TextField label="Canal" size="small" variant="outlined" value={form.channel} onChange={(e) => setForm({ ...form, channel: e.target.value })} />
          <TextField label="Motivo / Base Legal" size="small" variant="outlined" value={form.reason} onChange={(e) => setForm({ ...form, reason: e.target.value })} />
          <Button type="submit" variant="contained" color="primary">Registrar</Button>
        </form>
      </Paper>

      <Paper style={{ padding: 16 }}>
        <Typography variant="subtitle1" style={{ fontWeight: 700, marginBottom: 10 }}>
          Portabilidade (Exportação JSON) & Anonimização Auditada por Contato
        </Typography>
        <Box display="flex" flexWrap="wrap" style={{ gap: 10, alignItems: "center" }}>
          <TextField label="ID do Contato" type="number" size="small" variant="outlined" value={contactIdInput} onChange={(e) => setContactIdInput(e.target.value)} />
          <Button
            variant="outlined"
            color="primary"
            disabled={!contactIdInput}
            onClick={async () => {
              try {
                const dossier = await phase6Service.exportContactDossier(Number(contactIdInput));
                setExportedJson(dossier);
                toast.success("Dossiê LGPD exportado e auditado!");
                load();
              } catch (e) {
                toast.error(e?.response?.data?.message || "Contato não encontrado.");
              }
            }}
          >
            Exportar Dossiê LGPD
          </Button>
          <Button
            variant="outlined"
            color="secondary"
            disabled={!contactIdInput}
            onClick={async () => {
              try {
                const res = await phase6Service.anonymizeContact(Number(contactIdInput), "Solicitação titular LGPD");
                toast.success(`Contato anonimizado (${res.anonHash}) com registro em auditoria.`);
                load();
              } catch (e) {
                toast.error(e?.response?.data?.message || "Erro ao anonimizar contato.");
              }
            }}
          >
            Anonimizar Titular (Auditado)
          </Button>
        </Box>

        {exportedJson && (
          <Box mt={2} p={1.5} bgcolor="#F8FAFC" borderRadius={6} border="1px solid #E2E8F0" style={{ maxHeight: 220, overflow: "auto" }}>
            <pre style={{ margin: 0, fontSize: 12 }}>{JSON.stringify(exportedJson, null, 2)}</pre>
          </Box>
        )}
      </Paper>

      <Paper style={{ padding: 16 }}>
        <Typography variant="subtitle2" style={{ fontWeight: 700, marginBottom: 8 }}>
          Histórico de Consentimentos, Opt-Outs e Anonimizações ({records.length})
        </Typography>
        <Table size="small">
          <TableHead><TableRow><TableCell>Data</TableCell><TableCell>Titular</TableCell><TableCell>Tipo</TableCell><TableCell>Canal</TableCell><TableCell>Motivo</TableCell></TableRow></TableHead>
          <TableBody>
            {records.map((r) => (
              <TableRow key={r.id}>
                <TableCell>{new Date(r.executedAt).toLocaleString("pt-BR")}</TableCell>
                <TableCell>{r.subjectIdentifier}</TableCell>
                <TableCell><Chip size="small" label={r.recordType} /></TableCell>
                <TableCell>{r.channel || "—"}</TableCell>
                <TableCell>{r.reason || "—"}</TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </Paper>
    </Box>
  );
}
