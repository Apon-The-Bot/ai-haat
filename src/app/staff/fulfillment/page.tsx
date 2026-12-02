import { NextResponse } from "next/server";
import { revalidatePath } from "next/cache";
import { prisma } from "@/lib/prisma";
import { requireStaffAccess } from "@/lib/staff-access";
import { tryAutoFulfillOrder } from "@/lib/commerce/inventory";
import { Pagination } from "@/app/admin/reconciliation/view";
import { pageNumber, pageSize, type Query } from "@/app/admin/reconciliation/records";
import { CheckCircle2, PackageCheck } from "lucide-react";
import { StaffActionForm } from "../action-form";
import { StaffAccessRequired } from "../access-required";

const path = "/staff/fulfillment";
const eligible = {
  userId: { not: null },
  paymentStatus: "VERIFIED",
  deliveryStatus: { in: ["ORDER_PLACED", "PREPARING", "PROCESSING"] },
} as const satisfies import("@prisma/client").Prisma.OrderWhereInput;

async function fulfill(id: string) {
  "use server";
  const auth = await requireStaffAccess("FULFILLMENT");
  if (auth instanceof NextResponse) return { message: "Fulfillment permission and verified MFA are required." };
  const order = await prisma.order.findFirst({ where: { ...eligible, id }, select: { id: true } });
  if (!order) return { message: "This order is no longer eligible." };

  await prisma.adminAuditLog.create({
    data: {
      actorId: auth.user.id, actorEmail: auth.user.email,
      action: "STAFF_AUTO_FULFILL_REQUESTED", targetType: "ORDER", targetId: id,
    },
  });
  const result = await tryAutoFulfillOrder(order.id, { exactId: true });
  revalidatePath(path);
  return {
    success: result.success,
    message: result.success
      ? `Delivered ${result.deliveredItemsCount} unit(s). Current status: ${result.orderStatus}.`
      : "No units were reported as delivered. Refresh and check the order before retrying.",
  };
}

export default async function StaffFulfillmentPage({ searchParams }: { searchParams: Promise<Query> }) {
  const auth = await requireStaffAccess("FULFILLMENT");
  if (auth instanceof NextResponse) return <StaffAccessRequired path={path} />;
  const page = pageNumber(await searchParams);
  const orders = await prisma.order.findMany({
    where: eligible,
    orderBy: [{ createdAt: "asc" }, { id: "asc" }],
    skip: (page - 1) * pageSize, take: pageSize + 1,
    select: {
      id: true, orderNumber: true, deliveryStatus: true,
      items: { select: { id: true, productName: true, variationName: true, quantity: true } },
    },
  });

  return (
    <section className="space-y-6">
      <header className="dashboard-page-header border-b border-slate-200 pb-5">
        <div>
          <span className="inline-flex items-center gap-1.5 rounded-full border border-[#FFD9C2] bg-[#FFF2E8] px-3 py-1 text-[11px] font-black uppercase tracking-wider text-[#FC5C03]">
            <PackageCheck className="h-3.5 w-3.5" />
            Fulfillment Queue
          </span>
          <h1 className="dashboard-page-title mt-2">Paid Orders Awaiting Delivery</h1>
          <p className="dashboard-page-description">Verified customer orders ready to dispatch from available vault stock.</p>
        </div>
      </header>

      {!orders.length ? (
        <div className="dashboard-surface p-10 text-center">
          <CheckCircle2 className="mx-auto h-9 w-9 text-emerald-500" />
          <p className="mt-3 text-base font-bold text-slate-900">No Paid Orders Pending on This Page</p>
          <p className="mt-1 text-xs text-slate-500">Verified paid orders awaiting digital fulfillment will appear here oldest-first.</p>
        </div>
      ) : (
        <div className="space-y-4">
          {orders.slice(0, pageSize).map((order) => (
            <article key={order.id} className="dashboard-surface p-5 sm:p-6 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-3">
                <h2 className="text-base font-black text-slate-900">{order.orderNumber}</h2>
                <span className="rounded-full border border-amber-200 bg-amber-50 px-3 py-0.5 text-[11px] font-black text-amber-800">
                  {order.deliveryStatus.replaceAll("_", " ")}
                </span>
              </div>
              <ul className="space-y-1.5 rounded-xl bg-slate-50 p-3.5 text-sm text-slate-700">
                {order.items.map((item) => (
                  <li key={item.id} className="flex items-center justify-between gap-2">
                    <span className="font-semibold text-slate-800">{item.productName} {item.variationName ? `· ${item.variationName}` : ""}</span>
                    <span className="rounded-md bg-white px-2 py-0.5 text-xs font-bold text-slate-600 border border-slate-200">× {item.quantity}</span>
                  </li>
                ))}
              </ul>
              <StaffActionForm action={fulfill.bind(null, order.id)} label="Deliver Available Stock" />
            </article>
          ))}
        </div>
      )}

      <Pagination path={path} query={{}} page={page} more={orders.length > pageSize} />
    </section>
  );
}
