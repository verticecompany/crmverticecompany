import React, { useEffect, useState } from "react";
import { Box, Typography, Link, Collapse, Button } from "@material-ui/core";
import api from "../../services/api";

/** Cor de identidade visual de cada coleção da Estação Vértice. */
/** Identidade Vértice: apenas tons de azul (primária, destaque, azul suave). */
export const COLLECTION_COLORS = {
  agentes: "#1B2A4A",
  clientes: "#2F4A85",
  financeiro_clientes: "#1B2A4A",
  pedidos: "#2F4A85",
  planejamentos: "#7F96C9",
  catalogo: "#2F4A85",
  roteamento: "#7F96C9",
  tarefas: "#1B2A4A",
  atividade: "#2F4A85",
  memoria: "#7F96C9",
};

export function collectionColor(collection) {
  return COLLECTION_COLORS[collection] || "#2F4A85";
}

export function withAlpha(hex, alpha) {
  const c = (hex || "").replace("#", "");
  if (c.length !== 6) return hex;
  const r = parseInt(c.substring(0, 2), 16);
  const g = parseInt(c.substring(2, 4), 16);
  const b = parseInt(c.substring(4, 6), 16);
  return `rgba(${r}, ${g}, ${b}, ${alpha})`;
}

export function formatDate(value) {
  if (!value) return null;
  try {
    const d = new Date(value);
    if (isNaN(d.getTime())) return String(value);
    return d.toLocaleString("pt-BR", {
      day: "2-digit",
      month: "short",
      year: "numeric",
      hour: "2-digit",
      minute: "2-digit",
    });
  } catch {
    return String(value);
  }
}

/**
 * Baixa um asset da Estação Vértice (autenticado via Bearer token, por isso
 * não dá pra usar <img src="/api/..."> direto) e devolve uma URL de blob
 * local pra usar em <img>/<a>. Revoga a URL ao desmontar.
 */
export function useAssetBlobUrl(assetId) {
  const [url, setUrl] = useState(null);
  useEffect(() => {
    let cancelled = false;
    let objectUrl;
    if (!assetId) {
      setUrl(null);
      return undefined;
    }
    api
      .get(`/api/vertice-station/assets/${assetId}`, { responseType: "blob" })
      .then((res) => {
        if (cancelled) return;
        objectUrl = URL.createObjectURL(res.data);
        setUrl(objectUrl);
      })
      .catch(() => {
        if (!cancelled) setUrl(null);
      });
    return () => {
      cancelled = true;
      if (objectUrl) URL.revokeObjectURL(objectUrl);
    };
  }, [assetId]);
  return url;
}

/** Mostra um asset (imagem inline, PDF como link) a partir do seu ID. */
export function AssetPreview({ assetId, alt, height = 160 }) {
  const url = useAssetBlobUrl(assetId);
  if (!assetId) return null;
  if (!url) {
    return (
      <Box
        style={{
          height,
          borderRadius: 8,
          background: "#F3F4F6",
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
        }}
      >
        <Typography variant="caption" color="textSecondary">
          Carregando…
        </Typography>
      </Box>
    );
  }
  // PDFs viram link de abrir; o resto (blob de imagem) tenta renderizar como <img>.
  if (/\.pdf($|\?)/i.test(assetId) || url.includes("application/pdf")) {
    return (
      <Link href={url} target="_blank" rel="noopener">
        Abrir arquivo (PDF)
      </Link>
    );
  }
  return (
    <img
      src={url}
      alt={alt || "arquivo"}
      style={{
        maxHeight: height,
        maxWidth: "100%",
        borderRadius: 8,
        objectFit: "cover",
        display: "block",
      }}
      onError={(e) => {
        e.target.style.display = "none";
      }}
    />
  );
}

/** Texto longo com "ver mais / ver menos" — pra brand guide, notas, resumos etc. */
export function ExpandableText({ text, collapsedLines = 4 }) {
  const [open, setOpen] = useState(false);
  if (!text) return null;
  const str = String(text);
  const isLong = str.length > 240 || str.split("\n").length > collapsedLines;
  if (!isLong) {
    return (
      <Typography variant="body2" style={{ whiteSpace: "pre-wrap" }}>
        {str}
      </Typography>
    );
  }
  return (
    <Box>
      <Collapse in={open} collapsedHeight={88}>
        <Typography variant="body2" style={{ whiteSpace: "pre-wrap" }}>
          {str}
        </Typography>
      </Collapse>
      <Button size="small" onClick={() => setOpen((v) => !v)} style={{ marginTop: 4 }}>
        {open ? "ver menos" : "ver mais"}
      </Button>
    </Box>
  );
}
