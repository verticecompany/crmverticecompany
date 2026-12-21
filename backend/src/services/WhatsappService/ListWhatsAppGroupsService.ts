import AppError from "../../errors/AppError";
import Whatsapp from "../../models/Whatsapp";
import { getWbot } from "../../libs/wbot";
import { redisGroupCache } from "../../utils/RedisGroupCache";
import logger from "../../utils/logger";

export interface WhatsAppGroupSummary {
  jid: string;
  name: string;
  participantsCount: number;
}

/**
 * Lista os grupos de WhatsApp que a conexão (sessão QR/Baileys) participa, para
 * uso em seletores de "grupo de destino" em ações inteligentes (ex.: "Avisar
 * grupo no WhatsApp"). Só funciona para conexões QR (Baileys) com sessão ativa;
 * conexões da API Oficial da Meta não têm esse conceito de grupo.
 */
const ListWhatsAppGroupsService = async ({
  whatsappId,
  companyId
}: {
  whatsappId: number | string;
  companyId: number;
}): Promise<WhatsAppGroupSummary[]> => {
  const whatsapp = await Whatsapp.findOne({
    where: { id: whatsappId, companyId }
  });
  if (!whatsapp) {
    throw new AppError("Conexão de WhatsApp não encontrada.", 404);
  }

  let wbot;
  try {
    wbot = await getWbot(Number(whatsappId));
  } catch (e) {
    logger.warn(`[ListWhatsAppGroupsService] sessão indisponível whatsappId=${whatsappId}`, e as any);
    throw new AppError(
      "A conexão precisa estar com a sessão de WhatsApp ativa (conectada) para listar os grupos.",
      400
    );
  }

  const groups = await wbot.groupFetchAllParticipating();
  const list: WhatsAppGroupSummary[] = [];

  for (const [jid, meta] of Object.entries(groups || {})) {
    const g = meta as any;
    list.push({
      jid,
      name: String(g?.subject || jid),
      participantsCount: Array.isArray(g?.participants) ? g.participants.length : 0
    });
    try {
      await redisGroupCache.set(Number(whatsappId), jid, g);
    } catch {
      /* cache é best-effort, não deve quebrar a listagem */
    }
  }

  return list.sort((a, b) => a.name.localeCompare(b.name, "pt-BR"));
};

export default ListWhatsAppGroupsService;
