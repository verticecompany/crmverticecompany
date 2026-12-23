jest.mock("axios", () => ({
  __esModule: true,
  default: {
    post: jest.fn()
  }
}));

jest.mock("../models/PlatformWebhook", () => ({
  __esModule: true,
  default: { findAll: jest.fn(), findOne: jest.fn(), create: jest.fn() }
}));

jest.mock("../models/PlatformWebhookDelivery", () => ({
  __esModule: true,
  default: {
    create: jest.fn(async (d: any) => ({ id: 1, ...d })),
    findAll: jest.fn(async () => [])
  }
}));

jest.mock("../models/PlatformCustomField", () => ({
  __esModule: true,
  default: { findAll: jest.fn(), findOne: jest.fn(), create: jest.fn() }
}));

jest.mock("../models/PlatformCustomRole", () => ({
  __esModule: true,
  default: { findAll: jest.fn(), findOne: jest.fn(), create: jest.fn() }
}));

jest.mock("../models/Setting", () => ({
  __esModule: true,
  default: { findOne: jest.fn(async () => null), create: jest.fn(async (d: any) => d) }
}));

jest.mock("../models/Contact", () => ({
  __esModule: true,
  default: { findOne: jest.fn(), create: jest.fn() }
}));

jest.mock("../models/Ticket", () => ({
  __esModule: true,
  default: { findAll: jest.fn(async () => []) }
}));

jest.mock("../models/LeadSale", () => ({
  __esModule: true,
  default: { findAll: jest.fn(async () => []) }
}));

jest.mock("../models/SchedulingAppointment", () => ({
  __esModule: true,
  default: { findAll: jest.fn(async () => []) }
}));

jest.mock("../models/PlatformLgpdRecord", () => ({
  __esModule: true,
  default: {
    findOne: jest.fn(),
    findAll: jest.fn(async () => []),
    create: jest.fn(async (d: any) => ({ id: 10, ...d }))
  }
}));

jest.mock("../models/PlatformEmbedConfig", () => ({
  __esModule: true,
  default: { findOne: jest.fn(), findAll: jest.fn(async () => []), create: jest.fn() }
}));

jest.mock("../models/PlatformHelpTicket", () => ({
  __esModule: true,
  default: {
    create: jest.fn(async (d: any) => ({ id: 7, ...d }))
  }
}));

import axios from "axios";
import PlatformCustomField from "../models/PlatformCustomField";
import Contact from "../models/Contact";
import PlatformEmbedConfig from "../models/PlatformEmbedConfig";
import {
  deliverWebhookOnce,
  signWebhookPayload
} from "../services/Phase6Services/WebhookAndApiPlatformService";
import {
  saveCustomRoleWithConfirmation,
  validateAndSaveEntityCustomValues
} from "../services/Phase6Services/CustomFieldsRolesAndDeptsService";
import {
  anonymizeContactLgpd,
  exportContactLgpdDossier,
  verifyAndLogEmbedAccess
} from "../services/Phase6Services/LgpdAndEmbedService";
import { createHelpTicket } from "../services/Phase6Services/HelpCenterAndAssetsService";

describe("Fase 6 — Plataforma (Webhooks, Campos, Papéis, LGPD, Embed, Ajuda)", () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  it("assina webhook com HMAC-SHA256 e agenda retry automático em caso de falha HTTP", async () => {
    const sig = signWebhookPayload("secret_123", '{"a":1}');
    expect(sig).toHaveLength(64);

    (axios.post as jest.Mock).mockRejectedValueOnce(new Error("connect ECONNREFUSED"));
    const hook: any = {
      id: 5,
      companyId: 1,
      url: "https://example.com/hook",
      secret: "secret_123",
      maxRetries: 3,
      update: jest.fn()
    };

    const delivery = await deliverWebhookOnce(hook, "opportunity.won", { id: 99 }, 1);
    expect(delivery.status).toBe("retrying");
    expect(delivery.nextRetryAt).toBeTruthy();
  });

  it("exige campo obrigatório em 3 níveis e confirmação antes de salvar papel customizado", async () => {
    (PlatformCustomField.findAll as jest.Mock).mockResolvedValueOnce([
      { fieldKey: "cpf", label: "CPF", isRequired: true }
    ]);

    await expect(
      validateAndSaveEntityCustomValues({
        companyId: 1,
        entityType: "contact",
        entityId: 12,
        values: {}
      })
    ).rejects.toMatchObject({ statusCode: 400 });

    await expect(
      saveCustomRoleWithConfirmation({
        companyId: 1,
        changedByUserId: 1,
        name: "Auditor",
        matrix: { crm: { view: true } },
        confirmed: false
      })
    ).rejects.toMatchObject({ statusCode: 400 });
  });

  it("executa exportação e anonimização LGPD auditadas e valida domínio do Embed SDK", async () => {
    const fakeContact: any = {
      id: 33,
      companyId: 1,
      name: "João Silva",
      number: "5511988887777",
      email: "joao@teste.com",
      toJSON: () => ({ id: 33, name: "João Silva", number: "5511988887777" }),
      update: jest.fn(async function (this: any, patch: any) {
        Object.assign(this, patch);
        return this;
      })
    };

    (Contact.findOne as jest.Mock).mockResolvedValue(fakeContact);

    const dossier = await exportContactLgpdDossier({ companyId: 1, contactId: 33, userId: 1 });
    expect((dossier.contact as any).name).toBe("João Silva");

    const anon = await anonymizeContactLgpd({ companyId: 1, contactId: 33, userId: 1 });
    expect(anon.ok).toBe(true);
    expect(fakeContact.name).toContain("Titular Anonimizado");

    (PlatformEmbedConfig.findOne as jest.Mock).mockResolvedValue({
      id: 4,
      publicKey: "emb_123",
      allowedDomains: ["cliente.com.br"],
      accessCount: 0,
      isActive: true,
      update: jest.fn()
    });

    await expect(
      verifyAndLogEmbedAccess({ publicKey: "emb_123", origin: "https://invasor.xyz" })
    ).rejects.toMatchObject({ statusCode: 403 });

    const allowed = await verifyAndLogEmbedAccess({
      publicKey: "emb_123",
      origin: "https://app.cliente.com.br"
    });
    expect(allowed.id).toBe(4);
  });

  it("abre chamado na Central de Ajuda com cálculo automático de SLA", async () => {
    const t = await createHelpTicket({
      companyId: 1,
      userId: 1,
      data: { subject: "Dúvida Webhook", priority: "urgent" }
    });
    expect(t.status).toBe("open");
    expect(t.slaDueAt).toBeTruthy();
  });
});
