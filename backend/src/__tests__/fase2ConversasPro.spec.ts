const mockUserFindOne = jest.fn();
const mockPresenceLogFindOne = jest.fn();
const mockPresenceLogCreate = jest.fn();
const mockSettingFindOne = jest.fn();
const mockSettingCreate = jest.fn();
const mockSurveyResponseFindOne = jest.fn();
const mockUserRatingCreate = jest.fn();
const mockSocketEmit = jest.fn();

jest.mock("../database", () => ({}));
jest.mock("../libs/socket", () => ({
  getIO: () => ({
    of: () => ({ emit: (...args: any[]) => mockSocketEmit(...args) }),
    to: () => ({ emit: (...args: any[]) => mockSocketEmit(...args) })
  })
}));
jest.mock("../utils/logger", () => ({
  info: jest.fn(),
  warn: jest.fn(),
  error: jest.fn()
}));

jest.mock("../models/User", () => ({
  __esModule: true,
  default: { findOne: (...args: any[]) => mockUserFindOne(...args) }
}));
jest.mock("../models/AgentPresenceLog", () => ({
  __esModule: true,
  default: {
    findOne: (...args: any[]) => mockPresenceLogFindOne(...args),
    create: (...args: any[]) => mockPresenceLogCreate(...args)
  }
}));
jest.mock("../models/Ticket", () => ({ __esModule: true, default: { findOne: jest.fn(), findAll: jest.fn(), count: jest.fn() } }));
jest.mock("../models/TicketTraking", () => ({ __esModule: true, default: {} }));
jest.mock("../models/Message", () => ({ __esModule: true, default: {} }));
jest.mock("../models/Contact", () => ({ __esModule: true, default: {} }));
jest.mock("../models/SlaPolicy", () => ({ __esModule: true, default: {} }));
jest.mock("../models/Queue", () => ({ __esModule: true, default: {} }));
jest.mock("../models/SatisfactionSurvey", () => ({ __esModule: true, default: {} }));
jest.mock("../models/SatisfactionResponse", () => ({
  __esModule: true,
  default: {
    findOne: (...args: any[]) => mockSurveyResponseFindOne(...args),
    create: jest.fn()
  }
}));
jest.mock("../models/UserRating", () => ({
  __esModule: true,
  default: { create: (...args: any[]) => mockUserRatingCreate(...args) }
}));
jest.mock("../models/Setting", () => ({
  __esModule: true,
  default: {
    findOne: (...args: any[]) => mockSettingFindOne(...args),
    create: (...args: any[]) => mockSettingCreate(...args)
  }
}));
jest.mock("../services/WbotServices/SendWhatsAppMessage", () => ({ __esModule: true, default: jest.fn() }));
jest.mock("../services/WhatsAppOficial/SendWhatsAppOficialMessage", () => ({ __esModule: true, default: jest.fn() }));

import {
  computeBusinessMinutesBetween,
  analyzeTextSentimentHeuristic
} from "../services/ConversasProServices/SlaAndMetricsService";
import { setAgentPresence } from "../services/ConversasProServices/PresenceService";
import { checkConversasProPermission } from "../services/ConversasProServices/ConversasProPermissionsService";
import { submitPublicSurveyByToken } from "../services/ConversasProServices/SatisfactionSurveyService";

describe("Fase 2 - Conversas Pro Services", () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  test("computes business minutes respecting weekdays and schedule window", () => {
    // Monday 2026-12-21 17:30 -> Tuesday 2026-12-22 09:00 with 08:00-18:00 Mon-Fri = 30m + 60m = 90m
    const start = new Date(2026, 11, 21, 17, 30, 0);
    const end = new Date(2026, 11, 22, 9, 0, 0);
    const mins = computeBusinessMinutesBetween(start, end, {
      start: "08:00",
      end: "18:00",
      days: [1, 2, 3, 4, 5]
    });
    expect(mins).toBe(90);

    // Saturday -> Sunday completely outside Mon-Fri business hours = 0m
    const satStart = new Date(2026, 11, 19, 10, 0, 0);
    const sunEnd = new Date(2026, 11, 20, 15, 0, 0);
    expect(
      computeBusinessMinutesBetween(satStart, sunEnd, {
        start: "08:00",
        end: "18:00",
        days: [1, 2, 3, 4, 5]
      })
    ).toBe(0);
  });

  test("classifies PT-BR customer sentiment accurately", () => {
    expect(analyzeTextSentimentHeuristic("Muito obrigado, atendimento perfeito e rápido!").sentiment).toBe("positive");
    expect(analyzeTextSentimentHeuristic("Absurdo essa demora péssima, quero cancelar no procon!").sentiment).toBe("negative");
    expect(analyzeTextSentimentHeuristic("Qual o horário de atendimento amanhã?").sentiment).toBe("neutral");
  });

  test("updates agent presence, closes prior log and emits socket update", async () => {
    const updateUser = jest.fn().mockResolvedValue(undefined);
    const updatePrevLog = jest.fn().mockResolvedValue(undefined);

    mockUserFindOne.mockResolvedValue({
      id: 7,
      companyId: 2,
      presenceStatus: "available",
      online: true,
      maxConcurrentTickets: 3,
      update: updateUser
    });
    mockPresenceLogFindOne.mockResolvedValue({
      id: 55,
      status: "available",
      startedAt: new Date(Date.now() - 120000),
      update: updatePrevLog
    });
    mockPresenceLogCreate.mockResolvedValue({ id: 56, status: "paused" });

    const res = await setAgentPresence({
      companyId: 2,
      userId: 7,
      status: "paused",
      maxConcurrentTickets: 5,
      note: "Almoço"
    });

    expect(res.status).toBe("paused");
    expect(updatePrevLog).toHaveBeenCalledWith(
      expect.objectContaining({ endedAt: expect.any(Date), durationSeconds: expect.any(Number) })
    );
    expect(mockPresenceLogCreate).toHaveBeenCalledWith(
      expect.objectContaining({ companyId: 2, userId: 7, status: "paused", previousStatus: "available" })
    );
    expect(updateUser).toHaveBeenCalledWith(
      expect.objectContaining({ presenceStatus: "paused", maxConcurrentTickets: 5, online: true })
    );
    expect(mockSocketEmit).toHaveBeenCalled();
  });

  test("enforces Conversas Pro role permissions", async () => {
    mockSettingFindOne.mockResolvedValue({
      value: JSON.stringify({
        user: { view: true, supervise: false, exportHistory: false, managePresence: true },
        supervisor: { view: true, supervise: true, exportHistory: true, manageSla: true }
      })
    });

    expect(await checkConversasProPermission({ companyId: 1, profile: "user" }, "supervise")).toBe(false);
    expect(await checkConversasProPermission({ companyId: 1, profile: "user" }, "managePresence")).toBe(true);
    expect(await checkConversasProPermission({ companyId: 1, profile: "supervisor" }, "supervise")).toBe(true);
    expect(await checkConversasProPermission({ companyId: 1, profile: "admin" }, "manageSla")).toBe(true);
  });

  test("calculates satisfaction survey average score and records UserRating", async () => {
    const updateRow = jest.fn().mockResolvedValue(undefined);
    mockUserRatingCreate.mockResolvedValue({ id: 1 });
    mockSurveyResponseFindOne.mockResolvedValue({
      id: 90,
      companyId: 3,
      ticketId: 400,
      userId: 9,
      status: "pending",
      survey: {
        questions: [
          { id: "q1", label: "Nota geral", type: "rating", required: true },
          { id: "q2", label: "NPS", type: "scale", required: true },
          { id: "q3", label: "Comentário", type: "text", required: false }
        ]
      },
      update: updateRow
    });

    await submitPublicSurveyByToken("tok123", [
      { questionId: "q1", value: 5 },
      { questionId: "q2", value: 9 },
      { questionId: "q3", value: "Excelente" }
    ]);

    expect(updateRow).toHaveBeenCalledWith(
      expect.objectContaining({
        status: "completed",
        overallScore: 7
      })
    );
    expect(mockUserRatingCreate).toHaveBeenCalledWith(
      expect.objectContaining({ ticketId: 400, userId: 9, rate: 7 })
    );
  });
});
