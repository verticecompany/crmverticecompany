import React, { useEffect, useState } from "react";
import { Box, Typography, Chip, Grid } from "@material-ui/core";
import SmartCollectionPanel from "./SmartCollectionPanel";
import { listDocs } from "../../services/verticeStationApi";
import { AssetPreview, ExpandableText, formatDate } from "./stationUtils";

const ESTADO_COLOR = {
  concluido: "#10B981",
  concluído: "#10B981",
  em_andamento: "#F59E0B",
  pendente: "#F59E0B",
  cancelado: "#EF4444",
};

function PedidoCard({ doc, clienteNome }) {
  const data = doc.data || {};
  const resultado = data.resultado || {};
  const imagens = [resultado.imgCelular, resultado.imgComputador].filter(Boolean);
  const pdfs = [resultado.pdfCelular, resultado.pdfComputador].filter(Boolean);
  return (
    <Box>
      <Box display="flex" justifyContent="space-between" alignItems="flex-start">
        <Typography variant="subtitle2" gutterBottom style={{ flex: 1 }}>
          {resultado.titulo || data.tipo || doc.docId}
        </Typography>
        {data.estado && (
          <Chip
            size="small"
            label={data.estado}
            style={{
              background: ESTADO_COLOR[String(data.estado).toLowerCase()] || "#6B7280",
              color: "#fff",
            }}
          />
        )}
      </Box>
      <Typography variant="body2" color="textSecondary" gutterBottom>
        {clienteNome || data.clienteId} {data.tipoId ? `· ${data.tipoId}` : ""}
      </Typography>

      {data.descricao && <ExpandableText text={data.descricao} />}

      {imagens.length > 0 && (
        <Grid container spacing={1} style={{ marginTop: 8 }}>
          {imagens.map((imgId) => (
            <Grid item xs={6} key={imgId}>
              <AssetPreview assetId={imgId} height={120} />
            </Grid>
          ))}
        </Grid>
      )}
      {pdfs.map((pdfId) => (
        <Box key={pdfId} mt={1}>
          <AssetPreview assetId={pdfId} />
        </Box>
      ))}

      {data.resumo && (
        <Box mt={1}>
          <Typography variant="caption" color="textSecondary" style={{ textTransform: "uppercase" }}>
            Resumo
          </Typography>
          <ExpandableText text={data.resumo} />
        </Box>
      )}

      {data.riscos?.length > 0 && (
        <Box mt={1}>
          <Typography variant="caption" color="textSecondary" style={{ textTransform: "uppercase" }}>
            Riscos / pendências
          </Typography>
          {data.riscos.map((r, i) => (
            <Typography key={i} variant="body2">
              • {typeof r === "string" ? r : JSON.stringify(r)}
            </Typography>
          ))}
        </Box>
      )}

      {data.criadoEm && (
        <Typography variant="caption" color="textSecondary" style={{ display: "block", marginTop: 8 }}>
          criado em {formatDate(data.criadoEm)}
        </Typography>
      )}
    </Box>
  );
}

export default function PedidosPanel() {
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
      collection="pedidos"
      title="Pedidos"
      renderCard={(doc) => <PedidoCard doc={doc} clienteNome={nomesPorCliente[doc.data?.clienteId]} />}
      emptyLabel="Nenhum pedido registrado ainda."
    />
  );
}
