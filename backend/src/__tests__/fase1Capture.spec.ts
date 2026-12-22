const mockAxiosPost = jest.fn();
const mockAxiosGet = jest.fn();
const mockAxiosRequest = jest.fn();

jest.mock("axios", () => ({
  __esModule: true,
  default: {
    post: (...args: any[]) => mockAxiosPost(...args),
    get: (...args: any[]) => mockAxiosGet(...args),
    request: (...args: any[]) => mockAxiosRequest(...args)
  }
}));

const mockCapiFindOne = jest.fn();
const mockCapiCreate = jest.fn();
const mockMetaPageFindAll = jest.fn();
const mockSettingFindOne = jest.fn();
const mockSettingCreate = jest.fn();
const mockContactFindOne = jest.fn();
const mockContactCreate = jest.fn();
const mockContactUpdate = jest.fn();
const mockTagFindOrCreate = jest.fn();
const mockContactTagFindOrCreate = jest.fn();
const mockContactWalletFindOrCreate = jest.fn();
const mockContactCustomFieldCreate = jest.fn();
const mockLeadCreateService = jest.fn();
const mockCaptureSubmissionCreate = jest.fn();
const mockWhatsappFindByPk = jest.fn();
const mockWhatsappFindOne = jest.fn();
const mockUserQueueFindAll = jest.fn();

jest.mock("../database", () => ({}));
jest.mock("../libs/socket", () => ({
  getIO: () => ({ to: () => ({ emit: jest.fn() }), emit: jest.fn() })
}));
jest.mock("../utils/logger", () => ({
  info: jest.fn(),
  warn: jest.fn(),
  error: jest.fn()
}));

jest.mock("../models/CapiEventLog", () => ({
  __esModule: true,
  default: {
    findOne: (...args: any[]) => mockCapiFindOne(...args),
    create: (...args: any[]) => mockCapiCreate(...args)
  }
}));

jest.mock("../models/MetaPageConnection", () => ({
  __esModule: true,
  default: {
    findAll: (...args: any[]) => mockMetaPageFindAll(...args)
  }
}));

jest.mock("../models/Setting", () => ({
  __esModule: true,
  default: {
    findOne: (...args: any[]) => mockSettingFindOne(...args),
    create: (...args: any[]) => mockSettingCreate(...args)
  }
}));

jest.mock("../models/Contact", () => ({
  __esModule: true,
  default: {
    findOne: (...args: any[]) => mockContactFindOne(...args),
    create: (...args: any[]) => mockContactCreate(...args)
  }
}));

jest.mock("../models/Tag", () => ({
  __esModule: true,
  default: {
    findOrCreate: (...args: any[]) => mockTagFindOrCreate(...args)
  }
}));

jest.mock("../models/ContactTag", () => ({
  __esModule: true,
  default: {
    findOrCreate: (...args: any[]) => mockContactTagFindOrCreate(...args)
  }
}));

jest.mock("../models/ContactWallet", () => ({
  __esModule: true,
  default: {
    findOne: jest.fn().mockResolvedValue(null),
    create: jest.fn().mockResolvedValue({}),
    findOrCreate: (...args: any[]) => mockContactWalletFindOrCreate(...args)
  }
}));

jest.mock("../models/ContactCustomField", () => ({
  __esModule: true,
  default: {
    findOne: jest.fn().mockResolvedValue(null),
    create: (...args: any[]) => mockContactCustomFieldCreate(...args),
    destroy: jest.fn()
  }
}));

jest.mock("../models/UserQueue", () => ({
  __esModule: true,
  default: {
    findAll: (...args: any[]) => mockUserQueueFindAll(...args)
  }
}));

jest.mock("../models/Whatsapp", () => ({
  __esModule: true,
  default: {
    findByPk: (...args: any[]) => mockWhatsappFindByPk(...args),
    findOne: (...args: any[]) => mockWhatsappFindOne(...args)
  }
}));

jest.mock("../models/CaptureSubmission", () => ({
  __esModule: true,
  default: {
    create: (...args: any[]) => mockCaptureSubmissionCreate(...args)
  }
}));

jest.mock("../models/TrackingLink", () => ({
  __esModule: true,
  default: {
    findOne: jest.fn(),
    findAll: jest.fn()
  }
}));

jest.mock("../models/Ticket", () => ({ __esModule: true, default: {} }));
jest.mock("../models/TicketTag", () => ({ __esModule: true, default: {} }));
jest.mock("../models/User", () => ({ __esModule: true, default: { findByPk: jest.fn() } }));
jest.mock("../models/Chat", () => ({ __esModule: true, default: { create: jest.fn() } }));
jest.mock("../models/ChatUser", () => ({ __esModule: true, default: { create: jest.fn() } }));
jest.mock("../models/ChatMessage", () => ({ __esModule: true, default: { create: jest.fn() } }));
jest.mock("../models/FlowBuilder", () => ({ FlowBuilderModel: { findByPk: jest.fn() } }));
jest.mock("../models/CaptureForm", () => ({ __esModule: true, default: {} }));
jest.mock("../models/CaptureFormField", () => ({ __esModule: true, default: {} }));

jest.mock("../services/LeadSalesServices/CreateService", () => ({
  __esModule: true,
  default: (...args: any[]) => mockLeadCreateService(...args)
}));

jest.mock("../services/TicketServices/FindOrCreateTicketService", () => ({
  __esModule: true,
  default: jest.fn()
}));
jest.mock("../helpers/GetDefaultWhatsApp", () => ({ __esModule: true, default: jest.fn() }));
jest.mock("../services/WbotServices/SendWhatsAppMessage", () => ({
  __esModule: true,
  default: jest.fn()
}));
jest.mock("../services/WhatsAppOficial/SendWhatsAppOficialMessage", () => ({
  __esModule: true,
  default: jest.fn()
}));
jest.mock("../services/WebhookService/ActionsWebhookService", () => ({
  ActionsWebhookService: jest.fn()
}));
jest.mock("../helpers/SendMail", () => ({ SendMail: jest.fn() }));

import { sha256Hash, normalizeAndHashUserData, sendCapiEvent } from "../services/CaptureServices/CapiService";
import { checkUserCapturePermission } from "../services/CaptureServices/CapturePermissionsService";
import { processFormSubmission } from "../services/CaptureServices/CaptureProcessingService";
import { buildTrackingWhatsAppUrl } from "../services/CaptureServices/TrackingLinkService";

describe("Fase 1 - Captação Services", () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  test("hashes and normalizes Meta CAPI user_data per SHA-256 spec", () => {
    const hashed = normalizeAndHashUserData({
      email: "  Maria.Silva@Example.COM ",
      phone: "+55 (11) 99988-7766",
      name: "Maria Clara Silva"
    });
    expect(hashed.em).toEqual([sha256Hash("maria.silva@example.com")]);
    expect(hashed.ph).toEqual([sha256Hash("5511999887766")]);
    expect(hashed.fn).toEqual([sha256Hash("maria")]);
    expect(hashed.ln).toEqual([sha256Hash("silva")]);
  });

  test("deduplicates non-test CAPI events with matching eventId and posts to Graph API", async () => {
    const existingLog = { id: 99, status: "sent", eventId: "lead_evt_1" };
    mockCapiFindOne.mockResolvedValueOnce(existingLog);

    const deduped = await sendCapiEvent({
      companyId: 1,
      eventName: "Lead",
      eventId: "lead_evt_1",
      sourceType: "form"
    });
    expect(deduped).toBe(existingLog);
    expect(mockAxiosPost).not.toHaveBeenCalled();

    mockCapiFindOne.mockResolvedValueOnce(null);
    mockMetaPageFindAll.mockResolvedValueOnce([
      { pixelId: "1234567890", capiAccessToken: "EAA_SECRET" }
    ]);
    mockAxiosPost.mockResolvedValueOnce({ data: { events_received: 1 } });
    mockCapiCreate.mockImplementation(async (payload: any) => ({ id: 100, ...payload }));

    const sent = await sendCapiEvent({
      companyId: 1,
      eventName: "Purchase",
      eventId: "purchase_evt_2",
      sourceType: "crm",
      customData: { value: 1500, currency: "BRL" },
      userData: { email: "buyer@test.com", phone: "5511988887777" }
    });
    expect(sent.status).toBe("sent");
    expect(mockAxiosPost).toHaveBeenCalledTimes(1);
    expect(mockAxiosPost.mock.calls[0][0]).toContain("/1234567890/events");
  });

  test("processes form submission with scoring, disqualification (contact_only), and qualification (lead + round-robin)", async () => {
    mockContactFindOne.mockResolvedValue(null);
    mockContactCreate.mockImplementation(async (data: any) => ({
      id: 501,
      ...data,
      update: mockContactUpdate
    }));
    mockTagFindOrCreate.mockResolvedValue([{ id: 7, name: "Inbound" }]);
    mockContactTagFindOrCreate.mockResolvedValue([{}, true]);
    mockContactWalletFindOrCreate.mockResolvedValue([{}, true]);
    mockCaptureSubmissionCreate.mockImplementation(async (data: any) => ({ id: 88, ...data }));
    mockLeadCreateService.mockResolvedValue({ id: 700, name: "Ana Souza" });
    mockMetaPageFindAll.mockResolvedValue([]);

    const updateFormCursor = jest.fn().mockResolvedValue(undefined);
    const form: any = {
      id: 10,
      companyId: 2,
      name: "Diagnostico VIP",
      origin: "Form VIP",
      pipelineId: 3,
      stageKey: "new",
      tagNames: ["Inbound"],
      distributionMode: "round_robin",
      roundRobinUserIds: [11, 22],
      roundRobinCursor: 1,
      minQualifyScore: 10,
      disqualifyAction: "contact_only",
      webhookUrl: null,
      capiPixelId: null,
      update: updateFormCursor,
      increment: jest.fn().mockResolvedValue(undefined)
    };

    const fields: any[] = [
      { fieldKey: "nome", label: "Nome", required: true, mapTarget: "contact.name" },
      { fieldKey: "telefone", label: "WhatsApp", required: true, mapTarget: "contact.number" },
      {
        fieldKey: "faturamento",
        label: "Faturamento",
        required: true,
        mapTarget: "custom",
        options: [
          { label: "Até 10k", value: "ate_10k", score: 5 },
          { label: "Acima 50k", value: "acima_50k", score: 15 }
        ]
      }
    ];

    // Disqualified submission -> creates contact only, no LeadSale
    const lowSub = await processFormSubmission({
      form,
      fields,
      body: { nome: "Pedro", telefone: "11999990000", faturamento: "ate_10k" }
    });
    expect(lowSub.status).toBe("disqualified");
    expect(lowSub.qualified).toBe(false);
    expect(lowSub.computedScore).toBe(5);
    expect(mockLeadCreateService).not.toHaveBeenCalled();

    // Qualified submission -> creates LeadSale + rotates round-robin user index 1 (userId=22) -> next cursor 0
    const highSub = await processFormSubmission({
      form,
      fields,
      body: { nome: "Ana Souza", telefone: "11988881111", faturamento: "acima_50k" }
    });
    expect(highSub.status).toBe("created");
    expect(highSub.errorMessage).toBeNull();
    expect(highSub.qualified).toBe(true);
    expect(highSub.computedScore).toBe(15);
    expect(mockLeadCreateService).toHaveBeenCalledTimes(1);
    expect(mockLeadCreateService.mock.calls[0][0].responsibleId).toBe(22);
    expect(updateFormCursor).toHaveBeenCalledWith(expect.objectContaining({ roundRobinCursor: 0 }));
  });

  test("enforces capture role permissions and generates UTM WhatsApp link with ref slug", async () => {
    mockSettingFindOne.mockResolvedValue({
      value: JSON.stringify({
        user: { view: true, create: false, edit: false, delete: false },
        supervisor: { view: true, create: true, edit: true, delete: false }
      })
    });

    expect(await checkUserCapturePermission({ companyId: 1, profile: "user" }, "create")).toBe(false);
    expect(await checkUserCapturePermission({ companyId: 1, profile: "supervisor" }, "edit")).toBe(true);
    expect(await checkUserCapturePermission({ companyId: 1, profile: "admin" }, "delete")).toBe(true);

    const url = buildTrackingWhatsAppUrl({
      slug: "promo-meta-abril",
      phoneNumber: "+55 11 97777-6666",
      prefillMessage: "Quero saber mais sobre o plano"
    });
    expect(url).toContain("https://wa.me/5511977776666?text=");
    expect(decodeURIComponent(url)).toContain("[ref:promo-meta-abril]");
  });
});
