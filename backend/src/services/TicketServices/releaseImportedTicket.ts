import { Op } from "sequelize";
import Ticket from "../../models/Ticket";
import logger from "../../utils/logger";

/**
 * `imported` serve para o robô não responder o HISTÓRICO importado. Quando chega mensagem
 * ao vivo, a marca precisa sair, senão o contato fica mudo para sempre (ticket 155, 23/12).
 */
export async function releaseImportedTicket(ticket: Ticket): Promise<void> {
  if (!ticket?.imported) return;
  await Ticket.update(
    { imported: null },
    { where: { id: ticket.id, imported: { [Op.ne]: null } } }
  );
  ticket.imported = null;
  ticket.setDataValue("imported", null);
  logger.info(`[IMPORTED] mensagem ao vivo, ticket=${ticket.id} volta a ser atendido`);
}
