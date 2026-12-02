import { NextResponse } from "next/server";
import { requireTeamAdmin } from "@/lib/staff-access";
import { listAdminApprovals } from "@/lib/admin-approvals";
import { prisma } from "@/lib/prisma";
import { ApprovalDecision } from "./ApprovalDecision";
import Link from "next/link";
import { CheckCircle2, Clock, ShieldAlert, ShieldCheck } from "lucide-react";

export const dynamic = "force-dynamic";

export default async function AdminApprovalsPage() {
  const auth = await requireTeamAdmin();
  if (auth instanceof NextResponse) {
    return (
      <div className="dashboard-page py-8">
        <div className="max-w-lg rounded-2xl border border-red-200 bg-white p-6 shadow-2xs flex items-start gap-3">
          <div className="rounded-xl bg-red-50 p-2.5 text-red-600 shrink-0"><ShieldAlert className="h-5 w-5" /></div>
          <div>
            <h1 className="text-base font-black text-slate-900">Administrator MFA Required</h1>
            <p className="mt-1 text-sm text-slate-600">Administrator access and verified MFA are required to review sensitive approvals.</p>
          </div>
        </div>
      </div>
    );
  }

  const requests = await listAdminApprovals();
  const userIds = requests.flatMap(({ operation }) => (operation.kind === "WALLET" ? [operation.input.userId] : []));
  const refundIds = requests.flatMap(({ operation }) => (operation.kind === "REFUND" ? [operation.input.refundId] : []));
  const [users, refunds] = await Promise.all([
    prisma.user.findMany({ where: { id: { in: userIds } }, select: { id: true, email: true } }),
    prisma.refund.findMany({
      where: { id: { in: refundIds } },
      select: { id: true, refundMethod: true, order: { select: { orderNumber: true } } },
    }),
  ]);
  const emails = new Map(users.map((user) => [user.id, user.email]));
  const refundDetails = new Map(refunds.map((refund) => [refund.id, refund]));

  return (
    <div className="dashboard-page space-y-6 pb-12">
      <header className="dashboard-page-header border-b border-slate-200 pb-5">
        <div>
          <span className="inline-flex items-center gap-1.5 rounded-full border border-[#FFD9C2] bg-[#FFF2E8] px-3 py-1 text-[11px] font-black uppercase tracking-wider text-[#FC5C03]">
            <ShieldCheck className="h-3.5 w-3.5" />
            Dual-Control Governance
          </span>
          <h1 className="dashboard-page-title mt-2">Admin Approvals</h1>
          <p className="dashboard-page-description">
            Pending high-privilege actions expire after 24 hours. A second administrator must review each request.
          </p>
        </div>
        <span className="inline-flex items-center gap-1.5 rounded-full border border-slate-200 bg-white px-3.5 py-1.5 text-xs font-bold text-slate-700">
          <Clock className="h-3.5 w-3.5 text-[#FC5C03]" />
          {requests.length} Pending
        </span>
      </header>

      {requests.length === 0 ? (
        <div className="dashboard-surface p-10 text-center">
          <CheckCircle2 className="mx-auto h-9 w-9 text-emerald-500" />
          <p className="mt-3 text-base font-bold text-slate-900">All Caught Up — No Pending Approvals</p>
          <p className="mt-1 text-xs text-slate-500">Sensitive wallet adjustments, refunds, stock exports, and product launches needing a second admin sign-off appear here.</p>
        </div>
      ) : (
        <div className="space-y-4">
          {requests.map(({ id, requester, expiresAt, operation }) => {
            const refund = operation.kind === "REFUND" ? refundDetails.get(operation.input.refundId) : undefined;
            const kindLabel =
              operation.kind === "WALLET" ? "Wallet Adjustment"
                : operation.kind === "REFUND" ? "Refund Payout"
                  : operation.kind === "PRODUCT_LAUNCH" ? "Product Launch"
                    : "Bulk Stock Export";
            return (
              <article key={id} className="dashboard-surface p-5 sm:p-6 space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-3">
                  <div className="flex items-center gap-2.5">
                    <span className="rounded-full bg-[#FFF2E8] border border-[#FFD9C2] px-2.5 py-0.5 text-[11px] font-black text-[#FC5C03]">
                      {kindLabel}
                    </span>
                    <span className="text-xs font-semibold text-slate-500">Requested by {requester.email}</span>
                  </div>
                  <span className="text-xs font-semibold text-slate-500">
                    Expires {new Date(expiresAt).toISOString().replace("T", " ").slice(0, 16)} UTC
                  </span>
                </div>

                {operation.kind === "WALLET" && (
                  <div className="space-y-1.5 rounded-xl bg-slate-50 p-3.5 text-sm text-slate-700 break-words">
                    <p className="font-bold text-slate-900">{operation.input.type} ৳{operation.input.amountBDT} · {emails.get(operation.input.userId) ?? operation.input.userId}</p>
                    <p>{operation.input.category} · {operation.input.reason}</p>
                    {operation.input.reference && <p className="text-xs text-slate-500">Reference: {operation.input.reference}</p>}
                    {operation.input.ledger && <p className="text-xs text-slate-500">Method: {operation.input.ledger.method}</p>}
                    {operation.input.internalNote && <p className="text-xs text-slate-500">Internal note: {operation.input.internalNote}</p>}
                  </div>
                )}

                {operation.kind === "REFUND" && (
                  <div className="space-y-1.5 rounded-xl bg-slate-50 p-3.5 text-sm text-slate-700 break-words">
                    <p className="font-bold text-slate-900">Order {refund?.order.orderNumber ?? "unavailable"} · {refund?.refundMethod}</p>
                    <p>{operation.input.action.replaceAll("_", " ")} · ৳{operation.input.approvedAmount}</p>
                    {operation.input.payoutTrxId && <p className="text-xs text-slate-500">Payout ref: {operation.input.payoutTrxId}</p>}
                    {operation.input.gatewayRef && <p className="text-xs text-slate-500">Gateway ref: {operation.input.gatewayRef}</p>}
                    {operation.input.adminNotes && <p className="text-xs text-slate-500">Internal note: {operation.input.adminNotes}</p>}
                    {operation.input.customerMessage && <p className="text-xs text-slate-500">Customer message: {operation.input.customerMessage}</p>}
                  </div>
                )}

                {operation.kind === "STOCK_EXPORT" && (
                  <div className="space-y-2 rounded-xl bg-slate-50 p-3.5 text-sm text-slate-700 break-words">
                    <p className="font-bold text-slate-900">{operation.ids.length} stock items · {operation.reason}</p>
                    <details className="text-xs text-slate-600"><summary className="cursor-pointer font-semibold">Selected stock IDs</summary><p className="mt-1 font-mono">{operation.ids.join(", ")}</p></details>
                  </div>
                )}

                {operation.kind === "PRODUCT_LAUNCH" && (
                  <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl bg-slate-50 p-3.5 text-sm">
                    <p className="font-semibold text-slate-800 break-words">Product ID {operation.productId} · {operation.reason}</p>
                    <Link
                      href={`/admin/products/launch?id=${encodeURIComponent(operation.productId)}`}
                      className="inline-flex items-center rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-xs font-bold text-[#FC5C03] hover:border-[#FC5C03]"
                    >
                      Open Launch Checklist
                    </Link>
                  </div>
                )}

                {requester.id === auth.user.id ? (
                  <p className="rounded-xl border border-amber-200 bg-amber-50 px-3.5 py-2 text-xs font-semibold text-amber-800">
                    Awaiting review by another administrator (self-approval is disabled).
                  </p>
                ) : (
                  <ApprovalDecision id={id} downloadsStock={operation.kind === "STOCK_EXPORT"} />
                )}
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
}
