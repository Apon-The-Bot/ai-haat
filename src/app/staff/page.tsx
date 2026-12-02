import Link from "next/link";
import { NextResponse } from "next/server";
import { requireStaffAccess } from "@/lib/staff-access";
import type { StaffRole } from "@/lib/staff-roles";
import { ArrowRight, BarChart3, LifeBuoy, PackageCheck, ShieldCheck } from "lucide-react";
import { StaffAccessRequired } from "./access-required";

const destinations: Record<StaffRole, { href: string; label: string; description: string; Icon: typeof ShieldCheck }> = {
  AUDITOR: {
    href: "/staff/audit",
    label: "Audit Events",
    description: "Inspect read-only security, access control, and credential audit logs.",
    Icon: ShieldCheck,
  },
  SUPPORT: {
    href: "/staff/support",
    label: "Support Tickets",
    description: "Review active customer tickets and respond inside SLA.",
    Icon: LifeBuoy,
  },
  FULFILLMENT: {
    href: "/staff/fulfillment",
    label: "Paid Orders Awaiting Delivery",
    description: "Deliver verified orders from available stock pool safely.",
    Icon: PackageCheck,
  },
  FINANCE: {
    href: "/staff/finance",
    label: "Financial Reconciliation",
    description: "Read-only reconciliation across order payments, refunds, and wallet ledger.",
    Icon: BarChart3,
  },
};

export default async function StaffPage() {
  const auth = await requireStaffAccess();
  if (auth instanceof NextResponse) return <StaffAccessRequired path="/staff" />;

  return (
    <section className="space-y-6">
      <header className="dashboard-page-header border-b border-slate-200 pb-5">
        <div>
          <span className="inline-flex items-center rounded-full border border-[#FFD9C2] bg-[#FFF2E8] px-3 py-1 text-[11px] font-black uppercase tracking-wider text-[#FC5C03]">
            Authorized Tools
          </span>
          <h1 className="dashboard-page-title mt-2">Your Staff Workspace</h1>
          <p className="dashboard-page-description">
            Signed in with verified MFA as <strong className="text-slate-700">{auth.user.email}</strong>. Select an assigned workspace below.
          </p>
        </div>
      </header>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        {auth.roles.map((role) => {
          const item = destinations[role];
          const Icon = item.Icon;
          return (
            <Link
              key={role}
              href={item.href}
              className="group dashboard-surface p-5 sm:p-6 transition hover:border-[#FC5C03]/50 flex flex-col justify-between gap-4"
            >
              <div className="space-y-3">
                <div className="flex items-center justify-between">
                  <div className="rounded-xl bg-[#FFF2E8] p-2.5 text-[#FC5C03]">
                    <Icon className="h-5 w-5" />
                  </div>
                  <span className="rounded-full border border-slate-200 bg-slate-50 px-2.5 py-0.5 text-[10px] font-black uppercase tracking-wider text-slate-600">
                    {role}
                  </span>
                </div>
                <div>
                  <h2 className="text-base font-black text-slate-900 group-hover:text-[#FC5C03] transition-colors">
                    {item.label}
                  </h2>
                  <p className="mt-1 text-xs leading-relaxed text-slate-500">{item.description}</p>
                </div>
              </div>
              <div className="inline-flex items-center gap-1.5 text-xs font-bold text-[#FC5C03]">
                <span>Open Workspace</span>
                <ArrowRight className="h-3.5 w-3.5 transition-transform group-hover:translate-x-0.5" />
              </div>
            </Link>
          );
        })}
      </div>
    </section>
  );
}
