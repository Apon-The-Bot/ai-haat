import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireTeamAdmin, staffRequestPrefix } from "@/lib/staff-access";
import { staffGrantKey, staffRoles, type StaffRole } from "@/lib/staff-roles";
import Link from "next/link";
import { ArrowUpRight, Clock, ShieldAlert, ShieldCheck, UserCheck, Users } from "lucide-react";
import { StaffAccessForm } from "./StaffAccessForm";

type RequestSummary = {
  id: string;
  targetId: string;
  requesterId: string;
  change: "grant" | "revoke";
  reason: string;
  role?: StaffRole;
  expiresAt: number;
};

const ROLE_BADGES: Record<StaffRole, string> = {
  AUDITOR: "bg-slate-100 text-slate-700 border-slate-200",
  SUPPORT: "bg-sky-50 text-sky-700 border-sky-200",
  FULFILLMENT: "bg-[#FFF2E8] text-[#FC5C03] border-[#FFD9C2]",
  FINANCE: "bg-emerald-50 text-emerald-700 border-emerald-200",
};

export const dynamic = "force-dynamic";

export default async function TeamPage() {
  const auth = await requireTeamAdmin();
  if (auth instanceof NextResponse) {
    return (
      <div className="dashboard-page py-8">
        <div className="max-w-lg rounded-2xl border border-red-200 bg-white p-6 shadow-2xs flex items-start gap-3">
          <div className="rounded-xl bg-red-50 p-2.5 text-red-600 shrink-0"><ShieldAlert className="h-5 w-5" /></div>
          <div>
            <h1 className="text-base font-black text-slate-900">Administrator MFA Required</h1>
            <p className="mt-1 text-sm text-slate-600">Administrator access and verified two-factor authentication are required to manage team roles.</p>
          </div>
        </div>
      </div>
    );
  }

  const prefixes = staffRoles.map((role) => ({ role, prefix: staffGrantKey("", role) }));
  const [pending, grants] = await Promise.all([
    prisma.siteSetting.findMany({ where: { key: { startsWith: staffRequestPrefix } }, orderBy: { updatedAt: "desc" } }),
    prisma.siteSetting.findMany({
      where: { OR: prefixes.map(({ role, prefix }) => ({ key: { startsWith: prefix }, value: { startsWith: `${role}:` } })) },
      select: { key: true },
    }),
  ]);

  const requests = pending.map((row) => JSON.parse(row.value) as RequestSummary);
  const assignments = prefixes.flatMap(({ role, prefix }) =>
    grants.filter((grant) => grant.key.startsWith(prefix)).map((grant) => ({ role, id: grant.key.slice(prefix.length) }))
  );
  const ids = Array.from(new Set([...assignments.map(({ id }) => id), ...requests.flatMap((row) => [row.targetId, row.requesterId])]));
  const users = await prisma.user.findMany({ where: { id: { in: ids } }, select: { id: true, email: true, name: true } });
  const userMap = new Map(users.map((user) => [user.id, user]));
  const now = Date.now();

  return (
    <div className="dashboard-page space-y-6 pb-12">
      <header className="dashboard-page-header border-b border-slate-200 pb-5">
        <div>
          <span className="inline-flex items-center gap-1.5 rounded-full border border-[#FFD9C2] bg-[#FFF2E8] px-3 py-1 text-[11px] font-black uppercase tracking-wider text-[#FC5C03]">
            <ShieldCheck className="h-3.5 w-3.5" />
            Team &amp; Access Control
          </span>
          <h1 className="dashboard-page-title mt-2">Team Access Management</h1>
          <p className="dashboard-page-description">
            Grant or revoke dual-control staff roles. Staff sign into{" "}
            <Link href="/staff" className="font-bold text-[#FC5C03] hover:underline">the staff workspace</Link>{" "}
            with verified MFA, and a second administrator must approve every request.
          </p>
        </div>
        <Link
          href="/staff"
          className="inline-flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-xs font-bold text-slate-700 shadow-2xs transition hover:border-[#FC5C03] hover:text-[#FC5C03]"
        >
          <span>Open Staff Workspace</span>
          <ArrowUpRight className="h-4 w-4" />
        </Link>
      </header>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        <div className="dashboard-surface p-5 flex items-center justify-between">
          <div>
            <p className="text-xs font-bold uppercase tracking-wider text-slate-400">Active Assignments</p>
            <p className="mt-1 text-2xl font-black text-slate-900">{assignments.length}</p>
          </div>
          <div className="rounded-xl bg-[#FFF2E8] p-3 text-[#FC5C03]"><UserCheck className="h-5 w-5" /></div>
        </div>
        <div className="dashboard-surface p-5 flex items-center justify-between">
          <div>
            <p className="text-xs font-bold uppercase tracking-wider text-slate-400">Pending Reviews</p>
            <p className="mt-1 text-2xl font-black text-slate-900">{requests.length}</p>
          </div>
          <div className="rounded-xl bg-amber-50 p-3 text-amber-600"><Clock className="h-5 w-5" /></div>
        </div>
        <div className="dashboard-surface p-5 flex items-center justify-between">
          <div>
            <p className="text-xs font-bold uppercase tracking-wider text-slate-400">Supported Roles</p>
            <p className="mt-1 text-2xl font-black text-slate-900">{staffRoles.length}</p>
          </div>
          <div className="rounded-xl bg-slate-100 p-3 text-slate-700"><Users className="h-5 w-5" /></div>
        </div>
      </div>

      <section className="dashboard-surface p-5 sm:p-6 space-y-4">
        <div>
          <h2 className="text-base font-black text-slate-900">Request Staff Access Change</h2>
          <p className="mt-0.5 text-xs text-slate-500">Use an existing customer account email and keep credentials out of reason notes.</p>
        </div>
        <StaffAccessForm />
      </section>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <section className="dashboard-surface p-5 sm:p-6 space-y-4">
          <div className="flex items-center justify-between border-b border-slate-100 pb-3">
            <h2 className="text-base font-black text-slate-900">Current Assignments</h2>
            <span className="rounded-full bg-slate-100 px-2.5 py-0.5 text-xs font-bold text-slate-600">{assignments.length}</span>
          </div>
          {assignments.length ? (
            <ul className="divide-y divide-slate-100">
              {assignments.map(({ id, role }) => {
                const account = userMap.get(id);
                return (
                  <li key={`${id}:${role}`} className="flex flex-wrap items-center justify-between gap-3 py-3">
                    <div className="min-w-0">
                      <p className="truncate text-sm font-bold text-slate-900">{account?.email ?? id}</p>
                      {account?.name && <p className="text-xs text-slate-500">{account.name}</p>}
                    </div>
                    <span className={`rounded-full border px-2.5 py-1 text-[11px] font-black tracking-wide ${ROLE_BADGES[role]}`}>
                      {role}
                    </span>
                  </li>
                );
              })}
            </ul>
          ) : (
            <div className="rounded-xl border border-dashed border-slate-200 bg-slate-50/70 p-8 text-center">
              <Users className="mx-auto h-7 w-7 text-slate-300" />
              <p className="mt-2 text-sm font-bold text-slate-700">No active staff assignments</p>
              <p className="mt-0.5 text-xs text-slate-500">Submit an access grant request above to onboard a team member.</p>
            </div>
          )}
        </section>

        <section className="dashboard-surface p-5 sm:p-6 space-y-4">
          <div className="flex items-center justify-between border-b border-slate-100 pb-3">
            <h2 className="text-base font-black text-slate-900">Requests Awaiting Review</h2>
            <span className="rounded-full bg-amber-50 px-2.5 py-0.5 text-xs font-bold text-amber-700">{requests.length}</span>
          </div>
          {!requests.length ? (
            <div className="rounded-xl border border-dashed border-slate-200 bg-slate-50/70 p-8 text-center">
              <Clock className="mx-auto h-7 w-7 text-slate-300" />
              <p className="mt-2 text-sm font-bold text-slate-700">No requests awaiting review</p>
              <p className="mt-0.5 text-xs text-slate-500">Pending grant or revoke requests from another admin will appear here.</p>
            </div>
          ) : (
            <div className="space-y-3">
              {requests.map((row) => {
                const target = userMap.get(row.targetId);
                const requester = userMap.get(row.requesterId);
                const isExpired = row.expiresAt <= now;
                return (
                  <article key={row.id} className="space-y-3 rounded-xl border border-slate-200 bg-slate-50/60 p-4">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <h3 className="text-sm font-black text-slate-900">
                        {row.change === "grant" ? "Grant" : "Revoke"} {row.role ?? "AUDITOR"} · {target?.email ?? row.targetId}
                      </h3>
                      <span className={`rounded-full px-2.5 py-0.5 text-[11px] font-bold ${isExpired ? "bg-red-100 text-red-700" : "bg-amber-100 text-amber-800"}`}>
                        {isExpired ? "Expired" : "Pending peer review"}
                      </span>
                    </div>
                    <p className="text-xs text-slate-500">Requested by {requester?.email ?? row.requesterId}</p>
                    <p className="rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs text-slate-700 break-words">{row.reason}</p>
                    {row.requesterId === auth.user.id ? (
                      <p className="text-xs font-semibold text-amber-700">Waiting for review by another administrator.</p>
                    ) : (
                      <StaffAccessForm requestId={row.id} expired={isExpired} />
                    )}
                  </article>
                );
              })}
            </div>
          )}
        </section>
      </div>
    </div>
  );
}
