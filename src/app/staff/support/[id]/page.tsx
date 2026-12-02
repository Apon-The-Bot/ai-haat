import Link from "next/link";
import { notFound } from "next/navigation";
import { NextResponse } from "next/server";
import { revalidatePath } from "next/cache";
import { prisma } from "@/lib/prisma";
import { requireStaffAccess } from "@/lib/staff-access";
import { addTicketMessage } from "@/lib/commerce/support";
import { ArrowLeft, MessageSquare } from "lucide-react";
import { StaffAccessRequired } from "../../access-required";
import { StaffActionForm } from "../../action-form";

async function reply(ticketId: string, data: FormData) {
  "use server";
  const auth = await requireStaffAccess("SUPPORT");
  if (auth instanceof NextResponse) return { message: "Support permission and verified MFA are required." };
  const message = data.get("message");
  if (typeof message !== "string" || !message.trim() || message.length > 4000) {
    return { message: "Enter a reply of up to 4,000 characters." };
  }
  try {
    await addTicketMessage({
      ticketId,
      senderId: auth.user.id,
      senderType: "ADMIN",
      senderName: auth.user.name || "Support",
      message,
    });
  } catch {
    return { message: "Could not send the reply. Check the latest messages before retrying." };
  }
  revalidatePath(`/staff/support/${ticketId}`);
  revalidatePath("/staff/support");
  return { message: "Reply sent.", success: true };
}

export default async function StaffTicketPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const auth = await requireStaffAccess("SUPPORT");
  if (auth instanceof NextResponse) return <StaffAccessRequired path={`/staff/support/${encodeURIComponent(id)}`} />;
  const ticket = await prisma.supportTicket.findUnique({
    where: { id },
    select: {
      ticketNumber: true, subject: true, status: true,
      order: { select: { orderNumber: true, paymentStatus: true, deliveryStatus: true } },
      messages: {
        where: { isInternal: false },
        orderBy: [{ createdAt: "desc" }, { id: "desc" }],
        take: 100,
        select: { id: true, senderName: true, message: true, createdAt: true },
      },
    },
  });
  if (!ticket) notFound();

  return (
    <section className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <Link
          href="/staff/support"
          className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs font-bold text-slate-700 transition hover:border-[#FC5C03] hover:text-[#FC5C03]"
        >
          <ArrowLeft className="h-3.5 w-3.5" />
          Back to Active Tickets
        </Link>
        <span className="rounded-full border border-[#FFD9C2] bg-[#FFF2E8] px-3 py-1 text-xs font-black text-[#FC5C03]">
          {ticket.status.replaceAll("_", " ")}
        </span>
      </div>

      <header className="dashboard-surface p-5 sm:p-6 space-y-2">
        <h1 className="text-xl sm:text-2xl font-black text-slate-900">{ticket.ticketNumber} · {ticket.subject}</h1>
        {ticket.order && (
          <p className="text-xs font-semibold text-slate-600">
            Order <strong className="text-slate-900">{ticket.order.orderNumber}</strong> · Payment {ticket.order.paymentStatus} · Delivery {ticket.order.deliveryStatus}
          </p>
        )}
      </header>

      <div className="dashboard-surface p-5 sm:p-6 space-y-4">
        <div className="flex items-center gap-2 border-b border-slate-100 pb-3">
          <MessageSquare className="h-4 w-4 text-[#FC5C03]" />
          <h2 className="text-sm font-black text-slate-900">Recent Customer-Visible Messages</h2>
        </div>
        {ticket.messages.length === 0 ? (
          <p className="text-sm text-slate-500">No messages recorded yet.</p>
        ) : (
          <ul className="space-y-3">
            {ticket.messages.reverse().map((message) => (
              <li key={message.id} className="rounded-xl border border-slate-200 bg-slate-50/70 p-4 space-y-1.5">
                <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                  <span className="font-bold text-slate-900">{message.senderName}</span>
                  <span className="font-mono text-slate-400">{message.createdAt.toISOString().replace("T", " ").slice(0, 19)} UTC</span>
                </div>
                <p className="whitespace-pre-wrap break-words text-sm text-slate-700">{message.message}</p>
              </li>
            ))}
          </ul>
        )}
      </div>

      <div className="dashboard-surface p-5 sm:p-6">
        <StaffActionForm action={reply.bind(null, id)} label="Send Reply">
          <label className="grid gap-1.5 text-xs font-bold uppercase tracking-wide text-slate-500">
            Reply to Customer
            <textarea
              name="message"
              required
              maxLength={4000}
              rows={4}
              placeholder="Write a helpful response..."
              className="w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-sm font-medium text-slate-900 outline-none transition focus:border-[#FC5C03] focus:ring-2 focus:ring-[#FC5C03]/15"
            />
          </label>
        </StaffActionForm>
      </div>
    </section>
  );
}
