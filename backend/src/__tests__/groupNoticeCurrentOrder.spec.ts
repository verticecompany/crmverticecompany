import Message from "../models/Message";
import cacheLayer from "../libs/cache";
import {
  resolveGroupNoticeSummaryFields,
  trimDiaPeriodo
} from "../services/PromptServices/resolveGroupNoticeFields";

jest.mock("../models/Message", () => ({ __esModule: true, default: { findAll: jest.fn() } }));
jest.mock("../libs/cache", () => ({ __esModule: true, default: { get: jest.fn(), set: jest.fn() } }));
jest.mock("../providers/gemini/runtime/GeminiAgentResponseService", () => ({
  createGeminiAgentResponse: jest.fn()
}));

const msg = (body: string, fromMe = false) => ({ body, fromMe });

describe("aviso do grupo só com o pedido atual", () => {
  it.each([
    ["Vou amanhã de manhã, coloca que é teste", "amanhã de manhã"],
    ["Inteiro, 5 lugares. Quero em courvin, preto. Vou amanhã de manhã, coloca que é teste", "amanhã de manhã"],
    ["Amanha de manha. Coloca no pedido que é um TESTE", "Amanha de manha"],
    ["passo aí sábado às 10h pode ser?", "sábado às 10h"],
    ["quarta de manhã ou quinta à tarde", "quarta de manhã ou quinta à tarde"],
    ["vou amanhã depois do almoço", "amanhã depois do almoço"],
    ["não posso amanhã, só sexta", "não posso amanhã, só sexta"],
    ["ainda vou ver", "ainda vou ver"]
  ])("dia e período: %s", (input, expected) => {
    expect(trimDiaPeriodo(input)).toBe(expected);
  });

  const resolve = () =>
    resolveGroupNoticeSummaryFields({
      ticket: { id: 122 } as any,
      toolCallFields: { tipo_capa: "Igual ao original" },
      knownFacts: {}
    });

  it("não herda o tipo de capa do pedido anterior", async () => {
    (cacheLayer.get as jest.Mock).mockResolvedValue("2026-12-22T16:40:00.000Z");
    // findAll vem do mais novo para o mais antigo, já filtrado pelo fim do pedido anterior.
    (Message.findAll as jest.Mock).mockResolvedValue([
      msg("Vou amanhã de manhã"),
      msg("Quero em courvin, preto"),
      msg("Quero capa nova pro HB20")
    ]);
    const fields = await resolve();
    expect(fields.tipo_capa).toBe("");
    expect((Message.findAll as jest.Mock).mock.calls[0][0].where.createdAt).toBeDefined();
  });

  it("mantém o tipo quando o cliente respondeu a pergunta neste pedido", async () => {
    (cacheLayer.get as jest.Mock).mockResolvedValue(null);
    (Message.findAll as jest.Mock).mockResolvedValue([
      msg("a primeira"),
      msg("Igual à original ou outro estilo?", true)
    ]);
    expect((await resolve()).tipo_capa).toBe("Igual ao original");
  });
});
