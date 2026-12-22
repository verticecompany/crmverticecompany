import React, { useEffect, useRef, useState } from "react";
import { useParams } from "react-router-dom";
import {
  Box,
  Button,
  Chip,
  CircularProgress,
  Grid,
  Paper,
  TextField,
  Typography
} from "@material-ui/core";
import crmProService from "../../services/crmProService";

export default function PublicDocumentSignPage() {
  const { token } = useParams();
  const [doc, setDoc] = useState(null);
  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState("");
  const [signerName, setSignerName] = useState("");
  const [signerDocument, setSignerDocument] = useState("");
  const [signerEmail, setSignerEmail] = useState("");
  const [signing, setSigning] = useState(false);
  const canvasRef = useRef(null);
  const isDrawingRef = useRef(false);

  const loadDoc = async () => {
    try {
      const data = await crmProService.getPublicDocument(token);
      setDoc(data);
      if (data?.contact?.name) setSignerName(data.contact.name);
      if (data?.contact?.email) setSignerEmail(data.contact.email);
    } catch {
      setErrorMsg("Documento não encontrado ou inválido.");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadDoc();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [token]);

  const getPos = (e) => {
    const canvas = canvasRef.current;
    const rect = canvas.getBoundingClientRect();
    const clientX = e.touches ? e.touches[0].clientX : e.clientX;
    const clientY = e.touches ? e.touches[0].clientY : e.clientY;
    return { x: clientX - rect.left, y: clientY - rect.top };
  };

  const startDraw = (e) => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    const pos = getPos(e);
    ctx.lineWidth = 2;
    ctx.lineCap = "round";
    ctx.strokeStyle = "#0f172a";
    ctx.beginPath();
    ctx.moveTo(pos.x, pos.y);
    isDrawingRef.current = true;
  };

  const draw = (e) => {
    if (!isDrawingRef.current || !canvasRef.current) return;
    const ctx = canvasRef.current.getContext("2d");
    const pos = getPos(e);
    ctx.lineTo(pos.x, pos.y);
    ctx.stroke();
  };

  const endDraw = () => {
    isDrawingRef.current = false;
  };

  const clearCanvas = () => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    canvas.getContext("2d").clearRect(0, 0, canvas.width, canvas.height);
  };

  const handleSign = async (e) => {
    e.preventDefault();
    setErrorMsg("");
    setSigning(true);
    try {
      const signatureDataUrl = canvasRef.current ? canvasRef.current.toDataURL("image/png") : "";
      const updated = await crmProService.signPublicDocument(token, {
        signerName,
        signerDocument,
        signerEmail,
        signatureDataUrl
      });
      setDoc(updated);
    } catch (err) {
      setErrorMsg(err?.response?.data?.message || "Erro ao registrar assinatura.");
    } finally {
      setSigning(false);
    }
  };

  if (loading) {
    return (
      <Box minHeight="100vh" display="flex" alignItems="center" justifyContent="center">
        <CircularProgress />
      </Box>
    );
  }

  if (!doc) {
    return (
      <Box minHeight="100vh" display="flex" alignItems="center" justifyContent="center" p={2}>
        <Paper style={{ padding: 28, textAlign: "center" }}>
          <Typography variant="h6">{errorMsg || "Documento não encontrado."}</Typography>
        </Paper>
      </Box>
    );
  }

  return (
    <Box minHeight="100vh" p={3} style={{ backgroundColor: "#f8fafc" }}>
      <Box maxWidth={860} margin="0 auto" display="flex" flexDirection="column" gridGap={20}>
        <Paper style={{ padding: 28, borderRadius: 14 }}>
          <Box display="flex" justifyContent="space-between" alignItems="center" mb={2} flexWrap="wrap" gridGap={10}>
            <Box>
              <Typography variant="h5" style={{ fontWeight: 700 }}>{doc.title}</Typography>
              <Typography variant="caption" color="textSecondary">
                Valor: R$ {Number(doc.totalValue || 0).toFixed(2)}
              </Typography>
            </Box>
            <Box display="flex" gridGap={8} alignItems="center">
              <Chip
                color={doc.status === "signed" ? "primary" : "default"}
                label={doc.status === "signed" ? "Documento Assinado" : doc.status === "sent" ? "Aguardando Assinatura" : "Rascunho"}
              />
              <Button variant="outlined" size="small" onClick={() => window.print()}>
                Imprimir / Salvar PDF
              </Button>
            </Box>
          </Box>

          <Box
            p={2}
            style={{ border: "1px solid #e2e8f0", borderRadius: 10, backgroundColor: "#fff" }}
            dangerouslySetInnerHTML={{ __html: doc.renderedHtml || "" }}
          />
        </Paper>

        <Paper style={{ padding: 24, borderRadius: 14 }}>
          {doc.status === "signed" ? (
            <Box>
              <Typography variant="h6" color="primary" style={{ fontWeight: 700, marginBottom: 8 }}>
                Assinatura Eletrônica Confirmada
              </Typography>
              <Typography variant="body2">
                Assinado por <strong>{doc.signerName}</strong> ({doc.signerDocument || "sem documento"}) em{" "}
                {doc.signedAt ? new Date(doc.signedAt).toLocaleString("pt-BR") : ""}
              </Typography>
              {doc.signatureDataUrl && (
                <Box mt={2} p={1} style={{ border: "1px dashed #cbd5e1", display: "inline-block", borderRadius: 8 }}>
                  <img src={doc.signatureDataUrl} alt="Assinatura" style={{ maxHeight: 90 }} />
                </Box>
              )}
            </Box>
          ) : (
            <form onSubmit={handleSign}>
              <Typography variant="h6" style={{ fontWeight: 700, marginBottom: 12 }}>
                Assinar Eletronicamente
              </Typography>
              {errorMsg && (
                <Typography color="error" variant="body2" style={{ marginBottom: 10 }}>
                  {errorMsg}
                </Typography>
              )}
              <Grid container spacing={2}>
                <Grid item xs={12} sm={4}>
                  <TextField label="Nome completo *" required fullWidth size="small" variant="outlined" value={signerName} onChange={(e) => setSignerName(e.target.value)} />
                </Grid>
                <Grid item xs={12} sm={4}>
                  <TextField label="CPF / CNPJ" fullWidth size="small" variant="outlined" value={signerDocument} onChange={(e) => setSignerDocument(e.target.value)} />
                </Grid>
                <Grid item xs={12} sm={4}>
                  <TextField label="E-mail" type="email" fullWidth size="small" variant="outlined" value={signerEmail} onChange={(e) => setSignerEmail(e.target.value)} />
                </Grid>
                <Grid item xs={12}>
                  <Typography variant="caption" color="textSecondary" style={{ display: "block", marginBottom: 6 }}>
                    Desenhe sua assinatura abaixo:
                  </Typography>
                  <canvas
                    ref={canvasRef}
                    width={520}
                    height={140}
                    onMouseDown={startDraw}
                    onMouseMove={draw}
                    onMouseUp={endDraw}
                    onMouseLeave={endDraw}
                    onTouchStart={startDraw}
                    onTouchMove={draw}
                    onTouchEnd={endDraw}
                    style={{
                      width: "100%",
                      maxWidth: 520,
                      height: 140,
                      border: "1px dashed #94a3b8",
                      borderRadius: 8,
                      backgroundColor: "#fff",
                      touchAction: "none"
                    }}
                  />
                  <Box mt={1}>
                    <Button size="small" onClick={clearCanvas}>Limpar Assinatura</Button>
                  </Box>
                </Grid>
                <Grid item xs={12}>
                  <Button type="submit" variant="contained" color="primary" size="large" disabled={signing} style={{ fontWeight: 700 }}>
                    {signing ? "Registrando assinatura..." : "Confirmar & Assinar Documento"}
                  </Button>
                </Grid>
              </Grid>
            </form>
          )}
        </Paper>
      </Box>
    </Box>
  );
}
