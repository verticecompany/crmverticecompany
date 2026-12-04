import React, { useMemo } from "react";
import { Box, Typography, useTheme } from "@material-ui/core";
import { LobeGroqIcon } from "../../../components/LobeBrandIcon";
import { useIntegrationAsideCardStyles } from "../../../pages/Connections/integrationAsideCardStyles";
import { groqModelInfo } from "../../../pages/Prompts/agentModelCatalog";
import { groqModelLabel } from "../models";

function getGroqModelMeta(modelId) {
  const info = groqModelInfo?.[modelId];
  if (info) {
    return {
      title: info.title,
      desc: info.desc,
      context: info.context,
      speed: info.speed,
      quality: info.quality,
      cost: info.cost
    };
  }
  return {
    title: groqModelLabel(modelId),
    desc: "Modelo GroqCloud com cota gratuita (console.groq.com) para agentes e Brain.AI.",
    context: "128K",
    speed: "Ultrarrápido",
    quality: "Alta",
    cost: "Grátis / Baixo"
  };
}

export default function GroqIntegrationSidePanel({
  defaultModel,
  scope = "Pessoal",
  enabled = false,
  hasGroqKey = false,
  wrapPaper = true
}) {
  const cardClasses = useIntegrationAsideCardStyles();
  const theme = useTheme();
  const meta = getGroqModelMeta(defaultModel);

  const steps = useMemo(
    () => [
      {
        title: "Plano gratuito sem cartão",
        body: "A GroqCloud oferece cota gratuita (30 req/min e 1.000 req/dia) gerando sua chave em console.groq.com/keys."
      },
      {
        title: "Velocidade LPU",
        body: `Perfil ${meta.speed} — ideal para atendimento no WhatsApp e respostas instantâneas.`
      },
      {
        title: "Qualidade & Contexto",
        body: `${meta.quality} · janela de ${meta.context} tokens.`
      },
      {
        title: "Escopo e provider",
        body: `Provider GroqCloud · escopo ${scope || "Pessoal"}${
          enabled ? " · integração ativa" : " · integração inativa"
        }.`
      },
      {
        title: "Status da API Key",
        body: hasGroqKey
          ? enabled
            ? "API Key informada e integração ativa — agentes e Brain podem usar este modelo."
            : "API Key informada, mas a integração está desativada. Ative em Conexões → Groq."
          : "Informe a API Key da GroqCloud em Conexões → Groq e salve."
      }
    ],
    [meta, scope, enabled, hasGroqKey]
  );

  const body = (
    <Box className={cardClasses.root}>
      <div className={cardClasses.head}>
        <LobeGroqIcon size={32} />
        <div>
          <Typography
            className={cardClasses.headTitle}
            style={{ color: theme.palette.text.primary }}
          >
            {meta.title}
          </Typography>
          <Typography className={cardClasses.headSub} color="textSecondary">
            {meta.desc}
          </Typography>
        </div>
      </div>
      <ol className={cardClasses.steps}>
        {steps.map((s) => (
          <li key={s.title} className={cardClasses.step}>
            <Typography className={cardClasses.stepTitle}>{s.title}</Typography>
            <Typography className={cardClasses.stepBody}>{s.body}</Typography>
          </li>
        ))}
      </ol>
    </Box>
  );

  if (!wrapPaper) return body;
  return body;
}
