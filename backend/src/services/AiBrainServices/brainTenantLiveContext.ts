import { Op } from "sequelize";
import Company from "../../models/Company";
import Inventory from "../../models/Inventory";
import LeadPipelineStage from "../../models/LeadPipelineStage";
import LeadSale from "../../models/LeadSale";
import Queue from "../../models/Queue";
import Ticket from "../../models/Ticket";
import User from "../../models/User";

/**
 * Monta um resumo leve, seguro e isolado por companyId do tenant logado
 * (empresa, filas cadastradas, etapas do funil, total de leads/tickets abertos).
 */
export async function loadBrainTenantLiveContext(
  companyId: number,
  userId: number
): Promise<string> {
  try {
    const [currentUser, company, productCount, leadSaleCount, openTicketsCount, queues, stages] =
      await Promise.all([
        User.findByPk(userId, { attributes: ["id", "name", "email", "profile"] }),
        Company.findByPk(companyId, { attributes: ["id", "name"] }),
        Inventory.count({ where: { companyId } }),
        LeadSale.count({ where: { companyId } }),
        Ticket.count({
          where: { companyId, status: { [Op.in]: ["open", "pending"] } }
        }),
        Queue.findAll({
          where: { companyId },
          attributes: ["name"],
          order: [["orderQueue", "ASC"]],
          limit: 12
        }),
        LeadPipelineStage.findAll({
          where: { companyId },
          attributes: ["label"],
          order: [["order", "ASC"]],
          limit: 15
        })
      ]);

    const queueNames = queues.map((q) => q.name).filter(Boolean);
    const stageNames = Array.from(new Set(stages.map((s) => s.label).filter(Boolean)));

    return `\n\n**CONTEXTO VIVO DO TENANT (companyId=${companyId}):**
- Usuário: ${currentUser?.name || "?"} (${currentUser?.email || "?"}) — Perfil: ${currentUser?.profile || "?"}
- Empresa: ${company?.name || "?"} (ID: ${companyId})
- Filas cadastradas: ${queueNames.length ? queueNames.join(", ") : "nenhuma"}
- Etapas do funil: ${stageNames.length ? stageNames.join(" -> ") : "padrão"}
- Leads no funil: ${leadSaleCount} | Atendimentos abertos/pendentes: ${openTicketsCount} | Produtos: ${productCount}
- Data/Hora atual: ${new Date().toLocaleString("pt-BR", { timeZone: "America/Sao_Paulo" })}`;
  } catch {
    return "";
  }
}
