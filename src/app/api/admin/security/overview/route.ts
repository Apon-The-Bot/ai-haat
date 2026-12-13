import { requireAdminMfa } from "@/lib/auth-guard";
import { prisma } from "@/lib/prisma";
import { NextResponse } from "next/server";

export const dynamic = "force-dynamic";

export async function GET() {
  const auth = await requireAdminMfa();
  if (auth instanceof NextResponse) return auth;

  const since = new Date(Date.now() - 24 * 60 * 60 * 1000);
  const now = new Date();
  const [admins, mfaAdmins, activeSessions, failedEvents, securityEvents, adminAudit] = await Promise.all([
    prisma.user.count({ where: { role: "ADMIN" } }),
    prisma.user.count({ where: { role: "ADMIN", security: { is: { totpEnabled: true } } } }),
    prisma.session.count({ where: { expires: { gt: now }, user: { role: "ADMIN" } } }),
    prisma.securityAuditLog.count({ where: { success: false, createdAt: { gte: since } } }),
    prisma.securityAuditLog.findMany({
      where: { createdAt: { gte: since } },
      orderBy: { createdAt: "desc" },
      take: 20,
      select: { id: true, event: true, success: true, ipAddress: true, createdAt: true, user: { select: { email: true } } },
    }),
    prisma.adminAuditLog.findMany({
      orderBy: { createdAt: "desc" },
      take: 20,
      select: { id: true, actorEmail: true, action: true, targetType: true, targetId: true, createdAt: true },
    }),
  ]);

  return NextResponse.json({
    summary: { admins, mfaAdmins, mfaCoveragePercent: admins ? Math.round((mfaAdmins / admins) * 100) : 0, activeSessions, failedEvents24h: failedEvents },
    securityEvents: securityEvents.map((event) => ({ ...event, createdAt: event.createdAt.toISOString() })),
    adminAudit: adminAudit.map((event) => ({ ...event, createdAt: event.createdAt.toISOString() })),
    generatedAt: now.toISOString(),
  }, { headers: { "Cache-Control": "private, no-store" } });
}
