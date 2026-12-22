import React, { useEffect, useState } from "react";
import { useParams } from "react-router-dom";
import { Box, Button, CircularProgress, Paper, Typography } from "@material-ui/core";
import captureService from "../../services/captureService";
import { EmbeddedCaptureForm } from "./PublicCaptureFormPage";

export default function PublicLandingPage() {
  const { slug } = useParams();
  const [lp, setLp] = useState(null);
  const [loading, setLoading] = useState(true);
  const [notFound, setNotFound] = useState(false);

  useEffect(() => {
    (async () => {
      try {
        const data = await captureService.getPublicLandingPage(slug);
        setLp(data);
        if (data?.title) document.title = data.title;
      } catch {
        setNotFound(true);
      } finally {
        setLoading(false);
      }
    })();
  }, [slug]);

  const handleTrackConversion = () => {
    captureService.trackPublicLandingPage(slug).catch(() => {});
  };

  if (loading) {
    return (
      <Box minHeight="100vh" display="flex" alignItems="center" justifyContent="center">
        <CircularProgress />
      </Box>
    );
  }

  if (notFound || !lp) {
    return (
      <Box minHeight="100vh" display="flex" alignItems="center" justifyContent="center" p={3}>
        <Paper style={{ padding: 32, textAlign: "center" }}>
          <Typography variant="h6">Página não encontrada ou não publicada.</Typography>
        </Paper>
      </Box>
    );
  }

  const primary = lp.primaryColor || "#1976d2";
  const blocks = Array.isArray(lp.blocks) ? lp.blocks : [];

  return (
    <Box minHeight="100vh" style={{ backgroundColor: "#f8fafc" }}>
      <Box maxWidth={960} margin="0 auto" p={3} display="flex" flexDirection="column" gridGap={24}>
        {lp.logoUrl && (
          <Box display="flex" justifyContent="center">
            <img src={lp.logoUrl} alt={lp.title} style={{ maxHeight: 56, objectFit: "contain" }} />
          </Box>
        )}

        {blocks.map((block, idx) => {
          if (block.type === "hero") {
            return (
              <Paper
                key={idx}
                elevation={0}
                style={{
                  padding: "48px 28px",
                  borderRadius: 16,
                  backgroundColor: primary,
                  color: "#fff",
                  textAlign: "center"
                }}
              >
                <Typography variant="h3" style={{ fontWeight: 800, marginBottom: 12 }}>
                  {block.heading}
                </Typography>
                {block.subheading && (
                  <Typography variant="h6" style={{ fontWeight: 400, opacity: 0.92, marginBottom: 20 }}>
                    {block.subheading}
                  </Typography>
                )}
                {block.ctaText && (
                  <Button
                    variant="contained"
                    size="large"
                    href={block.ctaHref || "#captura"}
                    style={{ backgroundColor: "#fff", color: primary, fontWeight: 700 }}
                  >
                    {block.ctaText}
                  </Button>
                )}
              </Paper>
            );
          }

          if (block.type === "text") {
            return (
              <Paper key={idx} variant="outlined" style={{ padding: 24, borderRadius: 14 }}>
                {block.heading && (
                  <Typography variant="h5" style={{ fontWeight: 700, marginBottom: 10 }}>
                    {block.heading}
                  </Typography>
                )}
                <Typography variant="body1" style={{ whiteSpace: "pre-line", lineHeight: 1.7 }}>
                  {block.body}
                </Typography>
              </Paper>
            );
          }

          if (block.type === "image" && block.imageUrl) {
            return (
              <Box key={idx} textAlign="center">
                <img
                  src={block.imageUrl}
                  alt={block.heading || lp.title}
                  style={{ maxWidth: "100%", borderRadius: 14, boxShadow: "0 4px 18px rgba(0,0,0,0.08)" }}
                />
              </Box>
            );
          }

          if (block.type === "form" && lp.embeddedForm) {
            return (
              <Box key={idx} id="captura" maxWidth={580} width="100%" margin="0 auto">
                <EmbeddedCaptureForm
                  form={lp.embeddedForm}
                  slug={lp.embeddedForm.slug}
                  onSuccess={handleTrackConversion}
                />
              </Box>
            );
          }

          if (block.type === "whatsapp_button" && lp.whatsappDirectUrl) {
            return (
              <Box key={idx} textAlign="center">
                <Button
                  variant="contained"
                  size="large"
                  style={{ backgroundColor: "#16a34a", color: "#fff", fontWeight: 700, padding: "12px 28px" }}
                  onClick={() => {
                    handleTrackConversion();
                    window.open(lp.whatsappDirectUrl, "_blank");
                  }}
                >
                  {block.buttonText || "Falar pelo WhatsApp"}
                </Button>
              </Box>
            );
          }

          return null;
        })}
      </Box>
    </Box>
  );
}
