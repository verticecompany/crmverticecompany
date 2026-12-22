import React, { useEffect, useState } from "react";
import { useParams } from "react-router-dom";
import {
  Box,
  Button,
  Checkbox,
  CircularProgress,
  FormControlLabel,
  MenuItem,
  Paper,
  TextField,
  Typography,
  Chip
} from "@material-ui/core";
import captureService from "../../services/captureService";

function formatBrPhoneMask(raw) {
  const digits = String(raw || "").replace(/\D/g, "").slice(0, 11);
  if (digits.length <= 2) return digits;
  if (digits.length <= 6) return `(${digits.slice(0, 2)}) ${digits.slice(2)}`;
  if (digits.length <= 10) return `(${digits.slice(0, 2)}) ${digits.slice(2, 6)}-${digits.slice(6)}`;
  return `(${digits.slice(0, 2)}) ${digits.slice(2, 7)}-${digits.slice(7)}`;
}

export function EmbeddedCaptureForm({ form, slug, embedded = false, onSuccess }) {
  const [values, setValues] = useState({});
  const [submitting, setSubmitting] = useState(false);
  const [uploadingKey, setUploadingKey] = useState("");
  const [errorMsg, setErrorMsg] = useState("");
  const [doneResult, setDoneResult] = useState(null);

  const primaryColor = form?.primaryColor || "#1976d2";

  const handleFieldChange = (field, rawValue) => {
    const val = field.fieldType === "phone" ? formatBrPhoneMask(rawValue) : rawValue;
    setValues((prev) => ({ ...prev, [field.fieldKey]: val }));
  };

  const handleFileUpload = async (fieldKey, file) => {
    if (!file) return;
    setUploadingKey(fieldKey);
    try {
      const uploaded = await captureService.uploadPublicFormFile(slug, file);
      setValues((prev) => ({ ...prev, [fieldKey]: uploaded.url }));
    } catch (err) {
      setErrorMsg(err?.response?.data?.message || "Erro ao enviar arquivo.");
    } finally {
      setUploadingKey("");
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setErrorMsg("");
    setSubmitting(true);
    try {
      const searchParams = new URLSearchParams(window.location.search);
      const payload = {
        ...values,
        utm_source: searchParams.get("utm_source") || undefined,
        utm_medium: searchParams.get("utm_medium") || undefined,
        utm_campaign: searchParams.get("utm_campaign") || undefined,
        utm_content: searchParams.get("utm_content") || undefined,
        utm_term: searchParams.get("utm_term") || undefined,
        eventSourceUrl: window.location.href
      };
      const res = await captureService.submitPublicForm(slug, payload);
      setDoneResult(res);
      onSuccess && onSuccess(res);
      if (res.redirectUrl) {
        window.location.href = res.redirectUrl;
      }
    } catch (err) {
      setErrorMsg(err?.response?.data?.message || "Verifique os campos obrigatórios e tente novamente.");
    } finally {
      setSubmitting(false);
    }
  };

  if (doneResult) {
    return (
      <Paper elevation={embedded ? 0 : 2} style={{ padding: 28, borderRadius: 16, textAlign: "center" }}>
        <Typography variant="h5" style={{ fontWeight: 700, color: primaryColor, marginBottom: 10 }}>
          {form?.thankYouTitle || "Enviado com sucesso!"}
        </Typography>
        <Typography variant="body1" color="textSecondary">
          {doneResult.thankYouMessage || "Recebemos seus dados e entraremos em contato em breve."}
        </Typography>
      </Paper>
    );
  }

  return (
    <Paper elevation={embedded ? 0 : 2} style={{ padding: 28, borderRadius: 16 }}>
      {form?.logoUrl && (
        <Box display="flex" justifyContent="center" mb={2}>
          <img src={form.logoUrl} alt={form.companyName || form.name} style={{ maxHeight: 54, objectFit: "contain" }} />
        </Box>
      )}
      <Typography variant="h5" style={{ fontWeight: 700, marginBottom: 6 }}>
        {form?.title || form?.name}
      </Typography>
      {form?.subtitle && (
        <Typography variant="body2" color="textSecondary" style={{ marginBottom: 20 }}>
          {form.subtitle}
        </Typography>
      )}

      {errorMsg && (
        <Paper variant="outlined" style={{ padding: 10, marginBottom: 16, borderColor: "#ef4444", color: "#b91c1c" }}>
          <Typography variant="body2">{errorMsg}</Typography>
        </Paper>
      )}

      <form onSubmit={handleSubmit}>
        <Box display="flex" flexDirection="column" gridGap={14}>
          {(form?.fields || []).map((field) => {
            const val = values[field.fieldKey];
            if (field.fieldType === "checkbox") {
              return (
                <FormControlLabel
                  key={field.fieldKey}
                  control={
                    <Checkbox
                      color="primary"
                      checked={Boolean(val)}
                      onChange={(e) => handleFieldChange(field, e.target.checked ? "Sim" : "")}
                    />
                  }
                  label={`${field.label}${field.required ? " *" : ""}`}
                />
              );
            }
            if (field.fieldType === "select") {
              return (
                <TextField
                  key={field.fieldKey}
                  select
                  label={`${field.label}${field.required ? " *" : ""}`}
                  required={Boolean(field.required)}
                  fullWidth
                  variant="outlined"
                  size="small"
                  value={val || ""}
                  onChange={(e) => handleFieldChange(field, e.target.value)}
                >
                  {(field.options || []).map((opt) => (
                    <MenuItem key={opt.value} value={opt.value}>{opt.label}</MenuItem>
                  ))}
                </TextField>
              );
            }
            if (field.fieldType === "multiselect") {
              const selectedArr = Array.isArray(val) ? val : [];
              return (
                <Box key={field.fieldKey}>
                  <Typography variant="body2" style={{ fontWeight: 600, marginBottom: 6 }}>
                    {field.label}{field.required ? " *" : ""}
                  </Typography>
                  <Box display="flex" flexWrap="wrap" gridGap={6}>
                    {(field.options || []).map((opt) => {
                      const active = selectedArr.includes(opt.value);
                      return (
                        <Chip
                          key={opt.value}
                          label={opt.label}
                          clickable
                          color={active ? "primary" : "default"}
                          onClick={() => {
                            const next = active
                              ? selectedArr.filter((v) => v !== opt.value)
                              : [...selectedArr, opt.value];
                            handleFieldChange(field, next);
                          }}
                        />
                      );
                    })}
                  </Box>
                </Box>
              );
            }
            if (field.fieldType === "upload") {
              return (
                <Box key={field.fieldKey}>
                  <Typography variant="body2" style={{ fontWeight: 600, marginBottom: 4 }}>
                    {field.label}{field.required ? " *" : ""}
                  </Typography>
                  <input
                    type="file"
                    required={Boolean(field.required) && !val}
                    onChange={(e) => handleFileUpload(field.fieldKey, e.target.files?.[0])}
                  />
                  {uploadingKey === field.fieldKey && <Typography variant="caption">Enviando...</Typography>}
                  {val && <Typography variant="caption" color="primary" style={{ display: "block" }}>Arquivo anexado</Typography>}
                </Box>
              );
            }

            return (
              <TextField
                key={field.fieldKey}
                label={`${field.label}${field.required ? " *" : ""}`}
                type={field.fieldType === "email" ? "email" : field.fieldType === "date" ? "date" : "text"}
                placeholder={field.placeholder || ""}
                required={Boolean(field.required)}
                fullWidth
                variant="outlined"
                size="small"
                InputLabelProps={field.fieldType === "date" ? { shrink: true } : undefined}
                value={val || ""}
                onChange={(e) => handleFieldChange(field, e.target.value)}
              />
            );
          })}

          <Button
            type="submit"
            variant="contained"
            size="large"
            disabled={submitting}
            style={{ backgroundColor: primaryColor, color: "#fff", marginTop: 8, fontWeight: 700 }}
          >
            {submitting ? "Enviando..." : form?.buttonText || "Enviar"}
          </Button>
        </Box>
      </form>
    </Paper>
  );
}

export default function PublicCaptureFormPage() {
  const { slug } = useParams();
  const [form, setForm] = useState(null);
  const [loading, setLoading] = useState(true);
  const [notFound, setNotFound] = useState(false);

  useEffect(() => {
    (async () => {
      try {
        const data = await captureService.getPublicForm(slug);
        setForm(data);
        if (data?.title) document.title = data.title;
      } catch {
        setNotFound(true);
      } finally {
        setLoading(false);
      }
    })();
  }, [slug]);

  if (loading) {
    return (
      <Box minHeight="100vh" display="flex" alignItems="center" justifyContent="center">
        <CircularProgress />
      </Box>
    );
  }

  if (notFound || !form) {
    return (
      <Box minHeight="100vh" display="flex" alignItems="center" justifyContent="center" p={3}>
        <Paper style={{ padding: 32, textAlign: "center" }}>
          <Typography variant="h6">Formulário não encontrado ou indisponível.</Typography>
        </Paper>
      </Box>
    );
  }

  return (
    <Box
      minHeight="100vh"
      display="flex"
      alignItems="center"
      justifyContent="center"
      p={2}
      style={{ backgroundColor: form.backgroundColor || "#f4f6f8" }}
    >
      <Box width="100%" maxWidth={540}>
        <EmbeddedCaptureForm form={form} slug={slug} />
      </Box>
    </Box>
  );
}
