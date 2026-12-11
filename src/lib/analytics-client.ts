"use client";

export const CONSENT_COOKIE = "fx_consent";

export function hasAnalyticsConsent(): boolean {
  if (typeof document === "undefined") return false;
  return document.cookie.split("; ").some((c) => c === `${CONSENT_COOKIE}=analytics`);
}

/** Records a first-party analytics event ONLY when the visitor has consented. */
export function track(type: string, data: Record<string, string | number> = {}) {
  if (!hasAnalyticsConsent()) return;
  const body = JSON.stringify({ type, path: location.pathname, data });
  if (navigator.sendBeacon) {
    navigator.sendBeacon("/api/analytics", new Blob([body], { type: "application/json" }));
  } else {
    fetch("/api/analytics", { method: "POST", body, headers: { "Content-Type": "application/json" }, keepalive: true }).catch(() => undefined);
  }
}
