import os from "os";
import crypto from "crypto";
import cacheLayer from "./cache";
import logger from "../utils/logger";

/**
 * Trava distribuída (Redis) por conexão WhatsApp (Baileys/QR), para impedir que dois
 * processos (ex.: réplica antiga e nova de um deploy no Railway) abram socket para a
 * MESMA sessão ao mesmo tempo. Dois sockets concorrentes com as mesmas credenciais
 * fazem o WhatsApp invalidar a sessão (statusCode 401) — foi o que derrubou a conexão
 * 11 ("Whatsapp CRM") logo após o deploy do commit 48cd93b em 21/12/2026.
 *
 * Uma réplica só abre o socket depois de adquirir a trava (ou esgotar a espera); ao
 * encerrar a sessão de propósito (shutdown, refresh preventivo, etc.) ela libera a
 * trava, para a próxima réplica não precisar esperar o TTL todo.
 */

const LOCK_TTL_MS = Number(process.env.BAILEYS_SESSION_LOCK_TTL_MS || 45_000);
const LOCK_RENEW_MS = Number(process.env.BAILEYS_SESSION_LOCK_RENEW_MS || 15_000);
const LOCK_WAIT_POLL_MS = Number(process.env.BAILEYS_SESSION_LOCK_WAIT_POLL_MS || 1_500);
const LOCK_MAX_WAIT_MS = Number(process.env.BAILEYS_SESSION_LOCK_MAX_WAIT_MS || 20_000);

const OWNER_ID = `${os.hostname()}:${process.pid}:${crypto.randomBytes(4).toString("hex")}`;

const lockKey = (whatsappId: number): string => `baileys:session:lock:${whatsappId}`;

const renewTimers = new Map<number, NodeJS.Timeout>();

const RELEASE_SCRIPT =
  'if redis.call("GET", KEYS[1]) == ARGV[1] then return redis.call("DEL", KEYS[1]) else return 0 end';
const RENEW_SCRIPT =
  'if redis.call("GET", KEYS[1]) == ARGV[1] then return redis.call("PEXPIRE", KEYS[1], ARGV[2]) else return 0 end';

function clearRenew(whatsappId: number): void {
  const timer = renewTimers.get(whatsappId);
  if (timer) {
    clearInterval(timer);
    renewTimers.delete(whatsappId);
  }
}

function scheduleRenew(whatsappId: number): void {
  clearRenew(whatsappId);
  const redis = cacheLayer.getRedisInstance();
  const key = lockKey(whatsappId);
  const timer = setInterval(() => {
    redis.eval(RENEW_SCRIPT, 1, key, OWNER_ID, String(LOCK_TTL_MS)).catch((e) => {
      logger.warn(`[BAILEYS-LOCK] falha ao renovar lock da sessão ${whatsappId}: ${e}`);
    });
  }, LOCK_RENEW_MS);
  (timer as any).unref?.();
  renewTimers.set(whatsappId, timer);
}

/**
 * Tenta adquirir a trava para `whatsappId`. Espera até LOCK_MAX_WAIT_MS por outro
 * processo liberá-la (ou o TTL expirar); se não conseguir a tempo, segue em frente
 * mesmo sem a trava (melhor arriscar um conflito breve do que deixar a conexão travada
 * indefinidamente por causa de um lock órfão de um processo morto sem liberar).
 */
export async function acquireBaileysSessionLock(whatsappId: number): Promise<boolean> {
  const redis = cacheLayer.getRedisInstance();
  const key = lockKey(whatsappId);
  const deadline = Date.now() + LOCK_MAX_WAIT_MS;
  let waited = false;
  for (;;) {
    try {
      const ok = await redis.set(key, OWNER_ID, "PX", LOCK_TTL_MS, "NX");
      if (ok === "OK") {
        if (waited) {
          logger.info(`[BAILEYS-LOCK] sessão ${whatsappId}: trava adquirida após aguardar outra réplica liberar.`);
        }
        scheduleRenew(whatsappId);
        return true;
      }
    } catch (e) {
      logger.warn(`[BAILEYS-LOCK] falha ao tentar adquirir lock da sessão ${whatsappId}: ${e}`);
      return false;
    }
    if (Date.now() >= deadline) {
      logger.warn(
        `[BAILEYS-LOCK] sessão ${whatsappId}: trava ainda em uso após ${LOCK_MAX_WAIT_MS}ms; seguindo sem a trava para não bloquear a reconexão.`
      );
      return false;
    }
    waited = true;
    await new Promise((resolve) => setTimeout(resolve, LOCK_WAIT_POLL_MS));
  }
}

/** Libera a trava (somente se ainda formos os donos) — chamado ao encerrar a sessão de propósito. */
export async function releaseBaileysSessionLock(whatsappId: number): Promise<void> {
  clearRenew(whatsappId);
  try {
    const redis = cacheLayer.getRedisInstance();
    await redis.eval(RELEASE_SCRIPT, 1, lockKey(whatsappId), OWNER_ID);
  } catch (e) {
    logger.warn(`[BAILEYS-LOCK] falha ao liberar lock da sessão ${whatsappId}: ${e}`);
  }
}
