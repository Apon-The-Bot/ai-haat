import Link from "next/link";
import { NextResponse } from "next/server";
import { requireStaffAccess } from "@/lib/staff-access";
import { prisma } from "@/lib/prisma";
import { ArrowRight, LifeBuoy } from "lucide-react";
import { StaffAccessRequired } from "../access-required";
import { Pagination } from "@/app/admin/reconciliation/view";
import { pageNumber, pageSize, type Query } from "@/app/admin/reconciliation/records";

export default async function StaffSupportPage({ searchParams }: { searchParams: Promise<Query> }) {
  const auth = await requireStaffAccess("SUPPORT");
  if (auth instanceof NextResponse) return <StaffAccessRequired path="/staff/support" />;
  const page = pageNumber(await searchParams);
  const tickets = await prisma.supportTicket.findMany({
    where: { status: { in: ["OPEN", "WAITING_FOR_ADMIN", "WAITING_FOR_CUSTOMER"] } },
    select: { id: true, ticketNumber: true, subject: true, status: true, priority: true },
    orderBy: [{ lastActivityAt: "asc" }, { id: "asc" }],
    skip: (page - 1) * pageSize,
    take: pageSize + 1,
  });

  return (
    <section className="space-y-6">
      <header className="dashboard-page-header border-b border-slate-200 pb-5">
        <div>
          <span className="inline-flex items-center gap-1.5 rounded-full border border-[#FFD9C2] bg-[#FFF2E8] px-3 py-1 text-[11px] font-black uppercase tracking-wider text-[#FC5C03]">
            <LifeBuoy className="h-3.5 w-3.5" />
            Support Queue
          </span>
          <h1 className="dashboard-page-title mt-2">Active Support Tickets</h1>
          <p className="dashboard-page-description">Oldest open conversations first—select a ticket to view customer messages and respond.</p>
        </div>
      </header>

      {!tickets.length ? (
        <div className="dashboard-surface p-10 text-center text-sm font-semibold text-slate-500">
          No active support tickets on this page.
        </div>
      ) : (
        <div className="space-y-3">
          {tickets.slice(0, pageSize).map((ticket) => (
            <Link
              key={ticket.id}
              href={`/staff/support/${encodeURIComponent(ticket.id)}`}
              className="group dashboard-surface p-4 sm:p-5 flex flex-wrap items-center justify-between gap-3 transition hover:border-[#FC5C03]/50"
            >
              <div className="min-w-0 space-y-1">
                <p className="text-sm font-black text-slate-900 group-hover:text-[#FC5C03] transition-colors">
                  {ticket.ticketNumber} · {ticket.subject}
                </p>
                <div className="flex flex-wrap gap-2 text-[11px] font-bold">
                  <span className="rounded-full border border-slate-200 bg-slate-50 px-2.5 py-0.5 text-slate-600">{ticket.priority}</span>
                  <span className="rounded-full border border-[#FFD9C2] bg-[#FFF2E8] px-2.5 py-0.5 text-[#FC5C03]">
                    {ticket.status.replaceAll("_", " ")}
                  </span>
                </div>
              </div>
              <span className="inline-flex items-center gap-1 text-xs font-bold text-[#FC5C03]">
                Open Ticket
                <ArrowRight className="h-3.5 w-3.5 transition-transform group-hover:translate-x-0.5" />
              </span>
            </Link>
          ))}
        </div>
      )}

      <Pagination path="/staff/support" page={page} query={{}} more={tickets.length > pageSize} />
    </section>
  );
}
