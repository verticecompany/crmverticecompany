jest.mock("axios", () => ({
  __esModule: true,
  default: {
    get: jest.fn(async () => ({ data: {} })),
    post: jest.fn(async () => ({ data: {} }))
  }
}));

jest.mock("../libs/wbot", () => ({
  getWbot: jest.fn(async () => ({ sendMessage: jest.fn() })),
  dataMessages: {}
}));

jest.mock("../services/WhatsAppOficial/SendWhatsAppOficialMessage", () => ({
  __esModule: true,
  default: jest.fn(async () => ({}))
}));

jest.mock("../services/WhatsAppOficial/syncWhatsAppMetaPhoneProfile", () => ({
  syncWhatsAppMetaPhoneProfile: jest.fn(async () => ({}))
}));

jest.mock("../services/WhatsappService/ListWhatsAppGroupsService", () => ({
  __esModule: true,
  default: jest.fn(async () => [])
}));

jest.mock("../helpers/SendMail", () => ({
  SendMail: jest.fn(async () => ({}))
}));

jest.mock("../libs/socket", () => ({
  getIO: () => ({ of: () => ({ emit: jest.fn() }) })
}));

jest.mock("../services/GoogleWorkspaceServices/googleCalendarEventsService", () => ({
  resolveGoogleCalendarConnection: jest.fn(async () => null)
}));

jest.mock("../services/GoogleWorkspaceServices/googleOAuthService", () => ({
  getAuthorizedGoogleClient: jest.fn(async () => ({}))
}));

jest.mock("../models/SchedulingCalendar", () => ({
  __esModule: true,
  default: {
    findOne: jest.fn(),
    findByPk: jest.fn(),
    findAll: jest.fn(),
    create: jest.fn()
  }
}));

jest.mock("../models/SchedulingProfessional", () => ({
  __esModule: true,
  default: {
    findOne: jest.fn(),
    findByPk: jest.fn(),
    findAll: jest.fn(),
    count: jest.fn(async () => 2)
  }
}));

jest.mock("../models/SchedulingService", () => ({
  __esModule: true,
  default: {
    findOne: jest.fn(),
    findByPk: jest.fn(),
    findAll: jest.fn()
  }
}));

jest.mock("../models/SchedulingAppointment", () => ({
  __esModule: true,
  default: {
    findOne: jest.fn(),
    findAll: jest.fn(),
    create: jest.fn()
  }
}));

jest.mock("../models/Contact", () => ({
  __esModule: true,
  default: {
    findOne: jest.fn(async () => ({ id: 9, name: "Cliente Teste", number: "5511999999999" })),
    create: jest.fn(async (d: any) => ({ id: 10, ...d }))
  }
}));

jest.mock("../models/Setting", () => ({
  __esModule: true,
  default: {
    findOne: jest.fn(async () => null),
    create: jest.fn(async (d: any) => d)
  }
}));

import SchedulingCalendar from "../models/SchedulingCalendar";
import SchedulingService from "../models/SchedulingService";
import SchedulingAppointment from "../models/SchedulingAppointment";
import {
  createAppointment,
  getAvailableSlots,
  getSchedulingReports,
  updateAppointmentStatusOrReschedule
} from "../services/Phase4Services/SchedulingProService";
import {
  calculateMetaAndCoexEstimate,
  computeWarmupDailyTarget,
  evaluateInstanceRiskScore
} from "../services/Phase4Services/InstancesProService";
import { assertPhase4Permission } from "../services/Phase4Services/Phase4PermissionsAndAuditService";

describe("Fase 4 — Agendamentos Pro e Instâncias Pro", () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  it("calcula slots disponíveis descontando agendamentos e buffer pós-atendimento", async () => {
    (SchedulingCalendar.findOne as jest.Mock).mockResolvedValue({
      id: 1,
      companyId: 1,
      isActive: true,
      minNoticeMinutes: 0,
      workingHours: {
        mon: { enabled: true, start: "09:00", end: "11:00" }
      }
    });
    (SchedulingService.findOne as jest.Mock).mockResolvedValue({
      id: 2,
      durationMinutes: 50,
      bufferBeforeMinutes: 0,
      bufferAfterMinutes: 10
    });
    // Reserva das 09:00 às 09:50 (buffer até 10:00) em uma segunda-feira fixa
    (SchedulingAppointment.findAll as jest.Mock).mockResolvedValue([
      {
        id: 11,
        startAt: new Date("2027-01-04T09:00:00"),
        endAt: new Date("2027-01-04T09:50:00"),
        bufferEndAt: new Date("2027-01-04T10:00:00")
      }
    ]);

    const res = await getAvailableSlots({
      companyId: 1,
      calendarId: 1,
      date: "2027-01-04",
      serviceId: 2,
      ignoreMinNotice: true
    });

    expect(res.slots.map((s) => s.label)).toEqual(["10:00"]);
  });

  it("cria agendamento com recorrência, link público e permite confirmação/remarcação pelo cliente", async () => {
    (SchedulingCalendar.findOne as jest.Mock).mockResolvedValue({
      id: 1,
      companyId: 1,
      name: "Unidade Centro",
      slug: "unidade-centro",
      isActive: true,
      autoConfirm: false,
      allowReschedule: true
    });
    (SchedulingService.findOne as jest.Mock).mockResolvedValue({
      id: 5,
      durationMinutes: 30,
      bufferBeforeMinutes: 0,
      bufferAfterMinutes: 10,
      price: 150
    });
    (SchedulingAppointment.findOne as jest.Mock).mockResolvedValue(null);
    let seq = 100;
    (SchedulingAppointment.create as jest.Mock).mockImplementation(async (data: any) => ({
      id: ++seq,
      ...data,
      update: jest.fn(async function (this: any, patch: any) {
        Object.assign(this, patch);
        return this;
      })
    }));

    const booked = await createAppointment({
      companyId: 1,
      calendarId: 1,
      serviceId: 5,
      customerName: "Ana Paula",
      customerPhone: "11999998888",
      startAt: "2027-01-04T14:00:00",
      recurrenceRule: "weekly",
      recurrenceCount: 2
    });

    expect(booked.occurrences).toHaveLength(2);
    expect(booked.primary.recurrenceGroupId).toBeTruthy();
    expect(booked.publicManageUrl).toContain("/agendamento/");

    // Confirmação pública por token
    const storedAppt: any = {
      ...booked.primary,
      update: jest.fn(async function (this: any, patch: any) {
        Object.assign(this, patch);
        return this;
      })
    };
    (SchedulingAppointment.findOne as jest.Mock)
      .mockResolvedValueOnce(storedAppt) // token lookup confirm
      .mockResolvedValueOnce(storedAppt) // token lookup reschedule
      .mockResolvedValueOnce(null); // no conflict
    (SchedulingCalendar.findByPk as jest.Mock).mockResolvedValue({ allowReschedule: true });
    (SchedulingService.findByPk as jest.Mock).mockResolvedValue({ durationMinutes: 30, bufferAfterMinutes: 10 });

    const confirmed = await updateAppointmentStatusOrReschedule({
      publicToken: booked.primary.publicToken,
      status: "confirmed"
    });
    expect(confirmed.status).toBe("confirmed");

    const rescheduled = await updateAppointmentStatusOrReschedule({
      publicToken: booked.primary.publicToken,
      startAt: "2027-01-05T15:00:00"
    });
    expect(rescheduled.rescheduledCount).toBe(1);
  });

  it("calcula relatório de ocupação, no-show e receita", async () => {
    (SchedulingAppointment.findAll as jest.Mock).mockResolvedValue([
      {
        status: "completed",
        price: 200,
        startAt: new Date("2026-12-20T10:00:00Z"),
        endAt: new Date("2026-12-20T11:00:00Z"),
        professional: { name: "Dr. Carlos" },
        service: { name: "Consulta", price: 200 }
      },
      {
        status: "no_show",
        price: 200,
        startAt: new Date("2026-12-20T12:00:00Z"),
        endAt: new Date("2026-12-20T13:00:00Z"),
        professional: { name: "Dr. Carlos" },
        service: { name: "Consulta", price: 200 }
      }
    ]);

    const rep = await getSchedulingReports({
      companyId: 1,
      from: "2026-12-01",
      to: "2026-12-31"
    });

    expect(rep.summary.total).toBe(2);
    expect(rep.summary.realizedRevenue).toBe(200);
    expect(rep.summary.noShowRatePct).toBe(50);
  });

  it("avalia risco preventivo antes do bloqueio, aquecimento gradual e calculadora Meta/COEX+", async () => {
    const criticalHealth = evaluateInstanceRiskScore({
      status: "DISCONNECTED",
      qualityRating: "RED",
      retries: 4,
      failedCount24h: 20,
      totalOutbound24h: 100,
      channel: "whatsapp_oficial"
    });
    expect(criticalHealth.riskLevel).toBe("critical");
    expect(criticalHealth.riskScore).toBeGreaterThanOrEqual(60);
    expect(criticalHealth.recommendations.length).toBeGreaterThan(0);

    const healthyHealth = evaluateInstanceRiskScore({
      status: "CONNECTED",
      qualityRating: "GREEN",
      retries: 0,
      failedCount24h: 0,
      totalOutbound24h: 40,
      channel: "whatsapp_oficial"
    });
    expect(healthyHealth.riskLevel).toBe("healthy");

    expect(
      computeWarmupDailyTarget({
        currentDay: 5,
        startDailyTarget: 20,
        dailyIncrement: 10,
        maxDailyLimit: 200
      })
    ).toBe(60);

    const calc = calculateMetaAndCoexEstimate({
      marketingQty: 1000,
      utilityQty: 500,
      serviceQty: 2000,
      usdToBrl: 5.5,
      coexInboundPct: 40
    });
    expect(calc.totalBrl).toBeGreaterThan(0);
    expect(calc.coex.estimatedCoexSavingsBrl).toBeGreaterThan(0);
    expect(calc.capacity.recommendedTier).toBe("TIER_250");

    await expect(
      assertPhase4Permission(1, { id: 7, profile: "user" }, "manageImports")
    ).rejects.toMatchObject({ statusCode: 403 });
  });
});
