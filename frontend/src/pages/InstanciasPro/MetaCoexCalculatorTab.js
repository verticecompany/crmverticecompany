import React, { useEffect, useState } from "react";
import { Box, Button, Paper, TextField, Typography } from "@material-ui/core";
import phase4Service from "../../services/phase4Service";

export default function MetaCoexCalculatorTab() {
  const [input, setInput] = useState({
    marketingQty: 1000,
    utilityQty: 1500,
    authQty: 300,
    serviceQty: 2500,
    smsQty: 200,
    usdToBrl: 5.8,
    coexInboundPct: 35
  });
  const [result, setResult] = useState(null);

  const simulate = async () => {
    try {
      const res = await phase4Service.calculateMetaCoex(input);
      setResult(res);
    } catch {
      /* ignore */
    }
  };

  useEffect(() => {
    simulate();
  }, []);

  return (
    <Box display="grid" style={{ gap: 16 }}>
      <Paper style={{ padding: 16 }}>
        <Typography variant="subtitle1" style={{ fontWeight: 700, marginBottom: 12 }}>
          Calculadoras Meta Oficial & COEX+ (Coexistência WhatsApp Business App + Cloud API)
        </Typography>
        <Box display="grid" style={{ gap: 12, gridTemplateColumns: "repeat(auto-fit, minmax(170px, 1fr))" }}>
          <TextField label="Marketing (mês)" type="number" size="small" variant="outlined" value={input.marketingQty} onChange={(e) => setInput({ ...input, marketingQty: Number(e.target.value) })} />
          <TextField label="Utilidade (mês)" type="number" size="small" variant="outlined" value={input.utilityQty} onChange={(e) => setInput({ ...input, utilityQty: Number(e.target.value) })} />
          <TextField label="Autenticação (mês)" type="number" size="small" variant="outlined" value={input.authQty} onChange={(e) => setInput({ ...input, authQty: Number(e.target.value) })} />
          <TextField label="Serviço 24h (gratuito)" type="number" size="small" variant="outlined" value={input.serviceQty} onChange={(e) => setInput({ ...input, serviceQty: Number(e.target.value) })} />
          <TextField label="SMS (mês)" type="number" size="small" variant="outlined" value={input.smsQty} onChange={(e) => setInput({ ...input, smsQty: Number(e.target.value) })} />
          <TextField label="Retenção COEX+ (%)" type="number" size="small" variant="outlined" value={input.coexInboundPct} onChange={(e) => setInput({ ...input, coexInboundPct: Number(e.target.value) })} />
          <TextField label="Dólar (R$)" type="number" size="small" variant="outlined" value={input.usdToBrl} onChange={(e) => setInput({ ...input, usdToBrl: Number(e.target.value) })} />
          <Button variant="contained" color="primary" onClick={simulate}>Simular Custos</Button>
        </Box>
      </Paper>

      {result && (
        <Box display="grid" style={{ gap: 12, gridTemplateColumns: "repeat(auto-fit, minmax(210px, 1fr))" }}>
          <Paper style={{ padding: 16 }}>
            <Typography variant="caption" color="textSecondary">Custo Padrão Estimado</Typography>
            <Typography variant="h5" style={{ fontWeight: 700 }}>R$ {Number(result.totalBrl).toFixed(2)}</Typography>
            <Typography variant="caption">US$ {Number(result.totalUsd).toFixed(2)}</Typography>
          </Paper>
          <Paper style={{ padding: 16 }}>
            <Typography variant="caption" color="textSecondary">Economia com COEX+</Typography>
            <Typography variant="h5" style={{ fontWeight: 700, color: "#15803D" }}>
              - R$ {Number(result.coex?.estimatedCoexSavingsBrl || 0).toFixed(2)}
            </Typography>
            <Typography variant="caption">
              Líquido COEX+: R$ {Number(result.coex?.netProjectedBrl || 0).toFixed(2)}
            </Typography>
          </Paper>
          <Paper style={{ padding: 16 }}>
            <Typography variant="caption" color="textSecondary">Tier Meta Recomendado</Typography>
            <Typography variant="h5" style={{ fontWeight: 700, color: "#1D4ED8" }}>
              {result.capacity?.recommendedTier}
            </Typography>
            <Typography variant="caption">~{result.capacity?.estimatedDailyVolume} conversas/dia</Typography>
          </Paper>
        </Box>
      )}
    </Box>
  );
}
