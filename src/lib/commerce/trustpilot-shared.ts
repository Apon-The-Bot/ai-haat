export type TrustpilotDisplayMode = "BADGE" | "TRUSTBOX";

export interface TrustpilotSettings {
  enabled: boolean;
  mode: TrustpilotDisplayMode;
  domain: string;
  profileUrl: string;
  evaluateUrl: string;
  ctaLabelEn: string;
  ctaLabelBn: string;
  ratingText: string;
  ratingLabel: string;
  reviewCount: number;
  businessUnitId: string;
  templateId: string;
}

export const TRUSTPILOT_SETTING_KEY = "trustpilot_settings";
export const DEFAULT_TRUSTBOX_TEMPLATE_ID = "56278e9abfbbba0bdcd568bc";

export const DEFAULT_TRUSTPILOT_SETTINGS: TrustpilotSettings = {
  enabled: true,
  mode: "BADGE",
  domain: "aihaat.shop",
  profileUrl: "https://www.trustpilot.com/review/aihaat.shop",
  evaluateUrl: "https://www.trustpilot.com/evaluate/aihaat.shop",
  ctaLabelEn: "Review us on Trustpilot",
  ctaLabelBn: "Trustpilot-এ আমাদের রিভিউ দিন",
  ratingText: "",
  ratingLabel: "Verified Trustpilot Profile",
  reviewCount: 0,
  businessUnitId: "",
  templateId: DEFAULT_TRUSTBOX_TEMPLATE_ID,
};

export function sanitizeTrustpilotDomain(raw?: string | null): string {
  const cleaned = String(raw || "")
    .trim()
    .toLowerCase()
    .replace(/^https?:\/\//, "")
    .replace(/^www\./, "")
    .split("/")[0]
    .replace(/[^a-z0-9.-]/g, "");
  return cleaned || DEFAULT_TRUSTPILOT_SETTINGS.domain;
}

export function sanitizeTrustpilotHttpsUrl(raw: string | undefined | null, fallbackUrl: string): string {
  const trimmed = String(raw || "").trim();
  if (!trimmed) return fallbackUrl;
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol !== "https:") throw new Error("Only https:// URLs are allowed for Trustpilot links.");
    if (!parsed.hostname.endsWith("trustpilot.com")) {
      throw new Error("Trustpilot URL must point to trustpilot.com.");
    }
    return parsed.toString();
  } catch (err) {
    if (err instanceof Error && err.message.includes("Trustpilot")) throw err;
    throw new Error("Invalid Trustpilot URL format.");
  }
}

export function normalizeTrustpilotSettings(input?: Partial<TrustpilotSettings> | null): TrustpilotSettings {
  const domain = sanitizeTrustpilotDomain(input?.domain);
  const defaultProfile = `https://www.trustpilot.com/review/${domain}`;
  const defaultEvaluate = `https://www.trustpilot.com/evaluate/${domain}`;

  const profileUrl = sanitizeTrustpilotHttpsUrl(input?.profileUrl, defaultProfile);
  const evaluateUrl = sanitizeTrustpilotHttpsUrl(input?.evaluateUrl, defaultEvaluate);

  const rawCount = Number(input?.reviewCount ?? 0);
  const reviewCount = Number.isFinite(rawCount) && rawCount > 0 ? Math.min(1_000_000, Math.floor(rawCount)) : 0;
  const businessUnitId = String(input?.businessUnitId || "").trim().replace(/[^a-zA-Z0-9_-]/g, "").slice(0, 64);
  const templateId = String(input?.templateId || "").trim().replace(/[^a-zA-Z0-9_-]/g, "").slice(0, 64) || DEFAULT_TRUSTBOX_TEMPLATE_ID;
  const mode: TrustpilotDisplayMode = input?.mode === "TRUSTBOX" ? "TRUSTBOX" : "BADGE";

  return {
    enabled: input?.enabled !== undefined ? Boolean(input.enabled) : true,
    mode,
    domain,
    profileUrl,
    evaluateUrl,
    ctaLabelEn: String(input?.ctaLabelEn || DEFAULT_TRUSTPILOT_SETTINGS.ctaLabelEn).trim().slice(0, 80) || DEFAULT_TRUSTPILOT_SETTINGS.ctaLabelEn,
    ctaLabelBn: String(input?.ctaLabelBn || DEFAULT_TRUSTPILOT_SETTINGS.ctaLabelBn).trim().slice(0, 80) || DEFAULT_TRUSTPILOT_SETTINGS.ctaLabelBn,
    ratingText: String(input?.ratingText || "").trim().slice(0, 12),
    ratingLabel: String(input?.ratingLabel || DEFAULT_TRUSTPILOT_SETTINGS.ratingLabel).trim().slice(0, 60) || DEFAULT_TRUSTPILOT_SETTINGS.ratingLabel,
    reviewCount,
    businessUnitId,
    templateId,
  };
}
