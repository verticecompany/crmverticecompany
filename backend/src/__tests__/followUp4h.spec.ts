import Message from "../models/Message";
import Setting from "../models/Setting";
import Ticket from "../models/Ticket";
import cacheLayer from "../libs/cache";
import { sendProactiveWhatsAppText } from "../services/AgentProactiveServices/proactiveSendWhatsApp";
import {
  clientDeclined,
  FOLLOW_UP_TEXT,
  isFollowUpHour,
  runNoReplyFollowUpJob
} from "../services/AgentProactiveServices/noReplyFollowUp";
import { releaseImportedTicket } from "../services/TicketServices/releaseImportedTicket";

jest.mock("../models/Message", () => ({ __esModule: true, default: { findOne: jest.fn(), findAll: jest.fn() } }));
jest.mock("../models/Setting", () => ({ __esModule: true, default: { findAll: jest.fn() } }));
jest.mock("../models/Ticket", () => ({ __esModule: true, default: { findAll: jest.fn(), update: jest.fn() } }));
jest.mock("../models/Contact", () => ({ __esModule: true, default: {} }));
jest.mock("../models/Whatsapp", () => ({ __esModule: true, default: {} }));
jest.mock("../libs/cache", () => ({ __esModule: true, default: { get: jest.fn(), set: jest.fn(), del: jest.fn() } }));
jest.mock("../services/AgentProactiveServices/proactiveSendWhatsApp", () => ({
  sendProactiveWhatsAppText: jest.fn()
}));

const NOW = new Date("2026-12-23T15:00:00Z"); // 12h em São Paulo
const ago = (h: number) => new Date(NOW.getTime() - h * 3600000);

describe("follow-up de 4 horas", () => {
  let last: any;
  let client: any[];
  let already: any;

  beforeEach(() => {
    jest.clearAllMocks();
    process.env.FOLLOW_UP_GAP_MS = "0";
    last = { fromMe: true, body: "\u200e Qual o carro?", createdAt: ago(5) };
    client = [{ body: "quero capa", createdAt: ago(6) }];
    already = null;
    (Setting.findAll as jest.Mock).mockResolvedValue([
      { companyId: 3, value: JSON.stringify({ enabled: true, activatedAt: ago(24).toISOString() }) }
    ]);
    (Ticket.findAll as jest.Mock).mockResolvedValue([{ id: 1, companyId: 3, contactId: 9, contact: {} }]);
    (Message.findOne as jest.Mock).mockImplementation(async ({ where }) => (where.body ? already : last));
    (Message.findAll as jest.Mock).mockImplementation(async () => client);
    (cacheLayer.get as jest.Mock).mockResolvedValue(null);
    (sendProactiveWhatsAppText as jest.Mock).mockResolvedValue(true);
  });

  it("envia o texto exato uma vez", async () => {
    expect(await runNoReplyFollowUpJob(NOW)).toBe(1);
    expect((sendProactiveWhatsAppText as jest.Mock).mock.calls[0][2]).toBe(FOLLOW_UP_TEXT);
  });

  it.each([
    ["menos de 4 horas", () => (last.createdAt = ago(3))],
    ["última mensagem é do cliente", () => (last.fromMe = false)],
    ["resposta digitada no celular", () => (last.body = "oi, sou o Marionildo")],
    ["conversa anterior à ativação", () => (client = [])],
    ["cliente disse que não quer", () => (client = [{ body: "não quero, obrigado" }])],
    ["já recebeu antes", () => (already = { id: 1 })],
    [
      "loja respondeu pelo celular",
      () => (cacheLayer.get as jest.Mock).mockImplementation(async (k: string) =>
        k.startsWith("agent:paused") ? ago(8).toISOString() : null
      )
    ],
    [
      "pedido fechado",
      () => (cacheLayer.get as jest.Mock).mockImplementation(async (k: string) =>
        k.startsWith("ai:order") ? ago(8).toISOString() : null
      )
    ]
  ])("não envia: %s", async (_name, arrange) => {
    arrange();
    expect(await runNoReplyFollowUpJob(NOW)).toBe(0);
  });

  it("sem configuração ligada não faz nada", async () => {
    (Setting.findAll as jest.Mock).mockResolvedValue([]);
    expect(await runNoReplyFollowUpJob(NOW)).toBe(0);
  });

  it("só envia entre 8h e 18h de São Paulo", () => {
    expect(isFollowUpHour(new Date("2026-12-23T10:59:00Z"))).toBe(false);
    expect(isFollowUpHour(new Date("2026-12-23T11:00:00Z"))).toBe(true);
    expect(isFollowUpHour(new Date("2026-12-23T20:59:00Z"))).toBe(true);
    expect(isFollowUpHour(new Date("2026-12-23T21:00:00Z"))).toBe(false);
    expect(clientDeclined("Não preciso mais")).toBe(true);
    expect(clientDeclined("não sei o modelo")).toBe(false);
  });

  it("não envia aos domingos, e o de sábado à noite sai na segunda", () => {
    expect(isFollowUpHour(new Date("2026-12-27T15:00:00Z"))).toBe(false);
    expect(isFollowUpHour(new Date("2026-12-28T11:00:00Z"))).toBe(true);
  });

  it("mensagem ao vivo tira a marca de importado", async () => {
    const ticket: any = { id: 155, imported: new Date(), setDataValue: jest.fn() };
    await releaseImportedTicket(ticket);
    expect(ticket.imported).toBeNull();
    expect(Ticket.update).toHaveBeenCalled();
  });
});
