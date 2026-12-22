import { noteLateMessage, shouldSkipLateAgentReply, LATE_QUIET_MS } from "../services/WbotServices/lateMessageGate";

const msg = (id: string, chat: string, ageSeconds: number, fromMe = false): any => ({
  key: { id, remoteJid: chat, fromMe },
  messageTimestamp: Math.floor(Date.now() / 1000) - ageSeconds,
  message: { conversation: "oi" }
});

const settle = async (promises: Promise<boolean>[]) => {
  jest.advanceTimersByTime(LATE_QUIET_MS + 1000);
  return Promise.all(promises);
};

describe("lateMessageGate", () => {
  beforeEach(() => jest.useFakeTimers("modern"));
  afterEach(() => jest.useRealTimers());

  it("não interfere em mensagem ao vivo", async () => {
    const live = msg("a", "1@s", 1);
    noteLateMessage(11, live);
    await expect(shouldSkipLateAgentReply(11, live)).resolves.toBe(false);
  });

  it("numa rajada só a última mensagem de cada conversa é respondida", async () => {
    const burst = [msg("b1", "2@s", 900), msg("b2", "2@s", 800), msg("b3", "2@s", 700)];
    burst.forEach(m => noteLateMessage(11, m));
    await expect(settle(burst.map(m => shouldSkipLateAgentReply(11, m)))).resolves.toEqual([true, true, false]);
  });

  it("rajada antiga não cala mensagem nova que atrasou na fila", async () => {
    noteLateMessage(11, msg("e1", "5@s", 900));
    const later = msg("e2", "5@s", 130);
    await expect(settle([shouldSkipLateAgentReply(11, later)])).resolves.toEqual([false]);
  });

  it("reação no fim da rajada não cancela a resposta", async () => {
    const question = msg("d1", "4@s", 900);
    noteLateMessage(11, question);
    noteLateMessage(11, { ...msg("d2", "4@s", 800), message: { reactionMessage: {} } });
    await expect(settle([shouldSkipLateAgentReply(11, question)])).resolves.toEqual([false]);
  });

  it("não responde quando a loja já respondeu depois", async () => {
    const client = msg("c1", "3@s", 900);
    noteLateMessage(11, client);
    noteLateMessage(11, msg("c2", "3@s", 600, true));
    await expect(settle([shouldSkipLateAgentReply(11, client)])).resolves.toEqual([true]);
  });
});
