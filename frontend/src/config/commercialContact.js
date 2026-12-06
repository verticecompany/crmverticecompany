/**
 * Contato comercial e link de cadastro Trial (SaaS).
 * Configure REACT_APP_COMMERCIAL_WHATSAPP (só dígitos, com DDI. Ex.: 5511999999999)
 * e opcionalmente REACT_APP_COMMERCIAL_EMAIL / REACT_APP_PUBLIC_APP_URL.
 */
export const TRIAL_DAYS = 7;
export const TRIAL_SIGNUP_PATH = "/teste-gratis";

export const COMMERCIAL_WHATSAPP = String(
  process.env.REACT_APP_COMMERCIAL_WHATSAPP || ""
).replace(/\D/g, "");

export const COMMERCIAL_EMAIL =
  process.env.REACT_APP_COMMERCIAL_EMAIL || "comercialverticecompany@gmail.com";

export function getPublicAppUrl() {
  const fromEnv = String(process.env.REACT_APP_PUBLIC_APP_URL || "").trim();
  if (fromEnv) return fromEnv.replace(/\/+$/, "");
  if (typeof window !== "undefined" && window.location?.origin) {
    return window.location.origin;
  }
  return "";
}

export function getTrialSignupUrl() {
  return `${getPublicAppUrl()}${TRIAL_SIGNUP_PATH}`;
}

export function buildCommercialContactUrl(
  message = "Olá! Quero falar com um executivo comercial sobre os planos do CRM."
) {
  if (COMMERCIAL_WHATSAPP) {
    return `https://wa.me/${COMMERCIAL_WHATSAPP}?text=${encodeURIComponent(message)}`;
  }
  return `mailto:${COMMERCIAL_EMAIL}?subject=${encodeURIComponent(
    "Falar com um Executivo Comercial"
  )}&body=${encodeURIComponent(message)}`;
}

export async function copyTrialSignupLink() {
  const url = getTrialSignupUrl();
  try {
    if (navigator?.clipboard?.writeText) {
      await navigator.clipboard.writeText(url);
      return url;
    }
  } catch {
    // fallback abaixo
  }
  const ta = document.createElement("textarea");
  ta.value = url;
  ta.setAttribute("readonly", "");
  ta.style.position = "absolute";
  ta.style.left = "-9999px";
  document.body.appendChild(ta);
  ta.select();
  document.execCommand("copy");
  document.body.removeChild(ta);
  return url;
}
