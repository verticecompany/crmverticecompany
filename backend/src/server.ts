import "dotenv/config";
import dns from "dns";
import gracefulShutdown from "http-graceful-shutdown";

if (typeof dns.setDefaultResultOrder === "function") {
  dns.setDefaultResultOrder("ipv4first");
}

process.on('warning', (warning) => {
  if (warning.name === 'DeprecationWarning') return;
  if (warning.message && warning.message.includes('WRONGPASS')) return;
});

const originalEmit = process.emit;
process.emit = function (event, ...args) {
  if (event === 'unhandledRejection' || event === 'uncaughtException') {
    const err = args[0];
    if (err && err.message && err.message.includes('WRONGPASS')) {
      return true;
    }
  }
  return originalEmit.apply(this, [event, ...args]);
};
import app from "./app";
import { initIO } from "./libs/socket";
import logger from "./utils/logger";
import { StartAllWhatsAppsSessions } from "./services/WbotServices/StartAllWhatsAppsSessions";
import { startAllTelegramPollingSessions } from "./services/TelegramServices/telegramPollingService";
import { startAllTelegramUserSessions } from "./services/TelegramUserServices/StartAllTelegramUserSessions";
import Company from "./models/Company";
import BullQueue from "./libs/queue";
import { startQueueProcess } from "./queues";
import { startLidSyncJob } from "./jobs/LidSyncJob";
import { repairStuckWhatsAppOficialConnections, repairWhatsAppOficialWebhookUrls } from "./services/WhatsAppOficial/FinalizeWhatsAppOficialConnection";
import { REDIS_URI_MSG_CONN } from "./config/redis";
import { ensureDatabase } from "./utils/ensureDatabase";
import { alignCompanyModelToDatabase } from "./helpers/alignCompanyModelToDatabase";
import "./emailQueues";
import { closeAllWbotSessionsForShutdown } from "./libs/wbot";

const preferredPort = Number(process.env.PORT) || 3000;

function startServer(portToUse: number) {
  const server = app.listen(portToUse, () => {
    logger.info(`Servidor iniciado na porta ${portToUse}`);
    initIO(server);
    gracefulShutdown(server, {
      // Roda assim que o SIGTERM chega, antes do servidor HTTP parar de aceitar
      // conexões — fecha os sockets Baileys o quanto antes para encurtar ao máximo
      // a janela em que a réplica nova e a antiga poderiam ficar com a mesma sessão
      // aberta ao mesmo tempo (causa do 401 do deploy de 21/12/2026).
      preShutdown: async () => {
        try {
          await closeAllWbotSessionsForShutdown();
        } catch (e) {
          logger.error("[SHUTDOWN] erro ao fechar sessões Baileys no shutdown", e as any);
        }
      }
    });

    (async () => {
      try {
        const companies = await Company.findAll({
          where: { status: true },
          attributes: ["id"],
        });

        const allPromises: any[] = [];
        companies.forEach((c) => {
          const p = StartAllWhatsAppsSessions(c.id);
          allPromises.push(p);
        });

        Promise.all(allPromises).then(async () => {
          logger.info("Fila de processamento iniciando após sessões do WhatsApp");
          await startQueueProcess();
          await startAllTelegramPollingSessions();
          await startAllTelegramUserSessions();
        });

        if (REDIS_URI_MSG_CONN && REDIS_URI_MSG_CONN !== "") {
          BullQueue.process();
        }

        startLidSyncJob();
        await repairStuckWhatsAppOficialConnections();
        await repairWhatsAppOficialWebhookUrls();

        try {
          const {
            repairAllConnectedMetaMessengerSubscriptions
          } = await import("./services/FacebookServices/graphAPI");
          const repair = await repairAllConnectedMetaMessengerSubscriptions();
          logger.info({
            msg: "Webhooks Meta page/instagram reparados no boot",
            ...repair,
            appOk: repair?.app?.ok,
            callbackUrl: repair?.app?.callbackUrl
          });
        } catch (metaErr: any) {
          logger.warn({
            msg: "Falha ao garantir webhooks Meta page/instagram",
            error: metaErr?.message || String(metaErr)
          });
        }

        // CRM Pro background jobs (cadências, regras por tempo parado, relatórios agendados)
        setInterval(async () => {
          try {
            const { processDueCadenceSteps } = await import(
              "./services/CrmProServices/CadenceAndRecoveryService"
            );
            const { runTimedCrmAutomationsJob } = await import(
              "./services/LeadSalesServices/EvaluateCrmAutomationsService"
            );
            const { runDueScheduledReports } = await import(
              "./services/CrmProServices/ReportsForecastAndCleanupService"
            );
            await processDueCadenceSteps();
            await runTimedCrmAutomationsJob();
            await runDueScheduledReports();
            const { runAppointmentRemindersJob } = await import(
              "./services/Phase4Services/SchedulingProService"
            );
            await runAppointmentRemindersJob();
            const { syncAndEvaluateInstancesHealth } = await import(
              "./services/Phase4Services/InstancesProService"
            );
            const activeCompanies = await Company.findAll({
              where: { status: true },
              attributes: ["id"]
            });
            for (const c of activeCompanies) {
              await syncAndEvaluateInstancesHealth(c.id).catch(() => {});
            }
            // Fase 5: Virada de mês automática & cadência de cobrança WL (com trava anti-duplicidade)
            const { runMonthlyBillingTurnAllTenants, runBillingCollectionCadence } = await import(
              "./services/Phase5Services/WlBillingService"
            );
            const currentMonth = new Date().toISOString().slice(0, 7);
            await runMonthlyBillingTurnAllTenants({ ownerCompanyId: 1, periodMonth: currentMonth }).catch(() => {});
            await runBillingCollectionCadence(1).catch(() => {});
            const { retryPendingWebhookDeliveries } = await import(
              "./services/Phase6Services/WebhookAndApiPlatformService"
            );
            await retryPendingWebhookDeliveries().catch(() => {});
          } catch (crmJobErr: any) {
            logger.warn("[CRM PRO CRON] Tick ignorado:", crmJobErr?.message || crmJobErr);
          }
        }, 10 * 60 * 1000);
      } catch (err: any) {
        logger.error({ msg: "Erro na inicialização assíncrona", error: err?.message || String(err) });
      }
    })();
  });

  server.on("error", (err: any) => {
    if (err?.code === "EADDRINUSE") {
      const nextPort =
        portToUse === 3000 ? 8080 : portToUse === 8080 ? 0 : 0;
      if (portToUse !== nextPort) {
        logger.warn(`Porta ${portToUse} em uso. Tentando porta ${nextPort}...`);
        try {
          server.close(() => startServer(nextPort));
        } catch {
          startServer(nextPort);
        }
      } else {
        logger.warn(`Porta ${portToUse} em uso. Tentando porta aleatória...`);
        try {
          server.close(() => startServer(0));
        } catch {
          startServer(0);
        }
      }
    } else {
      logger.error({ msg: "Erro ao iniciar o servidor", error: err?.message || String(err) });
      process.exit(1);
    }
  });
}

(async () => {
  logger.info("Boot: iniciando ensureDatabase");
  try {
    await ensureDatabase();
    logger.info("Boot: ensureDatabase finalizado");
    await alignCompanyModelToDatabase();
    logger.info("Boot: alignCompanyModelToDatabase finalizado");
  } catch (e: any) {
    logger.error({ msg: "ensureDatabase (pré-boot)", error: e?.message || String(e) });
  }
  logger.info("Boot: iniciando startServer");
  startServer(preferredPort);
})();

process.on("uncaughtException", err => {
  logger.error({ msg: "uncaughtException", error: err.message, stack: err.stack?.split("\n")[0] });
  process.exit(1);
});

process.on("unhandledRejection", (reason: any, p: any) => {
  logger.error({ msg: "unhandledRejection", reason: String(reason), promise: String(p) });
});
