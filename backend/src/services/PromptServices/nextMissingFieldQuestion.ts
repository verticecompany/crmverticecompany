import Contact from "../../models/Contact";
import Prompt from "../../models/Prompt";
import PromptSmartAction from "../../models/PromptSmartAction";
import Ticket from "../../models/Ticket";
import logger from "../../utils/logger";
import { smartActionWhereForRuntime } from "../../providers/anthropic/utils/smartActionScope";
import { normalizeTicketDataWebhook } from "../AgentProactiveServices/agentProactiveTicketState";
import { resolveGroupNoticeSummaryFields, SummaryFieldKey, SUMMARY_FIELD_KEYS } from "./resolveGroupNoticeFields";

const QUESTIONS: Record<SummaryFieldKey, string> = {
  carro: "Qual é o carro (marca, modelo e ano)?",
  lugares_banco: "Quantos lugares tem o carro e o banco traseiro é inteiro ou dividido?",
  material: "Qual material você prefere para a capa, como courvin ou tecido?",
  tipo_capa: "Você quer a capa igual à original ou em outro estilo?",
  dia_periodo: "Qual dia e período fica melhor para você vir na loja?"
};

/**
 * Última saída quando a trava bloqueou a resposta e o reprocesso pela LLM também falhou:
 * a próxima pergunta montada pelo código. Só para o agente de capas (tem a ação de aviso
 * ao grupo e fala de capa); para os demais devolve null.
 */
export async function buildNextMissingFieldQuestion(params: {
  prompt: Prompt;
  ticket: Ticket;
  contact: Contact;
}): Promise<string | null> {
  try {
    if (!/capa/i.test(String((params.prompt as any)?.prompt || ""))) return null;
    const action = await PromptSmartAction.findOne({
      where: {
        ...(smartActionWhereForRuntime(params.prompt, params.ticket.companyId) as any),
        slug: "avisar_grupo_whatsapp"
      }
    });
    if (!action || action.enabled === false) return null;
    const dw = normalizeTicketDataWebhook((params.ticket as any).dataWebhook) as Record<string, any>;
    const fields = await resolveGroupNoticeSummaryFields({
      ticket: params.ticket,
      prompt: params.prompt,
      toolCallFields: {},
      knownFacts: dw?.agentState?.conversationalMemory?.knownFacts || null
    });
    const missing = SUMMARY_FIELD_KEYS.find(key => !fields[key]);
    if (missing) return `Anotado! ${QUESTIONS[missing]}`;
    return "Anotei tudo certinho. O Marionildo já confirma os detalhes com você 😊";
  } catch (e) {
    logger.warn(`[OUTBOUND-GUARD] falha ao montar a próxima pergunta ticket=${params.ticket.id}`, e as any);
    return null;
  }
}
