import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireAdmin } from "@/lib/auth-guard";
import { SITE_URL } from "@/lib/seo";
import { cleanText, normalizeBdPhone, normalizeEmail } from "@/lib/growth/abandoned-checkout-core";
import {
  RENEWAL_TABS, buildRenewalFollowUpMessage, buildWhatsAppUrl, buildGmailComposeUrl,
  countdownLabel, renewalTabWhere, type RenewalTab,
} from "@/lib/growth/subscription-core";

export const dynamic = "force-dynamic";

const PAGE_MAX = 50;

function isTab(v: string | null): v is RenewalTab {
  return !!v && (RENEWAL_TABS as readonly string[]).includes(v);
}

export async function GET(req: NextRequest) {
  const auth = await requireAdmin();
  if (auth instanceof NextResponse) return auth;

  const sp = req.nextUrl.searchParams;
  const tab: RenewalTab = isTab(sp.get("tab")) ? (sp.get("tab") as RenewalTab) : "active";
  const search = cleanText(sp.get("search"), 80);
  const page = Math.max(1, Math.floor(Number(sp.get("page")) || 1));
  const pageSize = Math.min(PAGE_MAX, Math.max(5, Math.floor(Number(sp.get("pageSize")) || 20)));
  const now = new Date();

  const searchWhere = search
    ? {
        OR: [
          { customerName: { contains: search } },
          { customerEmail: { contains: search.toLowerCase() } },
          { customerPhone: { contains: search.replace(/[\s-]/g, "") } },
          { productTitle: { contains: search } },
        ],
      }
    : {};

  const where = { ...renewalTabWhere(tab, now), ...searchWhere };
  const [rows, total, counts] = await Promise.all([
    prisma.orderSubscription.findMany({
      where,
      orderBy: { expiresAt: "asc" },
      skip: (page - 1) * pageSize,
      take: pageSize,
    }),
    prisma.orderSubscription.count({ where }),
    Promise.all(
      RENEWAL_TABS.map(async (t) => [t, await prisma.orderSubscription.count({ where: { ...renewalTabWhere(t, now), ...searchWhere } })] as const)
    ),
  ]);

  const items = rows.map((r) => {
    const renewUrl = `${SITE_URL}/renew/${r.renewalToken}`;
    const title = r.variantTitle ? `${r.productTitle} — ${r.variantTitle}` : r.productTitle;
    const message = buildRenewalFollowUpMessage({ customerName: r.customerName, productTitle: title, expiresAt: r.expiresAt, renewUrl });
    const email = normalizeEmail(r.customerEmail ?? "");
    const phone = normalizeBdPhone(r.customerPhone ?? "");
    return {
      id: r.id,
      status: r.status,
      customerName: r.customerName,
      customerEmail: r.customerEmail,
      customerPhone: r.customerPhone,
      productTitle: r.productTitle,
      variantTitle: r.variantTitle,
      durationDays: r.durationDays,
      expiresAt: r.expiresAt,
      countdown: countdownLabel(r.expiresAt, now),
      reminderPreSentAt: r.reminderPreSentAt,
      reminderDueSentAt: r.reminderDueSentAt,
      renewalUrl: renewUrl,
      whatsappUrl: phone ? buildWhatsAppUrl(phone, message) : null,
      gmailUrl: email ? buildGmailComposeUrl(email, `${title} রিনিউয়াল — AI Haat`, message) : null,
    };
  });

  return NextResponse.json(
    {
      success: true,
      tab,
      counts: Object.fromEntries(counts),
      items,
      page,
      pageSize,
      total,
      totalPages: Math.max(1, Math.ceil(total / pageSize)),
    },
    { headers: { "Cache-Control": "no-store" } }
  );
}
