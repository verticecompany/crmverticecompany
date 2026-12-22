import { DisconnectReason } from "baileys";
import Whatsapp from "../../models/Whatsapp";
import cacheLayer from "../../libs/cache";
import logger from "../../utils/logger";
import { notifyBaileysConnectionDown } from "./notifyBaileysConnectionDown";

/**
 * Reconexão automática de conexões QR (Baileys) em quedas temporárias.
 * O estado fica no Redis para sobreviver a um reinício do servidor.
 */

export const RECONNECT_DELAYS_MS = [5, 10, 20, 40, 80, 160, 300, 300].map(s => s * 1000);
export const RECONNECT_ALERT_AFTER_MS = 2 * 60 * 1000;
/** Só zera o contador depois de ficar conectado este tempo (evita ciclo infinito de cai e volta). */
export const RECONNECT_STABLE_MS = 2 * 60 * 1000;
const STATE_TTL_SECONDS = 24 * 60 * 60;

type StartSession = (whatsapp: Whatsapp, companyId: number) => Promise<void>;

interface ReconnectState {
  attempts: number;
  downSince: number;
  reason: string;
  alerted: boolean;
}

interface Timers {
  retry?: NodeJS.Timeout;
  alert?: NodeJS.Timeout;
  stable?: NodeJS.Timeout;
}

const timers = new Map<number, Timers>();

const stateKey = (id: number): string => `baileys:reconnect:${id}`;

const timersOf = (id: number): Timers => {
  if (!timers.has(id)) timers.set(id, {});
  return timers.get(id)!;
};

const stopTimers = (id: number): void => {
  const t = timers.get(id);
  if (!t) return;
  if (t.retry) clearTimeout(t.retry);
  if (t.alert) clearTimeout(t.alert);
  if (t.stable) clearTimeout(t.stable);
  timers.delete(id);
};

const readState = async (id: number): Promise<ReconnectState | null> => {
  try {
    const raw = await cacheLayer.get(stateKey(id));
    return raw ? (JSON.parse(raw) as ReconnectState) : null;
  } catch (e) {
    logger.warn(`[WBOT-RECONNECT] falha ao ler estado da conexão ${id}: ${e}`);
    return null;
  }
};

const writeState = async (id: number, state: ReconnectState): Promise<void> => {
  try {
    await cacheLayer.set(stateKey(id), JSON.stringify(state), "EX", STATE_TTL_SECONDS);
  } catch (e) {
    logger.warn(`[WBOT-RECONNECT] falha ao gravar estado da conexão ${id}: ${e}`);
  }
};

/** 408, 428, 503 ou "500 de stream". Logout, 403, 440 e o resto nunca são repetidos. */
export const isTransientDisconnect = (
  statusCode: number | undefined,
  message = ""
): boolean => {
  if (
    statusCode === DisconnectReason.timedOut ||
    statusCode === DisconnectReason.connectionClosed ||
    statusCode === DisconnectReason.unavailableService
  ) {
    return true;
  }
  return statusCode === 500 && message.startsWith("Stream Errored");
};

/** Cancela tudo (desconexão manual, exclusão, logout, bloqueio). */
export const cancelBaileysReconnect = async (id: number): Promise<void> => {
  stopTimers(id);
  try {
    await cacheLayer.del(stateKey(id));
  } catch (e) {
    logger.warn(`[WBOT-RECONNECT] falha ao apagar estado da conexão ${id}: ${e}`);
  }
};

/** Shutdown do processo: para os timers, mas mantém o estado no Redis para retomar. */
export const stopAllBaileysReconnectTimers = (): void => {
  Array.from(timers.keys()).forEach(stopTimers);
};

const sendAlert = async (id: number, hint?: string): Promise<void> => {
  const state = await readState(id);
  if (!state || state.alerted) return;
  const whatsapp = await Whatsapp.findByPk(id);
  if (!whatsapp || whatsapp.status === "CONNECTED") return;
  await writeState(id, { ...state, alerted: true });
  await notifyBaileysConnectionDown(whatsapp, state.reason, hint);
};

const armAlert = (id: number, state: ReconnectState): void => {
  const t = timersOf(id);
  if (state.alerted || t.alert) return;
  const wait = Math.max(0, state.downSince + RECONNECT_ALERT_AFTER_MS - Date.now());
  t.alert = setTimeout(() => {
    t.alert = undefined;
    sendAlert(id, "O sistema ainda está tentando reconectar sozinho.").catch(e =>
      logger.error(`[WBOT-RECONNECT] falha no alerta da conexão ${id}: ${e}`)
    );
  }, wait);
};

const armRetry = async (
  id: number,
  state: ReconnectState,
  start: StartSession
): Promise<void> => {
  const t = timersOf(id);
  if (t.retry) clearTimeout(t.retry);
  t.retry = undefined;

  if (state.attempts >= RECONNECT_DELAYS_MS.length) {
    logger.error(
      `[WBOT-RECONNECT] conexão ${id}: ${state.attempts} tentativas sem sucesso, desistindo`
    );
    await sendAlert(
      id,
      "As tentativas automáticas acabaram. Use Tentar novamente no CRM."
    );
    await cancelBaileysReconnect(id);
    return;
  }

  const delay = RECONNECT_DELAYS_MS[state.attempts];
  armAlert(id, state);
  logger.info(
    `[WBOT-RECONNECT] conexão ${id}: tentativa ${state.attempts + 1}/${RECONNECT_DELAYS_MS.length} em ${delay / 1000}s (${state.reason})`
  );
  t.retry = setTimeout(async () => {
    t.retry = undefined;
    try {
      const whatsapp = await Whatsapp.findByPk(id);
      // Excluída, ou alguém já mandou reconectar (OPENING/CONNECTED/qrcode): não abrir outro socket.
      if (!whatsapp || whatsapp.status !== "DISCONNECTED") return;
      const current = await readState(id);
      if (!current) return;
      await writeState(id, { ...current, attempts: current.attempts + 1 });
      await start(whatsapp, whatsapp.companyId);
      // Falha na criação do socket não gera evento "close": agenda a próxima aqui.
      const after = await Whatsapp.findByPk(id);
      const latest = await readState(id);
      if (after?.status === "DISCONNECTED" && latest && !timersOf(id).retry) {
        await armRetry(id, latest, start);
      }
    } catch (e) {
      logger.error(`[WBOT-RECONNECT] erro na tentativa da conexão ${id}: ${e}`);
    }
  }, delay);
};

/**
 * Chamado quando uma sessão fecha por motivo temporário. Devolve false quando não deve
 * reconectar (conexão nunca pareada), para o chamador alertar na hora como antes.
 */
export const scheduleBaileysReconnect = async (
  whatsapp: Whatsapp,
  reason: string,
  start: StartSession
): Promise<boolean> => {
  // "number" só é preenchido depois de parear; sem isso, 408 é apenas QR Code expirado.
  if (!whatsapp.number) return false;
  const id = whatsapp.id;
  const t = timersOf(id);
  if (t.stable) clearTimeout(t.stable);
  t.stable = undefined;

  const previous = await readState(id);
  const state: ReconnectState = previous
    ? { ...previous, reason }
    : { attempts: 0, downSince: Date.now(), reason, alerted: false };
  await writeState(id, state);
  await armRetry(id, state, start);
  return true;
};

/** Sessão abriu: cancela alerta e tentativa; zera o contador só se ficar estável. */
export const onBaileysConnectionOpen = (id: number): void => {
  stopTimers(id);
  timersOf(id).stable = setTimeout(() => {
    cancelBaileysReconnect(id).catch(() => {});
  }, RECONNECT_STABLE_MS);
};

/**
 * No boot: retoma quem caiu antes do reinício. Devolve true quando há tentativa pendente.
 */
export const resumeBaileysReconnect = async (
  whatsapp: Whatsapp,
  start: StartSession
): Promise<boolean> => {
  const state = await readState(whatsapp.id);
  if (!state) return false;
  logger.info(`[WBOT-RECONNECT] conexão ${whatsapp.id}: retomando tentativas após reinício`);
  await armRetry(whatsapp.id, state, start);
  return true;
};
