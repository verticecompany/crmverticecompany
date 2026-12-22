import Whatsapp from "../../models/Whatsapp";
import { sendMetaCloudMessageDirect } from "../WhatsAppOficial/sendMetaCloudMessageDirect";
import { sendMailWithCompanySmtp } from "../../helpers/SmtpTransport";
import logger from "../../utils/logger";

/**
 * Telefone (WhatsApp pessoal, com DDI/DDD) que recebe o alerta quando uma conexão QR
 * (Baileys) cai. Configurável via env.
 * Só dígitos, com 55 na frente (igual ao padrão já usado para o link wa.me).
 *
 * ATENÇÃO (corrigido em 21/12/2026): NÃO pode ser o mesmo número da conexão Oficial
 * usada para enviar o alerta — a Meta recusa mensagem para o próprio número. No caso
 * da Auto Capas, isso excluía 5544998135390 (mesmo número da loja/Marionildo, usado
 * tanto no Baileys quanto na Oficial). Esse número agora é bloqueado explicitamente
 * abaixo, mesmo que alguém configure BAILEYS_DOWN_ALERT_PHONE com ele de novo por engano.
 */
const ALERT_PHONE_RAW = String(process.env.BAILEYS_DOWN_ALERT_PHONE || "").trim();

/** E-mail opcional (além do WhatsApp) que também recebe o alerta. Best-effort. */
const ALERT_EMAIL = String(process.env.BAILEYS_DOWN_ALERT_EMAIL || "").trim();

function normalizeAlertPhone(value: string): string {
  const digits = value.replace(/\D/g, "");
  if (!digits) return "";
  return digits.startsWith("55") ? digits : `55${digits}`;
}

const ALERT_PHONE = normalizeAlertPhone(ALERT_PHONE_RAW);

/**
 * Avisa por WhatsApp quando uma conexão QR (Baileys) cai — para a equipe não
 * descobrir só quando o cliente reclama (ver incidente da conexão 11 "Whatsapp CRM"
 * em 21/12/2026, derrubada por um deploy).
 *
 * Envia pela conexão Oficial (Meta Cloud API) da mesma empresa, nunca pela própria
 * conexão que caiu (ela está indisponível). Best-effort: nunca lança erro.
 *
 * Observação: um número que nunca mandou mensagem para o WhatsApp Oficial da loja
 * pode estar com a "janela de 24h" fechada, e a Meta rejeita texto livre nesse caso
 * (só aceita mensagem de template aprovado). Primeira falha costuma ser por isso —
 * basta o destinatário mandar uma mensagem qualquer para o número Oficial uma vez
 * para abrir a janela, ou configurar um template aprovado para este alerta.
 */
export async function notifyBaileysConnectionDown(
  whatsapp: Whatsapp,
  reason: string,
  hint = "Use Tentar novamente no CRM e, se pedir, escaneie o QR Code."
): Promise<void> {
  const text = [
    "⚠️ CONEXÃO WHATSAPP CAIU",
    `Conexão: ${whatsapp.name} (id ${whatsapp.id})`,
    `Motivo: ${reason}`,
    hint
  ].join("\n");

  if (!ALERT_PHONE && !ALERT_EMAIL) {
    logger.warn(
      `[WBOT-ALERT] conexão ${whatsapp.id} (${whatsapp.name}) caiu (${reason}), mas nem BAILEYS_DOWN_ALERT_PHONE nem BAILEYS_DOWN_ALERT_EMAIL estão configurados — nenhum alerta enviado.`
    );
    return;
  }

  let oficial: Whatsapp | null = null;
  if (ALERT_PHONE) {
    try {
      oficial = await Whatsapp.findOne({
        where: {
          companyId: whatsapp.companyId,
          channel: "whatsapp_oficial",
          status: "CONNECTED"
        }
      });
      if (!oficial) {
        logger.warn(
          `[WBOT-ALERT] conexão ${whatsapp.id} caiu (${reason}), mas não há conexão Oficial/Meta conectada na empresa ${whatsapp.companyId} para enviar o alerta por WhatsApp.`
        );
      } else if (normalizeAlertPhone(oficial.number || "") === ALERT_PHONE) {
        // A Meta recusa envio de um número Oficial para ele mesmo — nem tenta, só loga.
        logger.error(
          `[WBOT-ALERT] BAILEYS_DOWN_ALERT_PHONE (${ALERT_PHONE}) é o mesmo número da conexão Oficial ${oficial.id} (${oficial.number}) que enviaria o alerta — a Meta recusaria por ser auto-envio. Configure um número de destino diferente do número da loja/conexão Oficial.`
        );
      } else {
        await sendMetaCloudMessageDirect({
          whatsapp: oficial,
          toNumber: ALERT_PHONE,
          type: "text",
          textBody: text
        });
        logger.info(
          `[WBOT-ALERT] alerta de conexão caída enviado por WhatsApp (whatsapp=${whatsapp.id} motivo=${reason}) via conexão Oficial ${oficial.id}`
        );
      }
    } catch (e) {
      logger.error(
        `[WBOT-ALERT] falha ao enviar alerta de conexão caída por WhatsApp (whatsapp=${whatsapp.id} motivo=${reason}) — se for a primeira vez, pode ser a janela de 24h fechada (precisa de template aprovado).`,
        e as any
      );
    }
  }

  if (ALERT_EMAIL) {
    try {
      await sendMailWithCompanySmtp(whatsapp.companyId, {
        to: ALERT_EMAIL,
        subject: `⚠️ Conexão WhatsApp caiu — ${whatsapp.name}`,
        text
      });
      logger.info(
        `[WBOT-ALERT] alerta de conexão caída enviado por e-mail (whatsapp=${whatsapp.id} motivo=${reason}) para ${ALERT_EMAIL}`
      );
    } catch (e) {
      logger.error(
        `[WBOT-ALERT] falha ao enviar alerta de conexão caída por e-mail (whatsapp=${whatsapp.id} motivo=${reason}) — provavelmente a empresa ${whatsapp.companyId} não tem SMTP configurado em Configurações > Email.`,
        e as any
      );
    }
  }
}
