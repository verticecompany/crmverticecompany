import React, { useEffect, useRef, useState } from "react";
import {
  Box,
  Button,
  Chip,
  CircularProgress,
  Dialog,
  DialogContent,
  DialogTitle,
  Divider,
  IconButton,
  Paper,
  TextField,
  Typography,
} from "@material-ui/core";
import {
  Close as CloseIcon,
  Refresh as RefreshIcon,
  Send as SendIcon,
  PlayArrow as PlayArrowIcon,
} from "@material-ui/icons";
import api from "../../services/api";

function interpolateVars(text, vars) {
  let out = String(text || "");
  if (!vars || typeof vars !== "object") return out;
  Object.entries(vars).forEach(([k, v]) => {
    const val = String(v ?? "");
    out = out
      .replace(new RegExp(`\\$\\{${k}\\}`, "g"), val)
      .replace(new RegExp(`\\{\\{${k}\\}\\}`, "g"), val);
  });
  return out;
}

function getNodeLabel(node) {
  if (!node) return "—";
  const d = node.data || {};
  const t = d.typebotIntegration || {};
  return t.name || d.title || d.secction || d.variableName || node.type;
}

export default function FlowBuilderSimulatorModal({
  open,
  onClose,
  nodes = [],
  edges = [],
}) {
  const [messages, setMessages] = useState([]);
  const [logs, setLogs] = useState([]);
  const [variables, setVariables] = useState({});
  const [activeNode, setActiveNode] = useState(null);
  const [waitingMode, setWaitingMode] = useState(null); // "input" | "menu" | "ai" | "ended"
  const [menuOptions, setMenuOptions] = useState([]);
  const [userInput, setUserInput] = useState("");
  const [loadingAi, setLoadingAi] = useState(false);
  const [aiDebug, setAiDebug] = useState(null);
  const chatEndRef = useRef(null);

  const appendLog = (entry) => {
    setLogs((prev) => [
      ...prev,
      { ts: new Date().toLocaleTimeString(), ...entry },
    ]);
  };

  const appendMessage = (msg) => {
    setMessages((prev) => [...prev, msg]);
  };

  const findNextNode = (sourceId, preferredHandle) => {
    if (!sourceId) return null;
    let edge = null;
    if (preferredHandle) {
      edge = edges.find(
        (e) =>
          e.source === sourceId &&
          (e.sourceHandle === preferredHandle ||
            e.sourceHandle === `a${preferredHandle}`)
      );
    }
    if (!edge) {
      edge = edges.find((e) => e.source === sourceId);
    }
    if (!edge) return null;
    return nodes.find((n) => n.id === edge.target) || null;
  };

  const callAiNode = async (node, userText, currentVars, currentMsgs) => {
    setLoadingAi(true);
    setWaitingMode("ai");
    try {
      const history = currentMsgs
        .filter((m) => m.sender === "user" || m.sender === "bot")
        .slice(-12)
        .map((m) => ({
          role: m.sender === "user" ? "user" : "assistant",
          content: m.text,
        }));

      const { data } = await api.post("/flowbuilder/simulate-ai", {
        nodeType: node.type,
        nodeData: node.data || {},
        userMessage: userText || "Olá",
        history,
        variables: currentVars,
      });

      const replyText = data?.reply || "(Sem resposta da IA)";
      appendMessage({
        sender: "bot",
        text: replyText,
        meta: `${data?.provider || node.type} · ${data?.modelUsed || "modelo padrão"} (${data?.latencyMs || 0}ms)`,
      });
      setAiDebug({
        provider: data?.provider || node.type,
        modelUsed: data?.modelUsed || "—",
        latencyMs: data?.latencyMs || 0,
        promptPreview: data?.promptPreview || "",
        reply: replyText,
      });
      appendLog({
        type: node.type,
        nodeId: node.id,
        detail: `IA (${data?.provider || node.type} / ${data?.modelUsed || "padrão"}) respondeu em ${data?.latencyMs || 0}ms`,
      });
    } catch (err) {
      const errMsg =
        err?.response?.data?.message ||
        err?.response?.data?.error ||
        err?.message ||
        "Falha ao executar nó de IA";
      appendMessage({
        sender: "system",
        text: `Erro na IA (${node.type}): ${errMsg}`,
      });
      appendLog({
        type: "error",
        nodeId: node.id,
        detail: `Erro IA: ${errMsg}`,
      });
    } finally {
      setLoadingAi(false);
    }
  };

  const stepFromNode = async (startNode, currentVars, currentMsgs, visited = new Set()) => {
    let curr = startNode;
    let vars = { ...currentVars };
    let msgs = [...currentMsgs];
    let guard = 0;

    while (curr && guard < 30) {
      guard += 1;
      if (visited.has(curr.id) && curr.type !== "openai" && curr.type !== "gemini") {
        appendLog({
          type: "loop",
          nodeId: curr.id,
          detail: "Loop detectado na simulação — execução pausada.",
        });
        setWaitingMode("ended");
        return;
      }
      visited.add(curr.id);
      setActiveNode(curr);
      const d = curr.data || {};

      if (curr.type === "start") {
        appendLog({
          type: "start",
          nodeId: curr.id,
          detail: "Fluxo iniciado pelo nó Início.",
        });
        curr = findNextNode(curr.id);
        continue;
      }

      if (curr.type === "message") {
        const text = interpolateVars(d.label || d.message || "(Mensagem vazia)", vars);
        const m = { sender: "bot", text };
        msgs.push(m);
        appendMessage(m);
        appendLog({
          type: "message",
          nodeId: curr.id,
          detail: `Mensagem enviada: "${text.slice(0, 60)}"`,
        });
        curr = findNextNode(curr.id);
        continue;
      }

      if (curr.type === "singleBlock") {
        const seq = Array.isArray(d.seq) ? d.seq : [];
        const elements = Array.isArray(d.elements) ? d.elements : [];
        seq.forEach((stepId) => {
          const el = elements.find((item) => item.number === stepId);
          if (!el) return;
          if (el.type === "message") {
            const text = interpolateVars(el.value || "", vars);
            const m = { sender: "bot", text };
            msgs.push(m);
            appendMessage(m);
          } else if (el.type === "interval") {
            appendMessage({
              sender: "system",
              text: `Intervalo simulado: ${el.value || 0}s`,
            });
          } else {
            appendMessage({
              sender: "system",
              text: `[Mídia simulada: ${el.type}] ${el.original || el.value || ""}`,
            });
          }
        });
        appendLog({
          type: "singleBlock",
          nodeId: curr.id,
          detail: `Bloco único executado (${seq.length} item(ns)).`,
        });
        curr = findNextNode(curr.id);
        continue;
      }

      if (curr.type === "interval") {
        const sec = d.sec || d.interval || 2;
        appendMessage({
          sender: "system",
          text: `Intervalo simulado de ${sec}s`,
        });
        appendLog({
          type: "interval",
          nodeId: curr.id,
          detail: `Pausa simulada (${sec}s).`,
        });
        curr = findNextNode(curr.id);
        continue;
      }

      if (curr.type === "variable") {
        if (d.variableName) {
          vars = {
            ...vars,
            [d.variableName]: interpolateVars(d.variableValue || "", vars),
          };
          setVariables(vars);
        }
        appendLog({
          type: "variable",
          nodeId: curr.id,
          detail: `Variável definida: ${d.variableName || "—"} = ${vars[d.variableName] || ""}`,
        });
        curr = findNextNode(curr.id);
        continue;
      }

      if (curr.type === "randomizer") {
        const pct = Number(d.percent ?? 50);
        const roll = Math.random() * 100;
        const handle = roll <= pct ? "a" : "b";
        appendLog({
          type: "randomizer",
          nodeId: curr.id,
          detail: `Randomizador (${pct}%): caminho "${handle}" sorteado.`,
        });
        curr = findNextNode(curr.id, handle);
        continue;
      }

      if (curr.type === "menu") {
        const text = interpolateVars(d.message || "Escolha uma opção:", vars);
        const opts = Array.isArray(d.arrayOption) ? d.arrayOption : [];
        const m = { sender: "bot", text };
        msgs.push(m);
        appendMessage(m);
        setMenuOptions(opts);
        setWaitingMode("menu");
        appendLog({
          type: "menu",
          nodeId: curr.id,
          detail: `Menu exibido com ${opts.length} opção(ões). Aguardando escolha.`,
        });
        return;
      }

      if (curr.type === "input") {
        const q = interpolateVars(d.question || "Informe um valor:", vars);
        const m = { sender: "bot", text: q };
        msgs.push(m);
        appendMessage(m);
        setMenuOptions([]);
        setWaitingMode("input");
        appendLog({
          type: "input",
          nodeId: curr.id,
          detail: `Aguardando resposta para variável "${d.variableName || "input"}".`,
        });
        return;
      }

      if (curr.type === "openai" || curr.type === "gemini") {
        setMenuOptions([]);
        const lastUser = [...msgs].reverse().find((m) => m.sender === "user");
        await callAiNode(curr, lastUser?.text || "Olá", vars, msgs);
        return;
      }

      if (["img", "audio", "video"].includes(curr.type)) {
        appendMessage({
          sender: "system",
          text: `[Mídia simulada (${curr.type})]: ${d.url || d.caption || "arquivo anexado"}`,
        });
        appendLog({
          type: curr.type,
          nodeId: curr.id,
          detail: `Mídia (${curr.type}) simulada em dry-run.`,
        });
        curr = findNextNode(curr.id);
        continue;
      }

      // ticket, tag, removeTag, switchFlow, attendant, httpRequest -> Dry-Run
      appendLog({
        type: curr.type,
        nodeId: curr.id,
        detail: `[Dry-Run] Ação "${curr.type}" simulada sem alterar produção.`,
      });
      curr = findNextNode(curr.id);
    }

    setWaitingMode("ended");
    appendMessage({
      sender: "system",
      text: "Fim do caminho do fluxo.",
    });
  };

  const resetSimulation = () => {
    setMessages([]);
    setLogs([]);
    setVariables({});
    setMenuOptions([]);
    setAiDebug(null);
    setUserInput("");
    setWaitingMode(null);

    const startNode = nodes.find((n) => n.type === "start") || nodes[0];
    if (!startNode) {
      setActiveNode(null);
      setWaitingMode("ended");
      setMessages([{ sender: "system", text: "Nenhum nó encontrado no fluxo." }]);
      return;
    }
    stepFromNode(startNode, {}, []);
  };

  useEffect(() => {
    if (open) {
      resetSimulation();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open]);

  useEffect(() => {
    if (chatEndRef.current) {
      chatEndRef.current.scrollIntoView({ behavior: "smooth" });
    }
  }, [messages, loadingAi]);

  const handleMenuChoice = (option) => {
    if (!activeNode) return;
    const label = `${option.number} - ${option.value || ""}`.trim();
    const userMsg = { sender: "user", text: label };
    const nextMsgs = [...messages, userMsg];
    appendMessage(userMsg);
    setMenuOptions([]);
    appendLog({
      type: "user",
      nodeId: activeNode.id,
      detail: `Lead selecionou opção ${option.number} (${option.value || ""}).`,
    });
    const next = findNextNode(activeNode.id, String(option.number));
    if (!next) {
      setWaitingMode("ended");
      appendMessage({ sender: "system", text: "Sem saída conectada para esta opção." });
      return;
    }
    stepFromNode(next, variables, nextMsgs);
  };

  const handleSendText = async () => {
    const text = userInput.trim();
    if (!text || loadingAi) return;
    setUserInput("");

    const userMsg = { sender: "user", text };
    const nextMsgs = [...messages, userMsg];
    appendMessage(userMsg);

    if (!activeNode) return;

    if (waitingMode === "menu") {
      const matched = menuOptions.find(
        (opt) =>
          String(opt.number) === text ||
          String(opt.value || "").toLowerCase() === text.toLowerCase()
      );
      if (matched) {
        setMenuOptions([]);
        const next = findNextNode(activeNode.id, String(matched.number));
        if (next) {
          stepFromNode(next, variables, nextMsgs);
          return;
        }
      }
      appendMessage({
        sender: "system",
        text: "Opção inválida. Selecione um número do menu acima.",
      });
      return;
    }

    if (waitingMode === "input") {
      const varName = activeNode.data?.variableName || "resposta";
      const nextVars = { ...variables, [varName]: text };
      setVariables(nextVars);
      appendLog({
        type: "input",
        nodeId: activeNode.id,
        detail: `Variável capturada: ${varName} = "${text}"`,
      });
      const next = findNextNode(activeNode.id);
      if (!next) {
        setWaitingMode("ended");
        appendMessage({ sender: "system", text: "Fluxo concluído após Input." });
        return;
      }
      stepFromNode(next, nextVars, nextMsgs);
      return;
    }

    if (waitingMode === "ai") {
      await callAiNode(activeNode, text, variables, nextMsgs);
    }
  };

  return (
    <Dialog open={open} onClose={onClose} maxWidth="lg" fullWidth>
      <DialogTitle disableTypography style={{ padding: "12px 20px" }}>
        <Box display="flex" alignItems="center" justifyContent="space-between" flexWrap="wrap" style={{ gap: 8 }}>
          <Box display="flex" alignItems="center" style={{ gap: 10 }}>
            <PlayArrowIcon color="primary" />
            <Typography variant="subtitle1" style={{ fontWeight: 700 }}>
              Testar Fluxo & IA (Sandbox Dry-Run)
            </Typography>
            <Chip
              size="small"
              label="Simulação isolada — sem envio real"
              style={{
                backgroundColor: "rgba(16,185,129,0.14)",
                color: "#059669",
                fontWeight: 600,
              }}
            />
          </Box>
          <Box display="flex" alignItems="center" style={{ gap: 8 }}>
            <Button
              size="small"
              variant="outlined"
              startIcon={<RefreshIcon />}
              onClick={resetSimulation}
              style={{ textTransform: "none", fontWeight: 600 }}
            >
              Reiniciar Teste
            </Button>
            <IconButton size="small" onClick={onClose}>
              <CloseIcon fontSize="small" />
            </IconButton>
          </Box>
        </Box>
      </DialogTitle>
      <Divider />
      <DialogContent style={{ padding: 16 }}>
        <Box
          style={{
            display: "grid",
            gridTemplateColumns: "minmax(0, 1.3fr) minmax(280px, 1fr)",
            gap: 16,
            minHeight: 460,
          }}
        >
          {/* ESQUERDA: CHAT INTERATIVO */}
          <Paper
            variant="outlined"
            style={{
              display: "flex",
              flexDirection: "column",
              borderRadius: 10,
              overflow: "hidden",
              height: 480,
            }}
          >
            <Box style={{ flex: 1, overflowY: "auto", padding: 14, display: "flex", flexDirection: "column", gap: 10 }}>
              {messages.map((m, idx) => {
                if (m.sender === "system") {
                  return (
                    <Typography
                      key={idx}
                      variant="caption"
                      color="textSecondary"
                      style={{ textAlign: "center", fontStyle: "italic" }}
                    >
                      {m.text}
                    </Typography>
                  );
                }
                const isUser = m.sender === "user";
                return (
                  <Box
                    key={idx}
                    alignSelf={isUser ? "flex-end" : "flex-start"}
                    style={{
                      maxWidth: "82%",
                      padding: "8px 12px",
                      borderRadius: 10,
                      backgroundColor: isUser ? "#2563eb" : "rgba(148,163,184,0.16)",
                      color: isUser ? "#ffffff" : "inherit",
                      whiteSpace: "pre-wrap",
                      fontSize: 13,
                    }}
                  >
                    <div>{m.text}</div>
                    {m.meta ? (
                      <Typography
                        variant="caption"
                        style={{ display: "block", marginTop: 4, opacity: 0.75, fontSize: 10 }}
                      >
                        {m.meta}
                      </Typography>
                    ) : null}
                  </Box>
                );
              })}

              {menuOptions.length > 0 && (
                <Box display="flex" flexWrap="wrap" style={{ gap: 6, marginTop: 4 }}>
                  {menuOptions.map((opt) => (
                    <Button
                      key={opt.number}
                      size="small"
                      variant="outlined"
                      color="primary"
                      onClick={() => handleMenuChoice(opt)}
                      style={{ textTransform: "none", borderRadius: 8 }}
                    >
                      {opt.number}. {opt.value}
                    </Button>
                  ))}
                </Box>
              )}

              {loadingAi && (
                <Box display="flex" alignItems="center" style={{ gap: 8 }}>
                  <CircularProgress size={16} />
                  <Typography variant="caption" color="textSecondary">
                    Executando nó de IA...
                  </Typography>
                </Box>
              )}
              <div ref={chatEndRef} />
            </Box>

            <Divider />
            <Box display="flex" alignItems="center" style={{ padding: 10, gap: 8 }}>
              <TextField
                fullWidth
                size="small"
                variant="outlined"
                placeholder={
                  waitingMode === "ended"
                    ? "Fluxo encerrado — clique em Reiniciar Teste"
                    : "Digite uma mensagem como se fosse o lead..."
                }
                value={userInput}
                disabled={waitingMode === "ended" || loadingAi}
                onChange={(e) => setUserInput(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Enter" && !e.shiftKey) {
                    e.preventDefault();
                    handleSendText();
                  }
                }}
              />
              <Button
                variant="contained"
                color="primary"
                disabled={!userInput.trim() || waitingMode === "ended" || loadingAi}
                onClick={handleSendText}
                endIcon={<SendIcon />}
                style={{ textTransform: "none", fontWeight: 600 }}
              >
                Enviar
              </Button>
            </Box>
          </Paper>

          {/* DIREITA: DIAGNÓSTICO E LOGS */}
          <Paper
            variant="outlined"
            style={{
              display: "flex",
              flexDirection: "column",
              borderRadius: 10,
              padding: 14,
              gap: 12,
              height: 480,
              overflowY: "auto",
            }}
          >
            <Box>
              <Typography variant="caption" style={{ fontWeight: 700, textTransform: "uppercase" }}>
                Nó Ativo Atual
              </Typography>
              <Box mt={0.5} display="flex" alignItems="center" flexWrap="wrap" style={{ gap: 6 }}>
                <Chip
                  size="small"
                  color="primary"
                  label={activeNode ? `${activeNode.type} (${activeNode.id})` : "Nenhum"}
                />
                {activeNode ? (
                  <Typography variant="caption" color="textSecondary">
                    {getNodeLabel(activeNode)}
                  </Typography>
                ) : null}
              </Box>
            </Box>

            <Divider />

            <Box>
              <Typography variant="caption" style={{ fontWeight: 700, textTransform: "uppercase" }}>
                Variáveis Capturadas (Input / Variável)
              </Typography>
              {Object.keys(variables).length === 0 ? (
                <Typography variant="caption" color="textSecondary" style={{ display: "block", marginTop: 4 }}>
                  Nenhuma variável capturada até o momento.
                </Typography>
              ) : (
                <Box mt={0.5} display="flex" flexDirection="column" style={{ gap: 4 }}>
                  {Object.entries(variables).map(([k, v]) => (
                    <Typography key={k} variant="caption" style={{ fontFamily: "monospace" }}>
                      <strong>{k}</strong>: {String(v)}
                    </Typography>
                  ))}
                </Box>
              )}
            </Box>

            {aiDebug && (
              <>
                <Divider />
                <Box>
                  <Typography variant="caption" style={{ fontWeight: 700, textTransform: "uppercase" }}>
                    Diagnóstico da IA ({aiDebug.provider} · {aiDebug.modelUsed})
                  </Typography>
                  <Typography
                    variant="caption"
                    color="textSecondary"
                    style={{
                      display: "block",
                      marginTop: 4,
                      whiteSpace: "pre-wrap",
                      maxHeight: 90,
                      overflowY: "auto",
                      background: "rgba(148,163,184,0.1)",
                      padding: 6,
                      borderRadius: 6,
                    }}
                  >
                    Prompt: {aiDebug.promptPreview}
                  </Typography>
                </Box>
              </>
            )}

            <Divider />

            <Box style={{ flex: 1 }}>
              <Typography variant="caption" style={{ fontWeight: 700, textTransform: "uppercase" }}>
                Trilha de Execução (Logs)
              </Typography>
              <Box mt={0.5} display="flex" flexDirection="column" style={{ gap: 6 }}>
                {logs.map((l, i) => (
                  <Typography key={i} variant="caption" style={{ fontSize: 11, lineHeight: 1.35 }}>
                    <span style={{ opacity: 0.6 }}>[{l.ts}]</span>{" "}
                    <strong>[{l.type}]</strong> {l.detail}
                  </Typography>
                ))}
              </Box>
            </Box>
          </Paper>
        </Box>
      </DialogContent>
    </Dialog>
  );
}
