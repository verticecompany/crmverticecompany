const store = new Map<string, string>();
jest.mock("../libs/cache", () => ({
  __esModule: true,
  default: {
    get: jest.fn(async (k: string) => store.get(k) ?? null),
    set: jest.fn(async (k: string, v: string) => { store.set(k, v); return "OK"; }),
    del: jest.fn(async (k: string) => (store.delete(k) ? 1 : 0))
  }
}));
jest.mock("../utils/logger", () => ({
  __esModule: true,
  default: { info: jest.fn(), warn: jest.fn(), error: jest.fn(), debug: jest.fn() }
}));
const notify = jest.fn(async (..._args: any[]) => {});
jest.mock("../services/WbotServices/notifyBaileysConnectionDown", () => ({
  notifyBaileysConnectionDown: (...args: any[]) => notify(...args)
}));
jest.mock("baileys", () => ({
  DisconnectReason: { timedOut: 408, connectionClosed: 428, unavailableService: 503 }
}));
let row: any;
jest.mock("../models/Whatsapp", () => ({
  __esModule: true,
  default: { findByPk: jest.fn(async () => row) }
}));

import {
  cancelBaileysReconnect,
  isTransientDisconnect,
  onBaileysConnectionOpen,
  resumeBaileysReconnect,
  scheduleBaileysReconnect,
  stopAllBaileysReconnectTimers,
  RECONNECT_DELAYS_MS,
  RECONNECT_STABLE_MS
} from "../services/WbotServices/baileysReconnect";

const flush = async () => { for (let i = 0; i < 50; i++) await Promise.resolve(); };
/** Avança o relógio falso de 1 em 1s, deixando as promessas resolverem entre os passos. */
const tick = async (ms: number) => {
  await flush();
  for (let left = ms; left > 0; left -= 1000) {
    jest.advanceTimersByTime(Math.min(1000, left));
    await flush();
  }
};
/** Tentativa que falha: o socket abre e fecha de novo, como no evento "close". */
const failing: jest.Mock = jest.fn(async () => {
  await scheduleBaileysReconnect(row, "statusCode 500", failing);
});
const succeeding = jest.fn(async () => {
  row.status = "CONNECTED";
  onBaileysConnectionOpen(row.id);
});

describe("baileysReconnect", () => {
  beforeEach(() => {
    jest.useFakeTimers("modern");
    stopAllBaileysReconnectTimers();
    store.clear();
    failing.mockClear();
    succeeding.mockClear();
    notify.mockClear();
    row = { id: 11, companyId: 3, number: "5544999999999", status: "DISCONNECTED" };
  });
  afterEach(() => {
    stopAllBaileysReconnectTimers();
    jest.useRealTimers();
  });

  it("só repete quedas temporárias", () => {
    expect(isTransientDisconnect(500, "Stream Errored (ack)")).toBe(true);
    [408, 428, 503].forEach(c => expect(isTransientDisconnect(c)).toBe(true));
    expect(isTransientDisconnect(500, "Connection Failure")).toBe(false);
    [401, 403, 440, undefined].forEach(c =>
      expect(isTransientDisconnect(c, "Stream Errored (conflict)")).toBe(false)
    );
  });

  it("reconecta após 5s e não alerta", async () => {
    await scheduleBaileysReconnect(row, "statusCode 500", succeeding);
    await tick(4999);
    expect(succeeding).not.toHaveBeenCalled();
    await tick(1);
    expect(succeeding).toHaveBeenCalledTimes(1);
    await tick(10 * 60 * 1000);
    expect(notify).not.toHaveBeenCalled();
    expect(store.size).toBe(0);
  });

  it("faz no máximo 8 tentativas e alerta uma vez só", async () => {
    await scheduleBaileysReconnect(row, "statusCode 500", failing);
    await tick(119 * 1000);
    expect(notify).not.toHaveBeenCalled();
    await tick(1000);
    expect(notify).toHaveBeenCalledTimes(1);
    await tick(60 * 60 * 1000);
    expect(failing).toHaveBeenCalledTimes(RECONNECT_DELAYS_MS.length);
    expect(notify).toHaveBeenCalledTimes(1);
    expect(store.size).toBe(0);
  });

  it("não abre outro socket se alguém já reconectou na mão", async () => {
    await scheduleBaileysReconnect(row, "statusCode 408", succeeding);
    row.status = "OPENING";
    await tick(5000);
    expect(succeeding).not.toHaveBeenCalled();
  });

  it("para quando cancelada e não age em conexão nunca pareada", async () => {
    await scheduleBaileysReconnect(row, "statusCode 428", succeeding);
    await cancelBaileysReconnect(11);
    await tick(10 * 60 * 1000);
    row.number = "";
    expect(await scheduleBaileysReconnect(row, "statusCode 408", succeeding)).toBe(false);
    expect(succeeding).not.toHaveBeenCalled();
    expect(notify).not.toHaveBeenCalled();
  });

  it("retoma após reinício do servidor", async () => {
    await scheduleBaileysReconnect(row, "statusCode 500", succeeding);
    stopAllBaileysReconnectTimers();
    expect(await resumeBaileysReconnect(row, succeeding)).toBe(true);
    await tick(5000);
    expect(succeeding).toHaveBeenCalledTimes(1);
    await tick(RECONNECT_STABLE_MS);
    expect(await resumeBaileysReconnect(row, succeeding)).toBe(false);
  });
});
