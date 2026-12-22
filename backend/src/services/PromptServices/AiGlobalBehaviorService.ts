import Setting from "../../models/Setting";

export interface AiGlobalBehaviorRules {
  conversationContinuity: boolean;
  continuityWindowHours: number;
  noDuplicateGreeting: boolean;
  noRepeatAnsweredQuestions: boolean;
  recurringContactCrossAgent: boolean;
  firstNameOnly: boolean;
  respectHumanHandoff: boolean;
  handoffPauseMinutes: number;
  schedulingRequireExplicitDateService: boolean;
  consistentPersonaAcrossChannels: boolean;
}

export const DEFAULT_AI_GLOBAL_BEHAVIOR_RULES: AiGlobalBehaviorRules = {
  conversationContinuity: true,
  continuityWindowHours: 24,
  noDuplicateGreeting: true,
  noRepeatAnsweredQuestions: true,
  recurringContactCrossAgent: true,
  firstNameOnly: true,
  respectHumanHandoff: true,
  handoffPauseMinutes: 30,
  schedulingRequireExplicitDateService: true,
  consistentPersonaAcrossChannels: true
};

const SETTING_KEY = "ai_global_behavior_rules";

export const getCompanyAiGlobalBehaviorRules = async (
  companyId: number
): Promise<AiGlobalBehaviorRules> => {
  try {
    const row = await Setting.findOne({
      where: { companyId, key: SETTING_KEY }
    });
    if (!row?.value) return { ...DEFAULT_AI_GLOBAL_BEHAVIOR_RULES };
    const parsed = JSON.parse(row.value);
    return {
      ...DEFAULT_AI_GLOBAL_BEHAVIOR_RULES,
      ...(parsed && typeof parsed === "object" ? parsed : {})
    };
  } catch {
    return { ...DEFAULT_AI_GLOBAL_BEHAVIOR_RULES };
  }
};

export const saveCompanyAiGlobalBehaviorRules = async (
  companyId: number,
  patch: Partial<AiGlobalBehaviorRules>
): Promise<AiGlobalBehaviorRules> => {
  const current = await getCompanyAiGlobalBehaviorRules(companyId);
  const next: AiGlobalBehaviorRules = {
    ...current,
    ...(patch && typeof patch === "object" ? patch : {}),
    continuityWindowHours: Math.min(
      168,
      Math.max(1, Number(patch?.continuityWindowHours ?? current.continuityWindowHours) || 24)
    ),
    handoffPauseMinutes: Math.min(
      1440,
      Math.max(1, Number(patch?.handoffPauseMinutes ?? current.handoffPauseMinutes) || 30)
    )
  };

  const existing = await Setting.findOne({
    where: { companyId, key: SETTING_KEY }
  });
  const serialized = JSON.stringify(next);
  if (existing) {
    await existing.update({ value: serialized });
  } else {
    await Setting.create({ companyId, key: SETTING_KEY, value: serialized } as any);
  }
  return next;
};

export const AI_AGENT_STARTER_TEMPLATES = [
  {
    id: "orquestrador_comercial",
    name: "Orquestrador Comercial",
    category: "Orquestração",
    description:
      "Coordena a recepção inicial, identifica a necessidade do lead e direciona para especialistas ou atendimento humano com resumo no CRM.",
    v2: {
      schemaVersion: 2,
      agent: {
        name: "Orquestrador Comercial",
        objective: "Recepcionar, identificar a necessidade principal e rotear com agilidade sem repetir perguntas."
      },
      generalRules:
        "Use frases curtas e cordiais. Nunca repita perguntas já respondidas no histórico. Sempre garanta oportunidade no funil CRM ao transferir.",
      attendance: {
        script:
          "Cumprimente pelo primeiro nome.\nEntenda se o contato busca orçamento, agendamento ou suporte.\n# ETAPA 2\nColete nome e necessidade objetiva e acione /transferirchamado."
      },
      orchestration: {
        agentTier: "orchestrator",
        ensureOpportunityOnHandoff: true,
        crmAutoSummaryOnHandoff: true,
        transferKeywords: ["falar com humano", "atendente", "vendedor"],
        closureKeywords: ["encerrar", "obrigado, era só isso"]
      }
    }
  },
  {
    id: "qualificador_sdr",
    name: "Agente de Qualificação SDR",
    category: "Vendas",
    description:
      "Qualifica leads com perguntas estratégicas, registra score/interesse no funil CRM e prepara passagem quente para o vendedor.",
    v2: {
      schemaVersion: 2,
      agent: {
        name: "Qualificador SDR",
        objective: "Qualificar perfil, urgência e interesse do lead antes de passar ao consultor."
      },
      generalRules:
        "Faça no máximo 1 pergunta por vez. Adapte exemplos à resposta do cliente e nunca informe preços fora do catálogo.",
      attendance: {
        script:
          "Dê boas-vindas e pergunte qual solução o lead procura.\n---\nPergunte prazo/urgência e cidade/empresa.\n---\nConfirme os dados e transfira para o time comercial."
      },
      orchestration: {
        agentTier: "specialist",
        ensureOpportunityOnHandoff: true,
        crmAutoSummaryOnHandoff: true,
        transferKeywords: ["fechar agora", "proposta", "consultor"],
        closureKeywords: ["sem interesse", "agora não"]
      }
    }
  },
  {
    id: "agendamento_consultivo",
    name: "Agente de Agendamento",
    category: "Agendamento",
    description:
      "Confirma serviço, data e horário disponíveis de forma explícita e garante registro na agenda e CRM.",
    v2: {
      schemaVersion: 2,
      agent: {
        name: "Consultor de Agendamento",
        objective: "Agendar reuniões ou atendimentos confirmando serviço, dia e horário explícitos."
      },
      generalRules:
        "Sempre peça confirmação explícita de data e horário antes de concluir. Recusas ou adiamentos ('talvez depois') não confirmam agenda.",
      attendance: {
        script:
          "Pergunte qual serviço deseja agendar e a preferência de dia/período.\n---\nOfereça horários disponíveis e confirme antes de finalizar."
      },
      orchestration: {
        agentTier: "specialist",
        ensureOpportunityOnHandoff: true,
        crmAutoSummaryOnHandoff: true,
        transferKeywords: ["remarcar com humano", "atendente"],
        closureKeywords: ["tudo certo", "até lá"]
      }
    }
  },
  {
    id: "cadencia_followup",
    name: "Agente de Cadência & Follow-up",
    category: "Reengajamento",
    description:
      "Retoma contatos parados no funil CRM sem parecer robótico, respeitando janela de continuidade e enviando retorno ao comercial.",
    v2: {
      schemaVersion: 2,
      agent: {
        name: "Agente de Follow-up",
        objective: "Reaquecer leads sem atividade recente com abordagem consultiva e natural."
      },
      generalRules:
        "Considere o histórico anterior para não repetir a saudação inicial. Se o cliente pedir pausa, encerre com cordialidade.",
      attendance: {
        script:
          "Retome o assunto do último contato de forma leve e pergunte se ainda faz sentido avançar nesta semana."
      },
      orchestration: {
        agentTier: "specialist",
        ensureOpportunityOnHandoff: true,
        crmAutoSummaryOnHandoff: true,
        transferKeywords: ["sim, quero avançar", "enviar proposta"],
        closureKeywords: ["não tenho mais interesse", "parar mensagens"]
      }
    }
  }
];
