import React, { useEffect, useState } from "react";
import { useParams } from "react-router-dom";
import {
  Box,
  Button,
  Chip,
  CircularProgress,
  MenuItem,
  Paper,
  TextField,
  Typography
} from "@material-ui/core";
import conversasProService from "../../services/conversasProService";

export default function PublicSurveyPage() {
  const { token } = useParams();
  const [data, setData] = useState(null);
  const [answers, setAnswers] = useState({});
  const [loading, setLoading] = useState(true);
  const [done, setDone] = useState(false);
  const [errMsg, setErrMsg] = useState("");

  useEffect(() => {
    (async () => {
      try {
        const res = await conversasProService.getPublicSurvey(token);
        setData(res);
        if (res?.status === "completed") setDone(true);
      } catch {
        setErrMsg("Pesquisa não encontrada ou indisponível.");
      } finally {
        setLoading(false);
      }
    })();
  }, [token]);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setErrMsg("");
    try {
      const payload = Object.entries(answers).map(([questionId, value]) => ({
        questionId,
        value
      }));
      await conversasProService.submitPublicSurvey(token, payload);
      setDone(true);
    } catch (err) {
      setErrMsg(err?.response?.data?.message || "Erro ao enviar avaliação.");
    }
  };

  if (loading) {
    return (
      <Box minHeight="100vh" display="flex" alignItems="center" justifyContent="center">
        <CircularProgress />
      </Box>
    );
  }

  if (!data || errMsg) {
    return (
      <Box minHeight="100vh" display="flex" alignItems="center" justifyContent="center" p={2}>
        <Paper style={{ padding: 28, textAlign: "center" }}>
          <Typography variant="h6">{errMsg || "Pesquisa não encontrada."}</Typography>
        </Paper>
      </Box>
    );
  }

  const questions = Array.isArray(data.survey?.questions) ? data.survey.questions : [];

  return (
    <Box minHeight="100vh" display="flex" alignItems="center" justifyContent="center" p={2} style={{ backgroundColor: "#f8fafc" }}>
      <Paper style={{ maxWidth: 540, width: "100%", padding: 28, borderRadius: 16 }}>
        {done ? (
          <Box textAlign="center">
            <Typography variant="h5" color="primary" style={{ fontWeight: 700, marginBottom: 8 }}>
              Obrigado pela sua avaliação!
            </Typography>
            <Typography variant="body1" color="textSecondary">
              Sua resposta ajuda nosso time a atender cada vez melhor.
            </Typography>
          </Box>
        ) : (
          <form onSubmit={handleSubmit}>
            <Typography variant="h5" style={{ fontWeight: 700, marginBottom: 6 }}>
              {data.survey?.name || "Pesquisa de Satisfação"}
            </Typography>
            <Typography variant="body2" color="textSecondary" style={{ marginBottom: 18 }}>
              Protocolo {data.ticket?.protocol || `#${data.ticketId}`} • Atendente: {data.user?.name || "Equipe"}
            </Typography>

            <Box display="flex" flexDirection="column" gridGap={16}>
              {questions.map((q) => {
                const val = answers[q.id];
                if (q.type === "rating") {
                  return (
                    <Box key={q.id}>
                      <Typography variant="subtitle2" style={{ marginBottom: 8 }}>
                        {q.label}{q.required ? " *" : ""}
                      </Typography>
                      <Box display="flex" gridGap={8}>
                        {[1, 2, 3, 4, 5].map((n) => (
                          <Chip
                            key={n}
                            label={`${n} ★`}
                            clickable
                            color={Number(val) === n ? "primary" : "default"}
                            onClick={() => setAnswers((p) => ({ ...p, [q.id]: n }))}
                          />
                        ))}
                      </Box>
                    </Box>
                  );
                }
                if (q.type === "scale") {
                  return (
                    <Box key={q.id}>
                      <Typography variant="subtitle2" style={{ marginBottom: 8 }}>
                        {q.label}{q.required ? " *" : ""}
                      </Typography>
                      <Box display="flex" flexWrap="wrap" gridGap={6}>
                        {[0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10].map((n) => (
                          <Chip
                            key={n}
                            size="small"
                            label={n}
                            clickable
                            color={Number(val) === n ? "primary" : "default"}
                            onClick={() => setAnswers((p) => ({ ...p, [q.id]: n }))}
                          />
                        ))}
                      </Box>
                    </Box>
                  );
                }
                if (q.type === "multiple") {
                  return (
                    <TextField
                      key={q.id}
                      select
                      label={`${q.label}${q.required ? " *" : ""}`}
                      required={Boolean(q.required)}
                      fullWidth
                      size="small"
                      variant="outlined"
                      value={val || ""}
                      onChange={(e) => setAnswers((p) => ({ ...p, [q.id]: e.target.value }))}
                    >
                      {(q.options || []).map((opt) => (
                        <MenuItem key={opt} value={opt}>{opt}</MenuItem>
                      ))}
                    </TextField>
                  );
                }
                return (
                  <TextField
                    key={q.id}
                    label={`${q.label}${q.required ? " *" : ""}`}
                    required={Boolean(q.required)}
                    fullWidth
                    multiline
                    rows={3}
                    size="small"
                    variant="outlined"
                    value={val || ""}
                    onChange={(e) => setAnswers((p) => ({ ...p, [q.id]: e.target.value }))}
                  />
                );
              })}

              <Button type="submit" variant="contained" color="primary" size="large" style={{ fontWeight: 700 }}>
                Enviar Avaliação
              </Button>
            </Box>
          </form>
        )}
      </Paper>
    </Box>
  );
}
