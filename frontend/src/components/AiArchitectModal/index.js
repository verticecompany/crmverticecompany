import React, { useRef, useState } from "react";
import {
  Box,
  Button,
  Checkbox,
  Chip,
  CircularProgress,
  Dialog,
  DialogContent,
  DialogTitle,
  Divider,
  FormControlLabel,
  IconButton,
  Paper,
  TextField,
  Typography,
} from "@material-ui/core";
import {
  CheckCircleOutline,
  Close as CloseIcon,
  Mic as MicIcon,
  OpenInNew as OpenInNewIcon,
  Stop as StopIcon,
  WarningAmber as WarningIcon,
} from "@material-ui/icons";
import { Sparkles } from "lucide-react";
import { useHistory } from "react-router-dom";
import { toast } from "react-toastify";
import api from "../../services/api";

const CHANNEL_OPTIONS = [
  { key: "whatsapp", label: "WhatsApp" },
  { key: "instagram_direct", label: "Instagram Direct" },
  { key: "instagram_comments", label: "Comentários do Instagram (Posts / Reels)" },
  { key: "facebook_messenger", label: "Facebook Messenger" },
  { key: "facebook_comments", label: "Comentários do Facebook" },
];

function blobToBase64(blob) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onloadend = () => resolve(String(reader.result || ""));
    reader.onerror = reject;
    reader.readAsDataURL(blob);
  });
}

export default function AiArchitectModal({ open, onClose, defaultMode = "both", onCreated }) {
  const history = useHistory();
  const [step, setStep] = useState(1); // 1: Input | 2: Complementação | 3: Resultado
  const [name, setName] = useState("");
  const [scriptText, setScriptText] = useState("");
  const [channels, setChannels] = useState(["whatsapp"]);
  const [recording, setRecording] = useState(false);
  const [audioBase64, setAudioBase64] = useState("");
  const [audioMimeType, setAudioMimeType] = useState("");
  const [analyzing, setAnalyzing] = useState(false);
  const [building, setBuilding] = useState(false);

  const [analysis, setAnalysis] = useState(null);
  const [answers, setAnswers] = useState({});
  const [builtResult, setBuiltResult] = useState(null);

  const mediaRecorderRef = useRef(null);
  const chunksRef = useRef([]);

  const toggleChannel = (key) => {
    setChannels((prev) =>
      prev.includes(key) ? prev.filter((c) => c !== key) : [...prev, key]
    );
  };

  const handleStartRecording = async () => {
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const mimeType = MediaRecorder.isTypeSupported("audio/webm")
        ? "audio/webm"
        : "audio/mp4";
      const recorder = new MediaRecorder(stream, { mimeType });
      chunksRef.current = [];
      recorder.ondataavailable = (e) => {
        if (e.data && e.data.size > 0) chunksRef.current.push(e.data);
      };
      recorder.onstop = async () => {
        stream.getTracks().forEach((t) => t.stop());
        const blob = new Blob(chunksRef.current, { type: mimeType });
        const b64 = await blobToBase64(blob);
        setAudioBase64(b64);
        setAudioMimeType(mimeType);
        toast.success("Áudio gravado! Clique em Analisar para transcrever e diagnosticar.");
      };
      mediaRecorderRef.current = recorder;
      recorder.start();
      setRecording(true);
    } catch (err) {
      toast.error("Não foi possível acessar o microfone. Verifique a permissão do navegador.");
    }
  };

  const handleStopRecording = () => {
    if (mediaRecorderRef.current && recording) {
      mediaRecorderRef.current.stop();
      setRecording(false);
    }
  };

  const handleAnalyze = async () => {
    if (!scriptText.trim() && !audioBase64) {
      toast.warning("Escreva o roteiro ou grave um comando de voz primeiro.");
      return;
    }
    if (channels.length === 0) {
      toast.warning("Selecione pelo menos um canal.");
      return;
    }
    setAnalyzing(true);
    try {
      const { data } = await api.post("/ai-architect/analyze", {
        scriptText: scriptText.trim(),
        audioBase64: audioBase64 || undefined,
        audioMimeType: audioMimeType || undefined,
        channels,
      });
      setAnalysis(data);
      if (data?.transcribedText && !scriptText.trim()) {
        setScriptText(data.transcribedText);
      }
      const initAnswers = {};
      (data?.questions || []).forEach((q) => {
        initAnswers[q.id] = "";
      });
      setAnswers(initAnswers);
      setStep(2);
    } catch (err) {
      toast.error(
        err?.response?.data?.message ||
          err?.response?.data?.error ||
          "Falha ao analisar roteiro."
      );
    } finally {
      setAnalyzing(false);
    }
  };

  const handleBuild = async () => {
    setBuilding(true);
    try {
      const qaList = (analysis?.questions || []).map((q) => ({
        id: q.id,
        question: q.question,
        answer: answers[q.id] || "",
      }));
      const { data } = await api.post("/ai-architect/build", {
        name: name.trim() || undefined,
        scriptText: scriptText.trim() || analysis?.transcribedText || "",
        channels,
        answers: qaList,
        createAgent: defaultMode !== "flowOnly" || true,
        createFlow: true,
      });
      setBuiltResult(data);
      setStep(3);
      toast.success("Agente e Fluxo gerados com sucesso!");
      if (typeof onCreated === "function") onCreated(data);
    } catch (err) {
      toast.error(
        err?.response?.data?.message ||
          err?.response?.data?.error ||
          "Falha ao gerar agente e fluxo."
      );
    } finally {
      setBuilding(false);
    }
  };

  const handleReset = () => {
    setStep(1);
    setAnalysis(null);
    setBuiltResult(null);
    setAudioBase64("");
    setAudioMimeType("");
  };

  return (
    <Dialog open={open} onClose={onClose} maxWidth="md" fullWidth>
      <DialogTitle disableTypography style={{ padding: "14px 20px" }}>
        <Box display="flex" alignItems="center" justifyContent="space-between">
          <Box display="flex" alignItems="center" style={{ gap: 10 }}>
            <Sparkles size={18} color="#2563eb" />
            <Typography variant="subtitle1" style={{ fontWeight: 700 }}>
              Criar com Roteiro ou Voz (IA Arquiteto)
            </Typography>
          </Box>
          <IconButton size="small" onClick={onClose}>
            <CloseIcon fontSize="small" />
          </IconButton>
        </Box>
      </DialogTitle>
      <Divider />
      <DialogContent style={{ padding: 20 }}>
        {step === 1 && (
          <Box display="flex" flexDirection="column" style={{ gap: 16 }}>
            <TextField
              label="Nome da Operação / Agente (opcional)"
              variant="outlined"
              size="small"
              fullWidth
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Ex: SDR Clínicas Omnichannel"
            />

            <Box>
              <Typography variant="caption" style={{ fontWeight: 700, display: "block", marginBottom: 6 }}>
                Canais-Alvo da Automação
              </Typography>
              <Box display="flex" flexWrap="wrap" style={{ gap: 6 }}>
                {CHANNEL_OPTIONS.map((ch) => (
                  <FormControlLabel
                    key={ch.key}
                    control={
                      <Checkbox
                        size="small"
                        color="primary"
                        checked={channels.includes(ch.key)}
                        onChange={() => toggleChannel(ch.key)}
                      />
                    }
                    label={<Typography variant="body2">{ch.label}</Typography>}
                  />
                ))}
              </Box>
            </Box>

            <TextField
              label="Descreva o roteiro completo (comportamento por canal, critérios e destino no funil)"
              variant="outlined"
              multiline
              minRows={5}
              fullWidth
              value={scriptText}
              onChange={(e) => setScriptText(e.target.value)}
              placeholder="Ex: Quero que nos comentários do Instagram com a palavra QUERO, responda agradecendo e envie uma DM perguntando o segmento da clínica. No WhatsApp, qualifique em 3 perguntas e mova para Em Qualificação..."
            />

            <Box display="flex" alignItems="center" justifyContent="space-between" flexWrap="wrap" style={{ gap: 10 }}>
              <Box display="flex" alignItems="center" style={{ gap: 8 }}>
                {!recording ? (
                  <Button
                    variant="outlined"
                    size="small"
                    startIcon={<MicIcon />}
                    onClick={handleStartRecording}
                    style={{ textTransform: "none", fontWeight: 600 }}
                  >
                    Gravar Comando de Voz
                  </Button>
                ) : (
                  <Button
                    variant="contained"
                    color="secondary"
                    size="small"
                    startIcon={<StopIcon />}
                    onClick={handleStopRecording}
                    style={{ textTransform: "none", fontWeight: 600 }}
                  >
                    Parar Gravação
                  </Button>
                )}
                {audioBase64 ? (
                  <Chip
                    size="small"
                    label="Áudio pronto para envio ao Gemini"
                    onDelete={() => {
                      setAudioBase64("");
                      setAudioMimeType("");
                    }}
                    color="primary"
                  />
                ) : null}
              </Box>

              <Button
                variant="contained"
                color="primary"
                disabled={analyzing || recording}
                onClick={handleAnalyze}
                startIcon={analyzing ? <CircularProgress size={16} color="inherit" /> : <Sparkles size={16} />}
                style={{ textTransform: "none", fontWeight: 600 }}
              >
                {analyzing ? "Auditando conexões e roteiro..." : "Analisar Roteiro e Conexões"}
              </Button>
            </Box>
          </Box>
        )}

        {step === 2 && analysis && (
          <Box display="flex" flexDirection="column" style={{ gap: 16 }}>
            {analysis.transcribedText ? (
              <Paper variant="outlined" style={{ padding: 12, borderRadius: 8 }}>
                <Typography variant="caption" style={{ fontWeight: 700, textTransform: "uppercase" }}>
                  Roteiro Consolidado
                </Typography>
                <Typography variant="body2" style={{ marginTop: 4, whiteSpace: "pre-wrap" }}>
                  {analysis.transcribedText}
                </Typography>
              </Paper>
            ) : null}

            {/* BLOCO A — STATUS DAS CONEXÕES */}
            <Box>
              <Typography variant="caption" style={{ fontWeight: 700, textTransform: "uppercase", display: "block", marginBottom: 8 }}>
                Bloco A — Auditoria de Conexões do CRM
              </Typography>
              <Box display="flex" flexDirection="column" style={{ gap: 8 }}>
                {(analysis.connectionAudit || []).map((item) => (
                  <Paper
                    key={item.channelKey}
                    variant="outlined"
                    style={{
                      padding: "10px 12px",
                      borderRadius: 8,
                      display: "flex",
                      alignItems: "center",
                      justifyContent: "space-between",
                      gap: 10,
                    }}
                  >
                    <Box display="flex" alignItems="center" style={{ gap: 8 }}>
                      {item.connected ? (
                        <CheckCircleOutline style={{ color: "#10b981", fontSize: 18 }} />
                      ) : (
                        <WarningIcon style={{ color: "#f59e0b", fontSize: 18 }} />
                      )}
                      <div>
                        <Typography variant="body2" style={{ fontWeight: 600 }}>
                          {item.label}
                        </Typography>
                        <Typography variant="caption" color="textSecondary">
                          {item.details}
                        </Typography>
                      </div>
                    </Box>
                    {!item.connected && (
                      <Button
                        size="small"
                        variant="outlined"
                        endIcon={<OpenInNewIcon fontSize="small" />}
                        onClick={() => window.open(item.managePath, "_blank", "noopener")}
                        style={{ textTransform: "none", fontWeight: 600 }}
                      >
                        Conectar agora
                      </Button>
                    )}
                  </Paper>
                ))}
              </Box>
            </Box>

            {/* BLOCO B — PERGUNTAS OBJETIVAS */}
            <Box>
              <Typography variant="caption" style={{ fontWeight: 700, textTransform: "uppercase", display: "block", marginBottom: 8 }}>
                Bloco B — Perguntas de Complementação
              </Typography>
              <Box display="flex" flexDirection="column" style={{ gap: 12 }}>
                {(analysis.questions || []).map((q, idx) => (
                  <TextField
                    key={q.id || idx}
                    label={`${idx + 1}. ${q.question}`}
                    placeholder={q.placeholder || ""}
                    variant="outlined"
                    size="small"
                    fullWidth
                    value={answers[q.id] || ""}
                    onChange={(e) =>
                      setAnswers((prev) => ({ ...prev, [q.id]: e.target.value }))
                    }
                  />
                ))}
              </Box>
            </Box>

            <Box display="flex" justifyContent="space-between" alignItems="center">
              <Button variant="outlined" onClick={() => setStep(1)} style={{ textTransform: "none" }}>
                Voltar ao Roteiro
              </Button>
              <Button
                variant="contained"
                color="primary"
                disabled={building}
                onClick={handleBuild}
                startIcon={building ? <CircularProgress size={16} color="inherit" /> : <Sparkles size={16} />}
                style={{ textTransform: "none", fontWeight: 600 }}
              >
                {building ? "Gerando Agente + Fluxo..." : "Gerar Agente + Fluxo"}
              </Button>
            </Box>
          </Box>
        )}

        {step === 3 && builtResult && (
          <Box display="flex" flexDirection="column" style={{ gap: 14 }}>
            <Paper variant="outlined" style={{ padding: 14, borderRadius: 10 }}>
              <Typography variant="subtitle2" style={{ fontWeight: 700, color: "#059669" }}>
                Estrutura Omnichannel Criada com Sucesso
              </Typography>
              {builtResult.prompt && (
                <Typography variant="body2" style={{ marginTop: 6 }}>
                  Agente: <strong>{builtResult.prompt.name}</strong> (ID #{builtResult.prompt.id})
                </Typography>
              )}
              {builtResult.flow && (
                <Typography variant="body2" style={{ marginTop: 4 }}>
                  Fluxo: <strong>{builtResult.flow.name}</strong> ({builtResult.flow.nodesCount} nós gerados)
                </Typography>
              )}
            </Paper>

            <Box display="flex" flexWrap="wrap" style={{ gap: 10 }}>
              {builtResult.flow && (
                <Button
                  variant="contained"
                  color="primary"
                  onClick={() => {
                    onClose();
                    history.push(`/flowbuilder/${builtResult.flow.id}`);
                  }}
                  style={{ textTransform: "none", fontWeight: 600 }}
                >
                  Abrir Fluxo, Refinar e Testar Simulação
                </Button>
              )}
              {builtResult.prompt && (
                <Button
                  variant="outlined"
                  onClick={() => {
                    onClose();
                    history.push(`/prompts/create/${builtResult.prompt.id}`);
                  }}
                  style={{ textTransform: "none", fontWeight: 600 }}
                >
                  Editar Agente de IA
                </Button>
              )}
              <Button variant="text" onClick={handleReset} style={{ textTransform: "none" }}>
                Criar Outro
              </Button>
            </Box>
          </Box>
        )}
      </DialogContent>
    </Dialog>
  );
}
