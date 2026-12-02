// Pure view helpers for attribution badges and the Traffic Attribution card.

export function attributionLabel(source: string | null | undefined, campaign: string | null | undefined): string {
  const s = source?.trim();
  if (!s) return "direct";
  const c = campaign?.trim();
  return c ? `${s} / ${c}` : s;
}

export interface TouchView {
  utmSource?: string;
  utmMedium?: string;
  utmCampaign?: string;
  landingPage?: string;
  referrer?: string;
  fbclid?: string;
  gclid?: string;
  timestamp?: number;
}

/** Reads the stored {firstTouch,lastTouch} JSON without trusting its shape. */
export function readTouches(raw: unknown): { firstTouch: TouchView | null; lastTouch: TouchView | null } {
  if (!raw || typeof raw !== "object") return { firstTouch: null, lastTouch: null };
  const r = raw as Record<string, unknown>;
  const clean = (t: unknown): TouchView | null => (t && typeof t === "object" ? (t as TouchView) : null);
  return { firstTouch: clean(r.firstTouch), lastTouch: clean(r.lastTouch) };
}

/** GA4 server purchase status line for the attribution card. */
export function ga4PurchaseStatus(sentAt: string | Date | null | undefined): { sent: boolean; label: string } {
  if (!sentAt) return { sent: false, label: "Not sent" };
  const d = new Date(sentAt);
  if (Number.isNaN(d.getTime())) return { sent: false, label: "Not sent" };
  return {
    sent: true,
    label: `Sent ${d.toLocaleString("en-GB", { timeZone: "Asia/Dhaka", day: "2-digit", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit" })} (Asia/Dhaka)`,
  };
}
