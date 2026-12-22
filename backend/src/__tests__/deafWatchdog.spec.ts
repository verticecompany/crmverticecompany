jest.mock("../models/Whatsapp", () => ({ findAll: jest.fn() }));
jest.mock("../libs/wbot", () => ({ refreshWbotSession: jest.fn(() => Promise.resolve()) }));
jest.mock("../services/WbotServices/notifyBaileysConnectionDown", () => ({
  notifyBaileysConnectionDown: jest.fn(() => Promise.resolve())
}));
jest.mock("../utils/logger", () => ({ warn: jest.fn(), error: jest.fn(), info: jest.fn() }));

import Whatsapp from "../models/Whatsapp";
import { refreshWbotSession } from "../libs/wbot";
import { noteBaileysInbound, noteOfficialInbound, phoneKey, DEAF_AFTER_MS } from "../services/WbotServices/deafWatchdog";

const official = (sender: string) =>
  noteOfficialInbound({ companyId: 3, businessNumber: "+55 44 99813-5390", senderNumber: sender, timestampMs: Date.now() });

describe("deafWatchdog", () => {
  beforeEach(() => {
    jest.useFakeTimers("modern");
    (refreshWbotSession as jest.Mock).mockClear();
    (Whatsapp.findAll as jest.Mock).mockResolvedValue([{ id: 11, number: "554498135390" }]);
  });
  afterEach(() => jest.useRealTimers());

  it("iguala número com e sem 55 e nono dígito", () => {
    expect(phoneKey("+55 44 99813-5390")).toBe(phoneKey("554498135390@s.whatsapp.net"));
  });

  it("não reconecta quando a QR também recebeu", async () => {
    await official("5544997041080");
    noteBaileysInbound(11, {
      key: { remoteJid: "1@lid", senderPn: "554497041080@s.whatsapp.net", fromMe: false },
      messageTimestamp: Math.floor(Date.now() / 1000)
    });
    jest.advanceTimersByTime(DEAF_AFTER_MS + 1000);
    expect(refreshWbotSession).not.toHaveBeenCalled();
  });

  it("reconecta uma vez quando só a oficial recebeu", async () => {
    jest.advanceTimersByTime(60 * 60 * 1000);
    await official("5544911112222");
    await official("5544933334444");
    jest.advanceTimersByTime(DEAF_AFTER_MS + 1000);
    expect(refreshWbotSession).toHaveBeenCalledTimes(1);
    expect(refreshWbotSession).toHaveBeenCalledWith(11);
  });
});
