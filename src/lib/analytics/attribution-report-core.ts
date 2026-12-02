// Pure aggregation for the attribution report. Input rows come from prisma.order.groupBy.

export const ATTRIBUTION_PERIODS = ["today", "7d", "30d", "all"] as const;
export type AttributionPeriod = (typeof ATTRIBUTION_PERIODS)[number];

const DAY_MS = 24 * 60 * 60 * 1000;
const DHAKA_OFFSET_MS = 6 * 60 * 60 * 1000;

/** Start of the period. Null means no lower bound. "today" starts at local midnight in Asia/Dhaka. */
export function periodStart(period: AttributionPeriod, now: Date = new Date()): Date | null {
  if (period === "all") return null;
  if (period === "today") {
    const dhakaMidnightUtc = Math.floor((now.getTime() + DHAKA_OFFSET_MS) / DAY_MS) * DAY_MS - DHAKA_OFFSET_MS;
    return new Date(dhakaMidnightUtc);
  }
  return new Date(now.getTime() - (period === "7d" ? 7 : 30) * DAY_MS);
}

export interface GroupRow {
  utmSource: string | null;
  utmCampaign: string | null;
  paymentStatus: string;
  count: number;
  revenue: number;
}

export interface AttributionLine {
  source: string;
  campaign: string;
  totalOrders: number;
  paidOrders: number;
  paidRevenueBdt: number;
  avgOrderValueBdt: number;
}

const round2 = (n: number) => Math.round(n * 100) / 100;

/**
 * Aggregates per (source, campaign). Only VERIFIED orders count as paid. Revenue and AOV use
 * paid orders only, so refunds and pending orders never inflate the report.
 */
export function aggregateAttribution(rows: GroupRow[]): { lines: AttributionLine[]; totals: Omit<AttributionLine, "source" | "campaign"> } {
  const map = new Map<string, { source: string; campaign: string; totalOrders: number; paidOrders: number; paidRevenue: number }>();
  for (const r of rows) {
    const source = r.utmSource?.trim() || "direct";
    const campaign = r.utmCampaign?.trim() || "—";
    const key = `${source}\u0000${campaign}`;
    const cur = map.get(key) ?? { source, campaign, totalOrders: 0, paidOrders: 0, paidRevenue: 0 };
    cur.totalOrders += r.count;
    if (r.paymentStatus === "VERIFIED") {
      cur.paidOrders += r.count;
      cur.paidRevenue += r.revenue;
    }
    map.set(key, cur);
  }
  const lines: AttributionLine[] = Array.from(map.values())
    .map((g) => ({
      source: g.source,
      campaign: g.campaign,
      totalOrders: g.totalOrders,
      paidOrders: g.paidOrders,
      paidRevenueBdt: round2(g.paidRevenue),
      avgOrderValueBdt: g.paidOrders > 0 ? round2(g.paidRevenue / g.paidOrders) : 0,
    }))
    .sort((a, b) => b.paidRevenueBdt - a.paidRevenueBdt || b.totalOrders - a.totalOrders);

  const totalOrders = lines.reduce((s, l) => s + l.totalOrders, 0);
  const paidOrders = lines.reduce((s, l) => s + l.paidOrders, 0);
  const paidRevenueBdt = round2(lines.reduce((s, l) => s + l.paidRevenueBdt, 0));
  return {
    lines,
    totals: {
      totalOrders,
      paidOrders,
      paidRevenueBdt,
      avgOrderValueBdt: paidOrders > 0 ? round2(paidRevenueBdt / paidOrders) : 0,
    },
  };
}

export function parsePeriod(raw: string | null): AttributionPeriod {
  return (ATTRIBUTION_PERIODS as readonly string[]).includes(raw ?? "") ? (raw as AttributionPeriod) : "30d";
}
