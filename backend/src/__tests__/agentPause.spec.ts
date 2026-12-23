import cacheLayer from "../libs/cache";
import {
  noteShopPhoneReply,
  rememberSentByCrm
} from "../services/WbotServices/agentPause";

jest.mock("../libs/cache", () => ({ __esModule: true, default: { get: jest.fn(), set: jest.fn() } }));

const reply = (extra = {}) =>
  noteShopPhoneReply({
    companyId: 3,
    contactId: 9,
    wid: "3A123",
    body: "oi, sou da loja",
    msgType: "conversation",
    timestamp: Math.floor(Date.now() / 1000),
    ...extra
  });

describe("agente para quando a loja responde pelo celular", () => {
  beforeEach(() => jest.clearAllMocks());

  it("pausa o contato por 24h", async () => {
    expect(await reply()).toBe(true);
    const [key, , mode, ttl] = (cacheLayer.set as jest.Mock).mock.calls[0];
    expect([key, mode]).toEqual(["agent:paused:3:9", "EX"]);
    expect(ttl).toBeGreaterThan(86000);
  });

  it("áudio do celular, sem texto, também pausa", async () => {
    expect(await reply({ body: "", msgType: "audioMessage" })).toBe(true);
  });

  it("não confunde o que o próprio CRM enviou", async () => {
    rememberSentByCrm("3EB0AAA");
    expect(await reply({ wid: "3EB0AAA", body: "" })).toBe(false);
    expect(await reply({ body: "\u200e resposta do agente" })).toBe(false);
  });

  it("mensagem antiga, sincronizada depois, não pausa", async () => {
    expect(await reply({ timestamp: Math.floor(Date.now() / 1000) - 90000 })).toBe(false);
  });
});
