jest.mock("../utils/logger", () => ({
  __esModule: true,
  default: { info: jest.fn(), warn: jest.fn(), error: jest.fn(), debug: jest.fn() }
}));

jest.mock("../services/PromptServices/PromptSmartActionExecutorService", () => ({
  executeSmartAction: jest.fn()
}));

import { tryHandleInventoryProductInbound } from "../services/PromptServices/tryHandleInventoryProductInbound";
import { executeSmartAction } from "../services/PromptServices/PromptSmartActionExecutorService";
import { shouldSendOutbound } from "../services/PromptServices/AgentOutboundGuard";
import { isInventoryActionTool } from "../services/PromptServices/isInventoryActionTool";

const DIA = "Qual dia e período fica melhor para você vir na loja?";

const ticketWith = (lastReply: string): any => ({
  dataWebhook: {
    agentState: {
      llmFirstState: { promptId: 4, lastReply, lastAssistantQuestion: DIA, askedQuestions: [DIA] },
      lastOutboundHashes: [
        { hash: "a", text: DIA.toLowerCase(), ts: new Date().toISOString(), promptId: 4 },
        { hash: "b", text: lastReply.toLowerCase(), ts: new Date().toISOString(), promptId: 4 }
      ]
    }
  }
});

jest.mock("../libs/cache", () => ({ __esModule: true, default: { get: jest.fn(), set: jest.fn() } }));

describe("ticket 122", () => {
  it("deixa a pergunta voltar depois de uma digressão", () => {
    expect(shouldSendOutbound(DIA, ticketWith("A capa pode ser limpa com pano úmido."), 4).send).toBe(true);
  });

  it("bloqueia repetir a pergunta da última mensagem", () => {
    expect(shouldSendOutbound(DIA, ticketWith(`Certo. ${DIA}`), 4).send).toBe(false);
  });

  it("com inventário desligado, inventory-inbound não responde nada", async () => {
    const result = await tryHandleInventoryProductInbound({
      prompt: { id: 4, cerebro: JSON.stringify({ guimoV2Inventory: { enabled: false } }) } as any,
      ticket: { id: 122, companyId: 3 } as any,
      contact: {} as any,
      userText: "quanto custa a capa? tem em estoque?"
    });
    expect(result).toMatchObject({ handled: false, reply: "", reason: "inventory_disabled" });
    expect(executeSmartAction).not.toHaveBeenCalled();
  });

  it("reconhece as ferramentas de inventário", () => {
    ["consultarprodutos", "passarpreco", "consultar_estoque", "enviar_link_produto"].forEach(slug =>
      expect(isInventoryActionTool({ slug })).toBe(true)
    );
    ["avisar_grupo_whatsapp", "transferir_chamado"].forEach(slug =>
      expect(isInventoryActionTool({ slug })).toBe(false)
    );
  });
});

describe("próxima pergunta sem o modelo de linguagem", () => {
  it("reconhece o carro dito só pelo modelo", async () => {
    const Message = require("../models/Message").default;
    jest.spyOn(Message, "findAll").mockResolvedValue([{ fromMe: false, body: "Logan 2019" }]);
    const { resolveGroupNoticeSummaryFields } = require("../services/PromptServices/resolveGroupNoticeFields");
    const fields = await resolveGroupNoticeSummaryFields({ ticket: { id: 243 }, toolCallFields: {} });
    expect(fields.carro).toBe("Logan 2019");
  });
});
