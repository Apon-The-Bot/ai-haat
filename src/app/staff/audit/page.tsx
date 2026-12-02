import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireStaffAuditor, staffAuditTarget } from "@/lib/staff-access";
import { ShieldCheck } from "lucide-react";
import { StaffAccessRequired } from "../access-required";

export const dynamic = "force-dynamic";

const existingAuditActions = [
  "ROLE_PROMOTED", "ROLE_DEMOTED", "USER_SESSION_REVOKED",
  "CREDENTIAL_REVEALED_BY_ADMIN", "ADMIN_STOCK_REVEAL",
];

export default async function StaffAuditPage() {
  const auth = await requireStaffAuditor();
  if (auth instanceof NextResponse) return <StaffAccessRequired path="/staff/audit" />;

  const entries = await prisma.adminAuditLog.findMany({
    where: { OR: [{ targetType: staffAuditTarget }, { action: { in: existingAuditActions } }] },
    select: { id: true, action: true, createdAt: true },
    orderBy: [{ createdAt: "desc" }, { id: "desc" }],
    take: 50,
  });

  return (
    <section className="space-y-6">
      <header className="dashboard-page-header border-b border-slate-200 pb-5">
        <div>
          <span className="inline-flex items-center gap-1.5 rounded-full border border-[#FFD9C2] bg-[#FFF2E8] px-3 py-1 text-[11px] font-black uppercase tracking-wider text-[#FC5C03]">
            <ShieldCheck className="h-3.5 w-3.5" />
            Security Audit
          </span>
          <h1 className="dashboard-page-title mt-2">Staff Audit Events</h1>
          <p className="dashboard-page-description">
            Latest 50 access changes, session revocations, and credential reveal events. All timestamps are in UTC.
          </p>
        </div>
        <span className="rounded-full border border-slate-200 bg-white px-3 py-1 text-xs font-bold text-slate-600">
          {entries.length} Events
        </span>
      </header>

      {!entries.length ? (
        <div className="dashboard-surface p-8 text-center text-sm font-semibold text-slate-500">
          No audit events recorded yet.
        </div>
      ) : (
        <div className="dashboard-table-wrap">
          <table className="w-full text-left text-sm">
            <thead>
              <tr>
                <th className="px-4 py-3">Audit Event</th>
                <th className="px-4 py-3 text-right">Timestamp (UTC)</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {entries.map((entry) => (
                <tr key={entry.id} className="hover:bg-orange-50/30">
                  <td className="px-4 py-3 font-semibold capitalize text-slate-900">
                    {entry.action.replaceAll("_", " ").toLowerCase()}
                  </td>
                  <td className="px-4 py-3 text-right font-mono text-xs text-slate-500">
                    <time dateTime={entry.createdAt.toISOString()}>
                      {entry.createdAt.toISOString().replace("T", " ").slice(0, 19)} UTC
                    </time>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
}
