import { Op } from "sequelize";
import { sub } from "date-fns";

import Contact from "../../models/Contact";
import Ticket from "../../models/Ticket";
import ShowTicketService from "./ShowTicketService";
import { isNil } from "lodash";
import { getIO } from "../../libs/socket";
import { isHumanAttendantTicket } from "../../helpers/ticketHumanAccept";
import Whatsapp from "../../models/Whatsapp";
import CreateLogTicketService from "./CreateLogTicketService";
import AppError from "../../errors/AppError";
import ContactWallet from "../../models/ContactWallet";
import ShowContactService from "../ContactServices/ShowContactService";
import logger from "../../utils/logger";
import { normalizeTicketDataWebhook } from "../AgentProactiveServices/agentProactiveTicketState";
import { whatsappHasConnectionAgent } from "../../providers/anthropic/services/resolveConnectionAgent";
import { runWithTicketLock } from "../../helpers/metaTicketLock";

const OPEN_STATUSES = ["open", "pending", "group", "chatbot", "nps", "lgpd"] as const;

// Pedido de 31/12/2026: bot automático só para contato cadastrado a partir de hoje,
// 2026-12-31 00:00 America/Sao_Paulo (= 03:00 UTC, sem horário de verão no Brasil).
const NEW_CONTACTS_BOT_CUTOFF = new Date("2026-12-31T03:00:00.000Z");

/** Fecha tickets abertos extras do mesmo contato/conexão (race de webhook). Mantém o mais antigo. */
const keepOldestOpenTicket = async (params: {
  contactId: number;
  companyId: number;
  whatsappId: number;
  io: ReturnType<typeof getIO>;
}): Promise<Ticket | null> => {
  const { contactId, companyId, whatsappId, io } = params;
  const siblings = await Ticket.findAll({
    where: {
      contactId,
      companyId,
      whatsappId,
      status: { [Op.or]: [...OPEN_STATUSES] }
    },
    order: [["id", "ASC"]]
  });

  if (siblings.length === 0) return null;
  if (siblings.length === 1) return siblings[0];

  const keep = siblings[0];
  for (const extra of siblings.slice(1)) {
    logger.warn(
      `[RDS-TICKET] closing race-duplicate ticket extra=${extra.id} keep=${keep.id} contact=${contactId} whatsapp=${whatsappId}`
    );
    await extra.update({
      status: "closed",
      unreadMessages: 0
    });
    try {
      io.of("/" + String(companyId)).emit(`company-${companyId}-ticket`, {
        action: "delete",
        ticketId: extra.id
      });
    } catch {
      /* ignore emit */
    }
  }
  return keep;
};

const FindOrCreateTicketService = async (
  contact: Contact,
  whatsapp: Whatsapp,
  unreadMessages: number,
  companyId: number,
  queueId: number = null,
  userId: number = null,
  groupContact?: Contact,
  channel?: string,
  isImported?: boolean,
  isForward?: boolean,
  settings?: any,
  isTransfered?: boolean,
  isCampaign: boolean = false,
  /**
   * Pedido de 31/12/2026 (Auto Capas Avenidas): "deixa o chatbot funcionando somente para
   * quem entra em contato pelo anúncio". Quando a mensagem atual trouxe sinal de Click-to-WhatsApp
   * (referral da Meta, oficial ou via externalAdReply no app comum), repassa aqui para o ticket
   * guardar a atribuição e, se a conexão exigir isso (whatsapp.onlyBotForAds), liberar o bot.
   */
  adReferral: Record<string, any> | null = null
): Promise<Ticket> => {
  const contactId = groupContact ? groupContact.id : contact.id;
  const lockKey = `findOrCreateTicket:${companyId}:${whatsapp.id}:${contactId}`;

  return runWithTicketLock(lockKey, async () => {
  // settings pode ser null (empresa sem CompaniesSettings) — não pode derrubar o webhook.
  const safeSettings = settings || {};

  let openAsLGPD = false
  if (safeSettings.enableLGPD) { //adicionar lgpdMessage

    openAsLGPD = !isCampaign &&
      !isTransfered &&
      safeSettings.enableLGPD === "enabled" &&
      safeSettings.lgpdMessage !== "" &&
      (safeSettings.lgpdConsent === "enabled" ||
        (safeSettings.lgpdConsent === "disabled" && isNil(contact?.lgpdAcceptedAt)))
  }

  const io = getIO();

  const DirectTicketsToWallets = safeSettings.DirectTicketsToWallets;

  console.log(`[DEBUG 2026] Buscando tickets para contactId=${contactId}, companyId=${companyId}, whatsappId=${whatsapp.id}`);

  // Pedido de 31/12/2026: com onlyBotForAds ligado nesta conexão, o bot só assume
  // automaticamente quando há sinal de anúncio (nesta mensagem ou já registrado no ticket).
  const whatsappOnlyBotForAds = !!(whatsapp as any).onlyBotForAds;
  const cameFromAd = !!adReferral;
  const attributionData = cameFromAd
    ? { isAd: true, source: "ctwa", referral: adReferral, capturedAt: new Date().toISOString() }
    : null;

  // Pedido de 31/12/2026 (Auto Capas Avenidas): "para de entrar em contato com os números
  // antigos, somente com os que entrarem a partir de hoje, em todos [os números/conexões]".
  // O bot automático só assume quando o CONTATO em si é novo (cadastro criado a partir de
  // hoje); contato já existente no CRM antes disso sempre fica aguardando um humano aceitar,
  // em qualquer conexão — independe de onlyBotForAds/anúncio, que continua valendo por cima
  // disso para quem também exige referral de anúncio.
  const effectiveContactForNewCheck = groupContact || contact;
  const contactIsNew =
    !!effectiveContactForNewCheck?.createdAt &&
    new Date(effectiveContactForNewCheck.createdAt as any).getTime() >=
      NEW_CONTACTS_BOT_CUTOFF.getTime();

  /** IA na conexão: Prompt (GPT/Claude em /prompts) ou multi-agente Claude (anthropicMultiAgentId). */
  const connectionLevelAi =
    whatsappHasConnectionAgent(whatsapp) && (!whatsappOnlyBotForAds || cameFromAd) && contactIsNew;

  // Colapsa duplicatas abertas antes de reutilizar (webhook Meta / multi-worker).
  let ticket = await keepOldestOpenTicket({
    contactId,
    companyId,
    whatsappId: whatsapp.id,
    io
  });

  if (ticket) {
    console.log(`[RDS-TICKET] Ticket existente encontrado: ID=${ticket.id}, status=${ticket.status}, updatedAt=${ticket.updatedAt}`);
  } else {
    console.log(`[RDS-TICKET] Nenhum ticket existente para contactId=${contactId}`);
  }

  if (ticket) {
    console.log(`[RDS-TICKET] Atualizando ticket existente ID=${ticket.id}, antigo status=${ticket.status}`);

    if (isCampaign) {
      await ticket.update({
        userId: userId !== ticket.userId ? ticket.userId : userId,
        queueId: queueId !== ticket.queueId ? ticket.queueId : queueId,
      })
    } else {
      const newUnreadCount = ticket.unreadMessages + unreadMessages;

      const updateData: any = {
        unreadMessages: newUnreadCount
      };

      const dataWebhook = normalizeTicketDataWebhook(ticket.dataWebhook) as any;
      const isAIWebhook =
        dataWebhook?.type === "openai" || dataWebhook?.type === "gemini";
      const aiIntegrationActive =
        !!ticket.useIntegration && isAIWebhook && !ticket.userId;

      const connectionLevelAiRaw = whatsappHasConnectionAgent(whatsapp);
      const ticketIsAd = cameFromAd || !!(ticket.attribution as any)?.isAd;
      const connectionLevelAi =
        connectionLevelAiRaw && (!whatsappOnlyBotForAds || ticketIsAd) && contactIsNew;

      if (attributionData && !(ticket.attribution as any)?.isAd) {
        updateData.attribution = attributionData;
      }

      // Após Aceitar (humano com isBot=false), não reativar IA na próxima mensagem do cliente.
      if (isHumanAttendantTicket(ticket)) {
        updateData.isBot = false;
        if (ticket.useIntegration) {
          updateData.useIntegration = false;
          updateData.integrationId = null;
        }
      } else if (
        aiIntegrationActive ||
        (isAIWebhook && dataWebhook?.mode === "permanent") ||
        connectionLevelAi
      ) {
        // Não forçar isBot=false quando a conversa está com IA ativa (todas as mensagens seguintes).
        updateData.isBot = true;
        if (connectionLevelAi) {
          updateData.useIntegration = true;
        }
        if (dataWebhook?.mode === "permanent") {
          logger.info(`[AI PERMANENT] Preservando modo IA permanente para ticket ${ticket.id}`);
        }
      } else {
        updateData.isBot = false;
      }

      if (!["open", "pending", "chatbot", "nps"].includes(ticket.status)) {
        // Verificar se é um grupo analisando o remoteJid (se termina com @g.us) ou a propriedade isGroup do ticket
        const isGroupTicket = ticket.status === "group" ||
          (ticket.isGroup === true) ||
          (groupContact !== undefined && groupContact !== null);

        if (isGroupTicket) {
          // Para tickets de grupo, precisamos verificar a configuração groupAsTicket
          console.log(`[RDS-TICKET] Ticket ${ticket.id} identificado como grupo, verificando configuração groupAsTicket`);

          try {
            // Buscar a configuração do whatsapp explicitamente
            const ticketWhatsapp = await Whatsapp.findByPk(ticket.whatsappId, {
              attributes: ["id", "name", "groupAsTicket"]
            });

            if (ticketWhatsapp && ticketWhatsapp.groupAsTicket === "enabled") {
              // Se groupAsTicket estiver habilitado, tratar como ticket normal
              console.log(`[RDS-TICKET] Whatsapp ${ticketWhatsapp.id} tem groupAsTicket=enabled, reativando ticket ${ticket.id} para 'pending'`);
              updateData.status = "pending";
            } else {
              // Se groupAsTicket estiver desabilitado, manter como grupo
              console.log(`[RDS-TICKET] Mantendo ticket ${ticket.id} como 'group' pois groupAsTicket não está habilitado`);
              // Garantir que o status seja "group" para evitar problemas de consistência
              if (ticket.status !== "group") {
                updateData.status = "group";
              }
            }
          } catch (error) {
            console.error(`[RDS-TICKET] Erro ao verificar configuração groupAsTicket: ${error.message}`);
            // Em caso de erro, manter como grupo por precaução
            console.log(`[RDS-TICKET] Mantendo ticket ${ticket.id} como 'group' devido a erro na verificação`);
            // Não alterar o status para "pending"
          }
        } else {
          // Para tickets normais (não de grupo), reativar normalmente
          console.log(`[RDS-TICKET] Reativando ticket ${ticket.id} de status '${ticket.status}' para 'pending'`);
          updateData.status = "pending";
        }
      }

      await ticket.update(updateData);
    }

    ticket = await ShowTicketService(ticket.id, companyId);
    console.log(`[RDS-TICKET] Ticket atualizado ID=${ticket.id}, novo status=${ticket.status}`);

    io.of("/" + String(companyId))
      .emit(`company-${companyId}-ticket`, {
        action: "update",
        ticket
      });

    if (!isCampaign && !isForward) {
      // @ts-ignore: Unreachable code error
      if ((Number(ticket?.userId) !== Number(userId) && userId !== 0 && userId !== "" && userId !== "0" && !isNil(userId) && !ticket.isGroup)
        // @ts-ignore: Unreachable code error
        || (queueId !== 0 && Number(ticket?.queueId) !== Number(queueId) && queueId !== "" && queueId !== "0" && !isNil(queueId))) {
        throw new AppError(`Ticket em outro atendimento. ${"Atendente: " + ticket?.user?.name} - ${"Fila: " + ticket?.queue?.name}`);
      }
    }

    return ticket
  }

  // Agrupa a conversa: contato que volta a falar reabre o último ticket dele nesta conexão
  // em vez de criar outra entrada. timeCreateNewTicket > 0 limita a reabertura a essa janela (minutos).
  const timeCreateNewTicket = Number(whatsapp.timeCreateNewTicket) || 0;

  if (!ticket && !isImported) {
    const where: any = {
      contactId,
      companyId,
      whatsappId: whatsapp.id
    };
    if (timeCreateNewTicket > 0) {
      where.updatedAt = {
        [Op.between]: [+sub(new Date(), { minutes: timeCreateNewTicket }), +new Date()]
      };
    }

    const lastTicket = await Ticket.findOne({ where, order: [["updatedAt", "DESC"]] });

    if (lastTicket && lastTicket.status !== "nps") {
      console.log(`[RDS-TICKET] Reabrindo último ticket ID=${lastTicket.id} (status=${lastTicket.status}) em vez de criar outro`);
      const lastTicketIsAd = cameFromAd || !!(lastTicket.attribution as any)?.isAd;
      const reopenAi =
        whatsappHasConnectionAgent(whatsapp) && (!whatsappOnlyBotForAds || lastTicketIsAd) && contactIsNew;
      await lastTicket.update({
        status: (!isNil(safeSettings.enableLGPD) && openAsLGPD && !groupContact)
          ? "lgpd"
          : (whatsapp.groupAsTicket === "enabled" || !groupContact) ? "pending" : "group",
        unreadMessages,
        userId: null,
        queueId: null,
        isBot: groupContact ? false : reopenAi,
        useIntegration: !groupContact && reopenAi,
        integrationId: !groupContact && reopenAi ? lastTicket.integrationId : null,
        ...(attributionData && !(lastTicket.attribution as any)?.isAd
          ? { attribution: attributionData }
          : {})
      });
      ticket = lastTicket;
    }
  }

  let createdNewTicket = false;

  if (!ticket) {
    console.log(`[RDS-TICKET] Criando novo ticket para contactId=${contactId}, companyId=${companyId}`);

    const ticketData: any = {
      contactId: contactId,
      status: (!isImported && !isNil(safeSettings.enableLGPD)
        && openAsLGPD && !groupContact) ?
        "lgpd" :
        (whatsapp.groupAsTicket === "enabled" || !groupContact) ?
          "pending" :
          "group",
      isGroup: !!groupContact,
      unreadMessages,
      whatsappId: whatsapp.id,
      companyId,
      isBot: groupContact ? false : connectionLevelAi,
      useIntegration: !groupContact && connectionLevelAi ? true : false,
      channel,
      imported: isImported ? new Date() : null,
      isActiveDemand: false,
      ...(attributionData ? { attribution: attributionData } : {})
    };

    const contactWallet = await ShowContactService(contact.id, companyId)

    // Se a IA está ativa na conexão, NÃO auto-atribuir por wallet/roteador:
    // isso setava isBot=false/useIntegration=false e bloqueava a resposta automática do agente.
    if (!connectionLevelAi && DirectTicketsToWallets && ((contact.id && !groupContact) || (groupContact && groupContact)) && contactWallet.contactWallets.length > 0) {
      const wallets = await ContactWallet.findOne({
        where: {
          contactId: groupContact ? groupContact.id : contact.id,
          companyId: companyId
        }
      })

      try {
        if (wallets?.walletId && wallets?.queueId) {
          const userId = contactWallet.wallets[0].id

          if (wallets && wallets?.id) {
            ticketData.status = (!isImported && !isNil(settings.enableLGPD)
              && openAsLGPD && !groupContact) ?
              "lgpd" :
              (whatsapp.groupAsTicket === "enabled" || !groupContact) ?
                "pending" :
                "group",
              ticketData.userId = userId;
            ticketData.queueId = wallets.queueId;
            ticketData.isBot = false;
            ticketData.startBot = false;
            ticketData.useIntegration = false;
            ticketData.integrationId = null;
            ticketData.isGroup = groupContact ? true : false;
          }
        }
      } catch (error) {
        console.log("error wallet", error)
      }
    }

    ticket = await Ticket.create(
      ticketData
    );
    createdNewTicket = true;

    // Safety net multi-instância: se outra worker criou em paralelo, fica só o mais antigo.
    const kept = await keepOldestOpenTicket({
      contactId,
      companyId,
      whatsappId: whatsapp.id,
      io
    });
    if (kept) {
      createdNewTicket = kept.id === ticket.id;
      ticket = kept;
    }
  }


  if (queueId != 0 && !isNil(queueId)) {
    await ticket.update({ queueId: queueId });
  }

  if (userId != 0 && !isNil(userId)) {
    await ticket.update({ userId: userId });
  }

  ticket = await ShowTicketService(ticket.id, companyId);

  io.of("/" + String(companyId))
  .emit(`company-${companyId}-ticket`, {
    action: createdNewTicket ? "create" : "update",
    ticket
  });

  await CreateLogTicketService({
    ticketId: ticket.id,
    type: openAsLGPD ? "lgpd" : "create"
  });

  console.log(`[RDS-TICKET] Ticket final: ID=${ticket.id}, status=${ticket.status}, contactId=${ticket.contactId}`);
  return ticket;
  });
};

export default FindOrCreateTicketService;
