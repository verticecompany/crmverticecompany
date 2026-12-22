import {
  hydrateTicketFlowVariables,
  resolveFlowTemplate,
  setTicketFlowVariable,
  setTicketFlowVariablesBulk
} from "../services/WebhookService/flowVariableResolver";
import { canUserViewTicket } from "../helpers/canUserViewTicket";
import {
  buildV2StructuredPromptText,
  type PromptV2Body
} from "../helpers/promptV2Payload";

describe("flowVariableResolver (dual {{var}} / ${var} persistence)", () => {
  beforeEach(() => {
    (global as any).flowVariables = {};
  });

  it("resolveFlowTemplate interpola {{var}}, ${var} e campos do contato", () => {
    const mockTicket: any = {
      id: 42,
      dataWebhook: {
        flowVariables: {
          empresa: "Vértice Auto",
          plano: "Pro"
        }
      },
      queue: { name: "Comercial" }
    };

    const result = resolveFlowTemplate(
      "Olá {{contact.name}}, da empresa ${empresa}, plano {{plano}} na fila {{department.name}}!",
      {
        ticket: mockTicket,
        dataNoWebhook: { nome: "Maria", numero: "5511999999999" }
      }
    );

    expect(result).toBe(
      "Olá Maria, da empresa Vértice Auto, plano Pro na fila Comercial!"
    );
  });

  it("setTicketFlowVariable e setTicketFlowVariablesBulk persistem no ticket.dataWebhook.flowVariables", async () => {
    const updateMock = jest.fn().mockImplementation(async (patch: any) => {
      mockTicket.dataWebhook = patch.dataWebhook;
    });
    const mockTicket: any = {
      id: 77,
      dataWebhook: { oldFlag: true },
      update: updateMock
    };

    await setTicketFlowVariable(mockTicket, "cidade", "Belo Horizonte", true);
    await setTicketFlowVariablesBulk(mockTicket, {
      servico: "CNH AB",
      origem: "WhatsApp"
    });

    expect(mockTicket.dataWebhook.oldFlag).toBe(true);
    expect(mockTicket.dataWebhook.flowVariables).toEqual({
      cidade: "Belo Horizonte",
      servico: "CNH AB",
      origem: "WhatsApp"
    });

    // Hidratação em outro turno / memória vazia
    (global as any).flowVariables = {};
    const hydrated = hydrateTicketFlowVariables(mockTicket);
    expect(hydrated.cidade).toBe("Belo Horizonte");
    expect((global as any).flowVariables["77_servico"]).toBe("CNH AB");
  });
});

describe("canUserViewTicket — Modo visibilidade própria fila (own_queues)", () => {
  it("usuário com own_queues vê colegas na mesma fila mas não em outra fila", () => {
    const agent: any = {
      id: 10,
      profile: "user",
      ticketVisibility: "own_queues",
      allUserChat: "disabled",
      allHistoric: "disabled",
      allTicket: "disable",
      queues: [{ id: 5 }]
    };

    expect(
      canUserViewTicket(agent, {
        userId: 11,
        queueId: 5,
        status: "open",
        companyId: 1
      })
    ).toBe(true);

    expect(
      canUserViewTicket(agent, {
        userId: 11,
        queueId: 9,
        status: "open",
        companyId: 1
      })
    ).toBe(false);
  });
});

describe("PromptV2 orchestration directives", () => {
  it("injeta regras de orquestração multi-agente, palavras-chave e handoff CRM", () => {
    const v2: PromptV2Body = {
      schemaVersion: 2,
      integration: { apiKey: "k" },
      agent: { name: "Orquestrador", objective: "Qualificar e rotear" },
      generalRules: "Seja direto.",
      attendance: { script: "Pergunte o interesse." },
      faq: [],
      faqEnabled: true,
      knowledge: { enabled: true, manualText: "", websites: [], sources: [] },
      knowledgeEnabled: true,
      smartActions: [],
      mediaLibrary: [],
      orchestration: {
        agentTier: "orchestrator",
        specialistPromptIds: [21, 22],
        ensureOpportunityOnHandoff: true,
        crmAutoSummaryOnHandoff: true,
        transferKeywords: ["falar com humano", "atendente"],
        closureKeywords: ["encerrar atendimento"]
      }
    };

    const promptText = buildV2StructuredPromptText(v2, 1);
    expect(promptText).toContain("## Orquestração e Regras de Handoff");
    expect(promptText).toContain("Orquestrador Comercial");
    expect(promptText).toContain("Especialistas vinculados (IDs): 21, 22");
    expect(promptText).toContain("falar com humano");
    expect(promptText).toContain("encerrar atendimento");
  });
});
