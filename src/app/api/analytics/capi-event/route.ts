import { NextRequest, NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { ANALYTICS_CONSENT_COOKIE, META_CONSENT_COOKIE, consentId } from "@/lib/analytics/meta-consent";
import { getMetaSettings, metaActive } from "@/lib/analytics/meta-settings";
import { sendCapiEvent } from "@/lib/analytics/meta-capi";
import { buildMetaUserData, isBotOrCrawler, resolveSilentIpGeo } from "@/lib/metaUserData";
import { getCustomerVerificationExtension } from "@/lib/profile-verification";
import { checkRateLimit, getClientIp } from "@/lib/rate-limit";
import { isSameOriginMutation } from "@/lib/security/csrf";

const ALLOWED_EVENTS = new Set(["PageView", "ViewContent", "AddToCart", "InitiateCheckout"]);

function snapshotTrackingHeaders(source: Headers): Headers {
  const out = new Headers();
  for (const key of ["x-forwarded-for", "x-real-ip", "user-agent", "purpose", "sec-purpose"]) {
    const val = source.get(key);
    if (val) out.set(key, val);
  }
  return out;
}

export async function POST(req: NextRequest) {
  if (isBotOrCrawler(req.headers)) {
    return NextResponse.json({ ok: false, reason: "bot_filtered" });
  }
  if (!isSameOriginMutation(req)) {
    return NextResponse.json({ error: "Invalid origin" }, { status: 403 });
  }
  if (!checkRateLimit(`capi-evt:${getClientIp(req)}`, 60, 60_000).allowed) {
    return NextResponse.json({ error: "Rate limited" }, { status: 429 });
  }

  const adsCookie = consentId(req.cookies.get(META_CONSENT_COOKIE)?.value);
  const analyticsCookie = req.cookies.get(ANALYTICS_CONSENT_COOKIE)?.value;
  if (!adsCookie || analyticsCookie === "no") {
    return NextResponse.json({ ok: false, reason: "no_consent" });
  }

  const body = await req.json().catch(() => null);
  const eventName = typeof body?.eventName === "string" ? body.eventName : "";
  const eventId = typeof body?.eventId === "string" ? body.eventId.slice(0, 128) : "";
  if (!ALLOWED_EVENTS.has(eventName) || !eventId) {
    return NextResponse.json({ error: "Invalid event" }, { status: 400 });
  }

  const [settings, consent, session] = await Promise.all([
    getMetaSettings(),
    prisma.advertisingConsent.findUnique({ where: { id: adsCookie } }).catch(() => null),
    getServerSession(authOptions).catch(() => null),
  ]);

  if (!consent || consent.expiresAt <= new Date() || !metaActive(settings, "capi", eventName as any) || !settings.tokenCiphertext) {
    return NextResponse.json({ ok: false, reason: "inactive" });
  }

  const sessionEmail = session?.user?.email?.trim().toLowerCase();
  const fbp = req.cookies.get("_fbp")?.value;
  const fbc = req.cookies.get("_fbc")?.value;
  const sourceUrl = typeof body?.sourceUrl === "string" ? body.sourceUrl.slice(0, 500) : "https://aihaat.shop";
  const customData = body?.customData && typeof body.customData === "object" ? body.customData : undefined;
  const headerSnapshot = snapshotTrackingHeaders(req.headers);

  void (async () => {
    try {
      let explicitUser: Parameters<typeof buildMetaUserData>[0] = {};
      if (sessionEmail) {
        const dbUser = await prisma.user.findUnique({
          where: { email: sessionEmail },
          select: { id: true, name: true, email: true, phone: true },
        }).catch(() => null);
        if (dbUser) {
          const ext = await getCustomerVerificationExtension(dbUser.id);
          explicitUser = {
            userId: dbUser.id,
            fullName: dbUser.name,
            email: dbUser.email,
            phone: dbUser.phone,
            country: ext.country,
            city: ext.city,
            state: ext.state,
            zipCode: ext.zipCode,
            gender: ext.gender,
            dateOfBirth: ext.dateOfBirth,
          };
        }
      }

      const silentIp = await resolveSilentIpGeo(headerSnapshot, { fbp, fbc });
      const { capiUserData } = buildMetaUserData(explicitUser, silentIp);
      if (!Object.keys(capiUserData).length) return;

      await sendCapiEvent(settings, {
        event_name: eventName,
        event_time: Math.floor(Date.now() / 1000),
        event_id: eventId,
        action_source: "website",
        event_source_url: sourceUrl,
        user_data: capiUserData,
        ...(customData ? { custom_data: customData } : {}),
      });
    } catch (error) {
      if (process.env.NODE_ENV !== "production") {
        console.error("[CAPI background dispatch error]", error);
      }
    }
  })();

  return NextResponse.json({ ok: true, queued: true });
}
