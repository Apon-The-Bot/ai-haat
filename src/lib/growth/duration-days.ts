// Pure validation for subscription duration (days). null means one-time / non-expiring.

export const DURATION_PRESETS = [
  { label: "None", value: null },
  { label: "7d", value: 7 },
  { label: "30d", value: 30 },
  { label: "90d", value: 90 },
  { label: "180d", value: 180 },
  { label: "365d", value: 365 },
] as const;

/** Accepts null, "", or an integer 1..3650. Anything else is treated as "no duration". */
export function parseDurationDays(raw: unknown): number | null {
  if (raw === null || raw === undefined || raw === "") return null;
  const n = typeof raw === "string" ? Number(raw.trim()) : raw;
  if (typeof n !== "number" || !Number.isInteger(n)) return null;
  return n >= 1 && n <= 3650 ? n : null;
}
