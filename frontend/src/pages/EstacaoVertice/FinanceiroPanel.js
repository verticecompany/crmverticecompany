import React, { useEffect, useState } from "react";
import { Box, Typography, Chip, Grid } from "@material-ui/core";
import SmartCollectionPanel from "./SmartCollectionPanel";
import { listDocs } from "../../services/verticeStationApi";

function money(v) {
  const n = Number(v);
  if (Number.isNaN(n)) return v;
  return n.toLocaleString("pt-BR", { style: "currency", currency: "BRL" });
}

function FinanceiroCard({ doc, clienteNome }) {
  const data = doc.data || {};
  const adicionais = Object.entries(data.adicionais || {});
  return (
    <Box>
      <Typography variant="subtitle2" gutterBottom>
        {clienteNome || doc.docId}
      </Typography>
      <Box display="flex" flexWrap="wrap" style={{ gap: 6 }} mb={1}>
        {data.valorContrato != null && (
          <Chip size="small" label={`contrato: ${money(data.valorContrato)}/mês`} style={{ background: "#D1FAE5" }} />
        )}
        {data.formaPagamento && <Chip size="small" variant="outlined" label={data.formaPagamento} />}
        {data.vencimentoDia && <Chip size="small" variant="outlined" label={`vence dia ${data.vencimentoDia}`} />}
      </Box>
      {data.inicio && (
        <Typography variant="body2" color="textSecondary">
          Início do contrato: {data.inicio}
        </Typography>
      )}
      {adicionais.length > 0 && (
        <Box mt={1}>
          <Typography variant="caption" color="textSecondary" style={{ textTransform: "uppercase" }}>
            Adicionais contratados
          </Typography>
          <Grid container spacing={1}>
            {adicionais.map(([key, v]) => (
              <Grid item xs={12} key={key}>
                <Typography variant="body2">
                  {key} — implantação {money(v.implementacao)}, mensal {money(v.mensal)}
                </Typography>
              </Grid>
            ))}
          </Grid>
        </Box>
      )}
      {data.obs && (
        <Typography variant="body2" color="textSecondary" style={{ marginTop: 8 }}>
          {data.obs}
        </Typography>
      )}
    </Box>
  );
}

export default function FinanceiroPanel() {
  const [nomesPorCliente, setNomesPorCliente] = useState({});

  useEffect(() => {
    listDocs("clientes")
      .then((docs) => {
        const map = {};
        docs.forEach((d) => {
          map[d.docId] = d.data?.nome;
        });
        setNomesPorCliente(map);
      })
      .catch(() => {});
  }, []);

  return (
    <SmartCollectionPanel
      collection="financeiro_clientes"
      title="Financeiro"
      renderCard={(doc) => <FinanceiroCard doc={doc} clienteNome={nomesPorCliente[doc.docId]} />}
      emptyLabel="Nenhum registro financeiro ainda."
    />
  );
}
