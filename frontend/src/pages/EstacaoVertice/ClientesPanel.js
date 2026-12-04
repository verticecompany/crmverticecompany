import React from "react";
import { Box, Typography, Chip, Link, Grid } from "@material-ui/core";
import { Instagram, Link2, FolderOpen } from "lucide-react";
import SmartCollectionPanel from "./SmartCollectionPanel";
import { AssetPreview, ExpandableText } from "./stationUtils";

function ClienteCard({ data }) {
  return (
    <Box>
      <Grid container spacing={1} style={{ marginBottom: 8 }}>
        {data.logoId && (
          <Grid item xs={4}>
            <AssetPreview assetId={data.logoId} alt={data.nome} height={72} />
          </Grid>
        )}
        <Grid item xs={data.logoId ? 8 : 12}>
          <Typography variant="subtitle2">{data.nome}</Typography>
          <Typography variant="caption" color="textSecondary">
            {data.nicho}
          </Typography>
          <Box display="flex" flexWrap="wrap" style={{ gap: 4, marginTop: 4 }}>
            {data.plano && <Chip size="small" label={`plano: ${data.plano}`} />}
            {data.regiao && <Chip size="small" variant="outlined" label={data.regiao} />}
            {data.ticket && <Chip size="small" variant="outlined" label={`ticket ~R$ ${data.ticket}`} />}
          </Box>
        </Grid>
      </Grid>

      <Box display="flex" style={{ gap: 10 }} mb={1}>
        {data.linkInstagram && (
          <Link href={data.linkInstagram} target="_blank" rel="noopener" style={{ display: "flex", alignItems: "center", gap: 4 }}>
            <Instagram size={14} /> Instagram
          </Link>
        )}
        {data.linkDrive && (
          <Link href={data.linkDrive} target="_blank" rel="noopener" style={{ display: "flex", alignItems: "center", gap: 4 }}>
            <FolderOpen size={14} /> Drive
          </Link>
        )}
        {data.linkSite && (
          <Link href={data.linkSite} target="_blank" rel="noopener" style={{ display: "flex", alignItems: "center", gap: 4 }}>
            <Link2 size={14} /> Site
          </Link>
        )}
      </Box>

      {data.incluso?.length > 0 && (
        <Box mb={1}>
          <Typography variant="caption" color="textSecondary" style={{ textTransform: "uppercase" }}>
            Serviços inclusos
          </Typography>
          <Box display="flex" flexWrap="wrap" style={{ gap: 4 }}>
            {data.incluso.map((s) => (
              <Chip key={s} size="small" variant="outlined" label={s} />
            ))}
          </Box>
        </Box>
      )}

      {data.marca && (
        <Box mb={1}>
          <Typography variant="caption" color="textSecondary" style={{ textTransform: "uppercase" }}>
            Marca / brand guide
          </Typography>
          <ExpandableText text={data.marca} />
        </Box>
      )}

      {data.notas && (
        <Box>
          <Typography variant="caption" color="textSecondary" style={{ textTransform: "uppercase" }}>
            Notas / histórico
          </Typography>
          <ExpandableText text={data.notas} />
        </Box>
      )}
    </Box>
  );
}

export default function ClientesPanel() {
  return (
    <SmartCollectionPanel
      collection="clientes"
      title="Clientes"
      renderCard={(doc) => <ClienteCard data={doc.data} />}
      emptyLabel="Nenhum cliente cadastrado ainda."
    />
  );
}
