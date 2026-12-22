jest.mock("../database", () => ({ __esModule: true, default: {} }));
jest.mock("../models/Contact", () => ({ __esModule: true, default: {} }));
jest.mock("../models/ContactTag", () => ({ __esModule: true, default: {} }));
jest.mock("../models/ContactWallet", () => ({ __esModule: true, default: {} }));
jest.mock("../models/Ticket", () => ({ __esModule: true, default: {} }));
jest.mock("../models/Message", () => ({ __esModule: true, default: {} }));
jest.mock("../models/LeadSale", () => ({ __esModule: true, default: {} }));
jest.mock("../models/Activity", () => ({ __esModule: true, default: {} }));

import { isLikelyGroupOrInvalidContact } from "../services/ContactServices/ContactDeduplicationService";

describe("Fase 0 — ContactDeduplicationService & validation", () => {
  it("flags WhatsApp groups (@g.us), broadcasts, and long opaque numeric LIDs as invalid individual contacts", () => {
    expect(
      isLikelyGroupOrInvalidContact({
        number: "120363042512345@g.us",
        isGroup: false,
      })
    ).toBe(true);

    expect(
      isLikelyGroupOrInvalidContact({
        number: "551199999999@broadcast",
        isGroup: false,
      })
    ).toBe(true);

    expect(
      isLikelyGroupOrInvalidContact({
        number: "1234567890123456",
        isGroup: false,
      })
    ).toBe(true);

    expect(
      isLikelyGroupOrInvalidContact({
        number: "5511999998888",
        isGroup: false,
      })
    ).toBe(false);
  });
});
