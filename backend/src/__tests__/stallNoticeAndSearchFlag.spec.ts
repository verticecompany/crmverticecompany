jest.mock("../models/Ticket", () => ({ __esModule: true, default: { findByPk: jest.fn().mockResolvedValue(null) } }));

import { claimStallNotice, clearStallNotice, STALL_RENOTIFY_AFTER_MS } from "../services/WbotServices/agentStallState";
import { isGeminiGoogleSearchEnabled } from "../providers/gemini/utils/geminiGoogleSearch";
import { substituteTransferCustomerName } from "../helpers/assistantTransferIntent";

describe("aviso de travada uma vez só", () => {
  const ticket = { id: 122, dataWebhook: null } as any;

  it("avisa uma vez, libera após resposta e após 30 minutos", async () => {
    const t0 = 1_000_000;
    expect(claimStallNotice(ticket, t0)).toBe(true);
    expect(claimStallNotice(ticket, t0 + 1_000)).toBe(false);
    await clearStallNotice(ticket);
    expect(claimStallNotice(ticket, t0 + 2_000)).toBe(true);
    expect(claimStallNotice(ticket, t0 + 2_000 + STALL_RENOTIFY_AFTER_MS)).toBe(true);
  });

  it("respeita o aviso salvo antes de um deploy", () => {
    const saved = { id: 999, dataWebhook: { agentStall: { notifiedAt: 5_000_000 } } } as any;
    expect(claimStallNotice(saved, 5_000_100)).toBe(false);
  });
});

describe("pesquisa Google e nome", () => {
  afterEach(() => delete process.env.GEMINI_GOOGLE_SEARCH_PROMPT_IDS);

  it("fica desligada sem a variável e liga só para o agente listado", () => {
    expect(isGeminiGoogleSearchEnabled(4)).toBe(false);
    process.env.GEMINI_GOOGLE_SEARCH_PROMPT_IDS = "4";
    expect(isGeminiGoogleSearchEnabled(4)).toBe(true);
    expect(isGeminiGoogleSearchEnabled(5)).toBe(false);
  });

  it("nunca deixa {nome} literal", () => {
    expect(substituteTransferCustomerName("Oi, {nome} {{nome}}", "Luiz")).toBe("Oi, Luiz Luiz");
    expect(substituteTransferCustomerName("Perfeito, {nome}!", "")).toBe("Perfeito, tudo certo!");
  });
});
