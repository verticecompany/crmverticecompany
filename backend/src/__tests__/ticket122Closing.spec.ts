jest.mock("../libs/cache", () => {
  const store = new Map<string, string>();
  return {
    __esModule: true,
    default: {
      get: jest.fn(async (k: string) => store.get(k) || null),
      set: jest.fn(async (k: string, v: string) => void store.set(k, v))
    }
  };
});
jest.mock("../models/Message", () => ({ findOne: jest.fn(async () => null), findAll: jest.fn(async () => []) }));
jest.mock("../services/WbotServices/wbotMessageListener", () => ({ verifyMessage: jest.fn() }));

import { maybeSendHandoffAutoReply } from "../services/WbotServices/maybeSendHandoffAutoReply";
import { markAiHandoff } from "../services/WbotServices/aiHandoffState";
import { trimDiaPeriodo } from "../services/PromptServices/resolveGroupNoticeFields";

/** dataWebhook sem o marcador, como ficou o ticket 122 depois que o agente o regravou. */
const ticket = (id: number): any => ({
  id, status: "open", isBot: false, useIntegration: false, userId: 5, dataWebhook: { agentState: {} }
});

const ask = async (t: any, body: string) => {
  const send = jest.fn(async () => {});
  const handled = await maybeSendHandoffAutoReply({
    ticket: t, contact: { name: "Luiz" } as any, send, isGroup: false, fromMe: false, isImported: false, body
  });
  return { handled, sent: (send.mock.calls[0] as any)?.[0] };
};

describe("ticket 122, depois do pedido fechado", () => {
  it("pergunta de valor recebe um aviso único", async () => {
    await markAiHandoff(1);
    expect((await ask(ticket(1), "E qual vai ser o valor?")).sent).toBe(
      "O Marionildo já vai te passar o valor aqui, Luiz 😊"
    );
    expect(await ask(ticket(1), "quanto fica?")).toEqual({ handled: true, sent: undefined });
  });

  it("outra mensagem antes não impede a resposta sobre o valor", async () => {
    await markAiHandoff(2);
    expect((await ask(ticket(2), "Quanto tempo demora?")).sent).toContain("já vai te chamar");
    expect((await ask(ticket(2), "Qual o preço?")).sent).toContain("passar o valor");
  });

  it("ticket que a IA não transferiu segue o fluxo normal", async () => {
    expect(await ask(ticket(3), "qual o valor?")).toEqual({ handled: false, sent: undefined });
  });

  it("dia e período não leva a mensagem inteira", () => {
    expect(trimDiaPeriodo("Amanha de manha. Coloca no pedido que é um TESTE, por favor")).toBe("Amanha de manha");
    expect(trimDiaPeriodo("sexta à tarde")).toBe("sexta à tarde");
  });
});
