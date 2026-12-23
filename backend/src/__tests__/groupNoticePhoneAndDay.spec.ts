import Contact from "../models/Contact";
import Message from "../models/Message";
import { resolveWaPhone, toWaPhone } from "../helpers/resolveWaPhone";
import { trimDiaPeriodo } from "../services/PromptServices/resolveGroupNoticeFields";

jest.mock("../models/Contact", () => ({ __esModule: true, default: { findByPk: jest.fn() } }));
jest.mock("../models/Message", () => ({ __esModule: true, default: { findAll: jest.fn() } }));
jest.mock("../libs/cache", () => ({ __esModule: true, default: { get: jest.fn(), set: jest.fn() } }));

describe("dia e período com frases variadas", () => {
  it.each([
    ["Não sei o tipo ainda. Vou amanhã de manhã, coloca que é teste", "amanhã de manhã"],
    ["não sei o tipo ainda, vou amanhã de manhã", "amanhã de manhã"],
    ["Não quero colorida. Passo aí sexta às 15h", "sexta às 15h"],
    ["amanhã, não sei a hora certa", "amanhã"],
    ["coloca que é teste. Passo depois das 14h", "depois das 14h"],
    ["acho que sábado de manhã, antes do almoço", "sábado de manhã, antes do almoço"],
    ["vou no fim da tarde de quinta", "no fim da tarde de quinta"],
    ["semana que vem na terça, tá bom?", "semana que vem na terça"],
    ["lá pelas 9 da manhã de segunda-feira", "lá pelas 9 da manhã de segunda-feira"],
    ["dia 28 ao meio dia", "dia 28 ao meio dia"],
    ["Hoje às 17:30 se der certo", "Hoje às 17:30"],
    ["depois de amanhã cedo eu apareço", "depois de amanhã cedo"],
    ["vou entre 10h e 11h na quarta", "entre 10h e 11h na quarta"],
    ["não posso amanhã, só sexta", "não posso amanhã, só sexta"],
    ["Não vou conseguir hoje. Passo amanhã à tarde", "amanhã à tarde"],
    ["quero courvin preto, 5 lugares. Passo sábado", "sábado"]
  ])("%s", (input, expected) => {
    expect(trimDiaPeriodo(input)).toBe(expected);
  });
});

describe("telefone do link wa.me", () => {
  beforeEach(() => {
    jest.clearAllMocks();
    (Contact.findByPk as jest.Mock).mockResolvedValue(null);
    (Message.findAll as jest.Mock).mockResolvedValue([]);
  });
  const ticket = { id: 122, contactId: 1045 };

  it("ignora texto do modelo e usa o cadastro", async () => {
    expect(await resolveWaPhone(ticket, { number: "554497041080" }, "não informado")).toBe("554497041080");
  });

  it("busca o cadastro quando o contato chega incompleto", async () => {
    (Contact.findByPk as jest.Mock).mockResolvedValue({ number: "554497041080" });
    expect(await resolveWaPhone(ticket, {}, "{telefone}")).toBe("554497041080");
  });

  it("código LID no cadastro: usa o número que veio na mensagem", async () => {
    (Message.findAll as jest.Mock).mockResolvedValue([
      { dataJson: JSON.stringify({ key: { remoteJid: "121122456608837@lid", sender_pn: "554498416821@s.whatsapp.net" } }) }
    ]);
    expect(await resolveWaPhone(ticket, { number: "121122456608837" })).toBe("554498416821");
  });

  it("sem telefone válido devolve vazio", async () => {
    expect(await resolveWaPhone(ticket, { number: "121122456608837" })).toBe("");
    expect(toWaPhone("120363416283291244@g.us")).toBe("");
    expect(toWaPhone("(44) 99704-1080")).toBe("5544997041080");
  });
});
