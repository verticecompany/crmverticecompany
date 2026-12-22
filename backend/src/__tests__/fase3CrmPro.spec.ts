const mockCadenceFindOne = jest.fn();
const mockEnrollmentFindOne = jest.fn();
const mockEnrollmentCreate = jest.fn();
const mockEnrollmentFindAll = jest.fn();
const mockSettingFindOne = jest.fn();
const mockDocFindOne = jest.fn();
const mockDocCreate = jest.fn();
const mockLeadFindOne = jest.fn();
const mockContactFindAll = jest.fn();
const mockTicketFindAll = jest.fn();
const mockContactUpdate = jest.fn();
const mockContactDestroy = jest.fn();

jest.mock("../database", () => ({}));
jest.mock("../utils/logger", () => ({
  info: jest.fn(),
  warn: jest.fn(),
  error: jest.fn()
}));
jest.mock("../models/CrmFollowUpCadence", () => ({
  __esModule: true,
  default: {
    findOne: (...args: any[]) => mockCadenceFindOne(...args),
    findAll: jest.fn()
  }
}));
jest.mock("../models/CrmCadenceEnrollment", () => ({
  __esModule: true,
  default: {
    findOne: (...args: any[]) => mockEnrollmentFindOne(...args),
    create: (...args: any[]) => mockEnrollmentCreate(...args),
    findAll: (...args: any[]) => mockEnrollmentFindAll(...args)
  }
}));
jest.mock("../models/CrmRecoveryCampaign", () => ({ __esModule: true, default: {} }));
jest.mock("../models/LeadSale", () => ({
  __esModule: true,
  default: { findOne: (...args: any[]) => mockLeadFindOne(...args), findAll: jest.fn() }
}));
jest.mock("../models/Contact", () => ({
  __esModule: true,
  default: {
    findByPk: jest.fn(),
    findOne: jest.fn(),
    findAll: (...args: any[]) => mockContactFindAll(...args),
    update: (...args: any[]) => mockContactUpdate(...args),
    destroy: (...args: any[]) => mockContactDestroy(...args)
  }
}));
jest.mock("../models/Ticket", () => ({
  __esModule: true,
  default: { findAll: (...args: any[]) => mockTicketFindAll(...args), findOne: jest.fn() }
}));
jest.mock("../models/Message", () => ({ __esModule: true, default: { findOne: jest.fn() } }));
jest.mock("../models/Tag", () => ({ __esModule: true, default: {} }));
jest.mock("../models/ContactTag", () => ({ __esModule: true, default: {} }));
jest.mock("../models/Activity", () => ({ __esModule: true, default: { create: jest.fn() } }));
jest.mock("../models/Whatsapp", () => ({ __esModule: true, default: {} }));
jest.mock("../models/User", () => ({ __esModule: true, default: {} }));
jest.mock("../models/Inventory", () => ({ __esModule: true, default: {} }));
jest.mock("../models/CrmDocumentTemplate", () => ({ __esModule: true, default: {} }));
jest.mock("../models/CrmDocument", () => ({
  __esModule: true,
  default: {
    findOne: (...args: any[]) => mockDocFindOne(...args),
    create: (...args: any[]) => mockDocCreate(...args)
  }
}));
jest.mock("../models/LeadPipeline", () => ({ __esModule: true, default: {} }));
jest.mock("../models/LeadPipelineStage", () => ({ __esModule: true, default: {} }));
jest.mock("../models/CrmLossReason", () => ({ __esModule: true, default: {} }));
jest.mock("../models/CrmScheduledReport", () => ({ __esModule: true, default: {} }));
jest.mock("../models/Setting", () => ({
  __esModule: true,
  default: { findOne: (...args: any[]) => mockSettingFindOne(...args), create: jest.fn() }
}));
jest.mock("../helpers/GetDefaultWhatsApp", () => ({ __esModule: true, default: jest.fn() }));
jest.mock("../services/TicketServices/FindOrCreateTicketService", () => ({ __esModule: true, default: jest.fn() }));
jest.mock("../services/WbotServices/SendWhatsAppMessage", () => ({ __esModule: true, default: jest.fn() }));
jest.mock("../services/WhatsAppOficial/SendWhatsAppOficialMessage", () => ({ __esModule: true, default: jest.fn() }));
jest.mock("../services/WhatsAppOficial/getMetaWhatsAppSessionInfo", () => ({ getMetaWhatsAppSessionInfo: jest.fn() }));
jest.mock("../helpers/SendMail", () => ({ SendMail: jest.fn().mockResolvedValue(undefined) }));

import { enrollLeadInCadence, stopCadencesOnContactReply } from "../services/CrmProServices/CadenceAndRecoveryService";
import { createProposalDocument, signPublicDocumentByToken } from "../services/CrmProServices/DocumentProposalService";
import { computeLeadWinProbability, previewBaseCleanup, executeBaseCleanup } from "../services/CrmProServices/ReportsForecastAndCleanupService";
import { checkCrmProPermission } from "../services/CrmProServices/CrmProPermissionsService";

describe("Fase 3 - CRM Pro Services", () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  test("enrolls lead in follow-up cadence and stops active cadence on contact reply", async () => {
    mockCadenceFindOne.mockResolvedValue({
      id: 4,
      companyId: 1,
      active: true,
      triggerNoReplyHours: 12,
      stopOnReply: true,
      steps: [{ order: 0, delayHours: 6, channel: "whatsapp", content: "Olá!" }]
    });
    mockEnrollmentFindOne.mockResolvedValue(null);
    mockEnrollmentCreate.mockImplementation(async (data: any) => ({ id: 99, ...data }));

    const enrolled = await enrollLeadInCadence({
      companyId: 1,
      cadenceId: 4,
      leadSaleId: 50,
      contactId: 80
    });
    expect(enrolled.status).toBe("active");
    expect(mockEnrollmentCreate).toHaveBeenCalledTimes(1);

    const updateEnr = jest.fn().mockResolvedValue(undefined);
    mockEnrollmentFindAll.mockResolvedValue([
      { id: 99, cadence: { stopOnReply: true }, update: updateEnr }
    ]);

    await stopCadencesOnContactReply(80, 1);
    expect(updateEnr).toHaveBeenCalledWith(
      expect.objectContaining({ status: "stopped_replied", stopReason: "contact_replied" })
    );
  });

  test("generates proposal document with linked products total and completes e-signature", async () => {
    const updateLead = jest.fn().mockResolvedValue(undefined);
    mockLeadFindOne.mockResolvedValue({
      id: 12,
      companyId: 1,
      name: "Contrato Enterprise",
      value: 0,
      contact: { id: 5, name: "Carlos", email: "carlos@acme.com", number: "5511999999999" },
      responsible: { id: 2, name: "Lorrana" },
      update: updateLead
    });
    mockDocCreate.mockImplementation(async (payload: any) => ({ id: 300, ...payload }));

    const doc = await createProposalDocument({
      companyId: 1,
      leadSaleId: 12,
      items: [
        { name: "Setup CRM", quantity: 1, unitPrice: 1500 },
        { name: "Mensalidade Pro", quantity: 2, unitPrice: 500 }
      ]
    });

    expect(Number(doc.totalValue)).toBe(2500);
    expect(doc.renderedHtml).toContain("Carlos");
    expect(doc.renderedHtml).toContain("Setup CRM");
    expect(doc.status).toBe("draft");

    const updateDoc = jest.fn().mockResolvedValue(undefined);
    mockDocFindOne.mockResolvedValue({ id: 300, status: "sent", update: updateDoc });

    await signPublicDocumentByToken({
      token: doc.signToken,
      signerName: "Carlos Silva",
      signerDocument: "123.456.789-00",
      signatureDataUrl: "data:image/png;base64,abc"
    });
    expect(updateDoc).toHaveBeenCalledWith(
      expect.objectContaining({ status: "signed", signerName: "Carlos Silva" })
    );
  });

  test("computes forecast probability, previews base cleanup and archives selected contacts", async () => {
    expect(computeLeadWinProbability({ status: "proposta" }, [{ key: "proposta", probability: 60 }])).toBe(60);
    expect(computeLeadWinProbability({ status: "ganho" }, [])).toBe(100);
    expect(computeLeadWinProbability({ status: "perdido" }, [])).toBe(0);

    const oldDate = new Date(Date.now() - 90 * 24 * 3600000);
    mockContactFindAll.mockResolvedValue([
      { id: 1, name: "João", number: "5511999887766", email: "j@a.com", updatedAt: oldDate },
      { id: 2, name: "João Duplicado", number: "11999887766", email: "", updatedAt: oldDate },
      { id: 3, name: "Grupo", number: "120363022222222222", email: "", isGroup: true, updatedAt: oldDate }
    ]);
    mockTicketFindAll.mockResolvedValue([]);

    const preview = await previewBaseCleanup(1, 60);
    expect(preview.duplicatesCount).toBe(1);
    expect(preview.invalidCount).toBe(1);
    expect(preview.inactiveCount).toBe(3);

    mockContactUpdate.mockResolvedValue([2]);
    const res = await executeBaseCleanup({ companyId: 1, contactIds: [2, 3], mode: "archive" });
    expect(res.affected).toBe(2);
    expect(res.mode).toBe("archive");
  });

  test("enforces CRM Pro role permissions", async () => {
    mockSettingFindOne.mockResolvedValue({
      value: JSON.stringify({
        user: { view: true, manageDocuments: true, manageBaseCleanup: false },
        supervisor: { view: true, manageCadences: true, manageBaseCleanup: false }
      })
    });

    expect(await checkCrmProPermission({ companyId: 1, profile: "user" }, "manageDocuments")).toBe(true);
    expect(await checkCrmProPermission({ companyId: 1, profile: "user" }, "manageBaseCleanup")).toBe(false);
    expect(await checkCrmProPermission({ companyId: 1, profile: "admin" }, "manageBaseCleanup")).toBe(true);
  });
});
