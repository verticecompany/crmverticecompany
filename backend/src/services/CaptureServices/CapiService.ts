import axios from "axios";
import crypto from "crypto";
import CapiEventLog from "../../models/CapiEventLog";
import MetaPageConnection from "../../models/MetaPageConnection";
import logger from "../../utils/logger";

export type CapiEventName = "Lead" | "QualifiedLead" | "Schedule" | "Purchase" | string;

export interface SendCapiEventParams {
  companyId: number;
  pixelId?: string | null;
  accessToken?: string | null;
  eventName: CapiEventName;
  eventId?: string;
  sourceType: "form" | "lead_ads" | "utm" | "manual" | "test" | string;
  sourceId?: number | null;
  contactId?: number | null;
  leadSaleId?: number | null;
  userData?: {
    email?: string | null;
    phone?: string | null;
    name?: string | null;
    clientIpAddress?: string | null;
    clientUserAgent?: string | null;
    fbc?: string | null;
    fbp?: string | null;
  };
  customData?: Record<string, any> | null;
  eventSourceUrl?: string | null;
  isTest?: boolean;
  testEventCode?: string | null;
}

export function sha256Hash(value: string): string {
  return crypto.createHash("sha256").update(value).digest("hex");
}

export function normalizeAndHashUserData(userData?: SendCapiEventParams["userData"]) {
  const hashed: Record<string, any> = {};
  if (!userData) return hashed;

  const email = String(userData.email || "").trim().toLowerCase();
  if (email && email.includes("@")) {
    hashed.em = [sha256Hash(email)];
  }

  let digits = String(userData.phone || "").replace(/\D/g, "");
  if (digits.length === 10 || digits.length === 11) {
    digits = `55${digits}`;
  }
  if (digits.length >= 10) {
    hashed.ph = [sha256Hash(digits)];
  }

  const fullName = String(userData.name || "").trim().toLowerCase();
  if (fullName) {
    const parts = fullName.split(/\s+/).filter(Boolean);
    if (parts[0]) hashed.fn = [sha256Hash(parts[0])];
    if (parts.length > 1) hashed.ln = [sha256Hash(parts[parts.length - 1])];
  }

  if (userData.clientIpAddress) {
    hashed.client_ip_address = String(userData.clientIpAddress).trim();
  }
  if (userData.clientUserAgent) {
    hashed.client_user_agent = String(userData.clientUserAgent).trim();
  }
  if (userData.fbc) hashed.fbc = String(userData.fbc).trim();
  if (userData.fbp) hashed.fbp = String(userData.fbp).trim();

  return hashed;
}

export async function resolveTenantCapiConfig(
  companyId: number,
  preferredPixelId?: string | null
): Promise<{ pixelId: string | null; accessToken: string | null }> {
  const rows = await MetaPageConnection.findAll({
    where: { companyId },
    order: [["updatedAt", "DESC"]]
  });

  if (preferredPixelId) {
    const exact = rows.find((r) => String(r.pixelId || "").trim() === String(preferredPixelId).trim());
    if (exact && (exact.capiAccessToken || exact.accessToken)) {
      return {
        pixelId: exact.pixelId,
        accessToken: exact.capiAccessToken || exact.accessToken
      };
    }
  }

  const withPixel = rows.find((r) => Boolean(String(r.pixelId || "").trim()));
  if (withPixel) {
    return {
      pixelId: withPixel.pixelId,
      accessToken: withPixel.capiAccessToken || withPixel.accessToken || null
    };
  }

  return { pixelId: preferredPixelId || null, accessToken: null };
}

export async function sendCapiEvent(params: SendCapiEventParams): Promise<CapiEventLog> {
  const eventId =
    params.eventId ||
    `vc_${params.companyId}_${params.eventName}_${Date.now()}_${crypto.randomBytes(4).toString("hex")}`;

  if (!params.isTest) {
    const existing = await CapiEventLog.findOne({
      where: {
        companyId: params.companyId,
        eventId,
        status: "sent"
      }
    });
    if (existing) {
      return existing;
    }
  }

  const resolved = await resolveTenantCapiConfig(params.companyId, params.pixelId);
  const pixelId = String(params.pixelId || resolved.pixelId || "").trim() || null;
  const accessToken = String(params.accessToken || resolved.accessToken || "").trim() || null;
  const hashedUserData = normalizeAndHashUserData(params.userData);

  if (!pixelId || !accessToken) {
    return CapiEventLog.create({
      companyId: params.companyId,
      pixelId,
      eventName: params.eventName,
      eventId,
      sourceType: params.sourceType,
      sourceId: params.sourceId ?? null,
      contactId: params.contactId ?? null,
      leadSaleId: params.leadSaleId ?? null,
      hashedUserData,
      customData: params.customData || null,
      status: "skipped",
      httpStatus: null,
      responsePayload: null,
      errorMessage: "Pixel ID ou Access Token CAPI não configurado para esta empresa.",
      isTest: Boolean(params.isTest),
      testEventCode: params.testEventCode || null
    } as any);
  }

  const body: Record<string, any> = {
    data: [
      {
        event_name: params.eventName,
        event_time: Math.floor(Date.now() / 1000),
        event_id: eventId,
        action_source: params.sourceType === "lead_ads" ? "system_generated" : "website",
        ...(params.eventSourceUrl ? { event_source_url: params.eventSourceUrl } : {}),
        user_data: hashedUserData,
        ...(params.customData ? { custom_data: params.customData } : {})
      }
    ],
    ...(params.testEventCode ? { test_event_code: params.testEventCode } : {})
  };

  try {
    const resp = await axios.post(
      `https://graph.facebook.com/v21.0/${encodeURIComponent(pixelId)}/events`,
      body,
      {
        params: { access_token: accessToken },
        timeout: 12000
      }
    );

    return CapiEventLog.create({
      companyId: params.companyId,
      pixelId,
      eventName: params.eventName,
      eventId,
      sourceType: params.sourceType,
      sourceId: params.sourceId ?? null,
      contactId: params.contactId ?? null,
      leadSaleId: params.leadSaleId ?? null,
      hashedUserData,
      customData: params.customData || null,
      status: "sent",
      httpStatus: resp.status,
      responsePayload: resp.data || null,
      errorMessage: null,
      isTest: Boolean(params.isTest),
      testEventCode: params.testEventCode || null
    } as any);
  } catch (err: any) {
    const httpStatus = err?.response?.status ?? null;
    const responsePayload = err?.response?.data ?? null;
    const errorMessage =
      responsePayload?.error?.message ||
      err?.message ||
      "Falha ao enviar evento para Meta Conversions API.";

    logger.warn("[CAPI] Falha ao enviar evento", {
      companyId: params.companyId,
      pixelId,
      eventName: params.eventName,
      httpStatus,
      errorMessage
    });

    return CapiEventLog.create({
      companyId: params.companyId,
      pixelId,
      eventName: params.eventName,
      eventId,
      sourceType: params.sourceType,
      sourceId: params.sourceId ?? null,
      contactId: params.contactId ?? null,
      leadSaleId: params.leadSaleId ?? null,
      hashedUserData,
      customData: params.customData || null,
      status: "error",
      httpStatus,
      responsePayload,
      errorMessage,
      isTest: Boolean(params.isTest),
      testEventCode: params.testEventCode || null
    } as any);
  }
}
