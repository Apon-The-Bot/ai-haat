import Link from "next/link";
import { Download } from "lucide-react";
import { pageNumber, pageSize, period, value, type Query } from "../../reconciliation/records";
import { linkStyle, money, orderUrl, Pagination, RecordTable, recordUrl, requireFinanceAccess, timestamp } from "../../reconciliation/view";
import { readDrilldown, sourceFor, sources } from "./records";

export const dynamic = "force-dynamic";
const path = "/admin/reports/drilldown";

export default async function ReportDrilldown({ searchParams }: { searchParams: Promise<Query> }) {
  const denied = await requireFinanceAccess();
  if (denied) return denied;
  const query = await searchParams;
  const page = pageNumber(query);
  const source = sourceFor(query);
  const dates = period(query);
  const day = value(query, "day");
  const method = value(query, "method");
  const refundSource = source === "refunds" || source === "claims" || source === "payouts";
  const rows = await readDrilldown(source, query, (page - 1) * pageSize);

  return (
    <div className="dashboard-page space-y-6 pb-12">
      <header className="dashboard-page-header border-b border-slate-200 pb-5">
        <div>
          <span className="inline-flex items-center rounded-full border border-[#FFD9C2] bg-[#FFF2E8] px-3 py-1 text-[11px] font-black uppercase tracking-wider text-[#FC5C03]">
            Financial Drilldown
          </span>
          <h1 className="dashboard-page-title mt-2">{sources[source].title}</h1>
          <p className="dashboard-page-description">
            {sources[source].basis} · {dates ? `${timestamp(dates.gte)} to ${timestamp(dates.lte ?? null)} UTC` : "All time"}
            {day && ` · Day ${day}`}
            {method && ` · Method ${method}`}
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Link className="rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs font-bold text-slate-700 transition hover:border-[#FC5C03] hover:text-[#FC5C03]" href="/admin/reports">
            Financial Reports
          </Link>
          <Link className="rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs font-bold text-slate-700 transition hover:border-[#FC5C03] hover:text-[#FC5C03]" href="/admin/reconciliation">
            Reconciliation
          </Link>
          <Link
            className="inline-flex items-center gap-1.5 rounded-xl bg-[#FC5C03] px-3.5 py-2 text-xs font-bold text-white shadow-xs transition hover:bg-[#EC4001]"
            href={recordUrl("/api/admin/reports/export", query, { type: "DRILLDOWN", page: undefined })}
          >
            <Download className="h-3.5 w-3.5" />
            Download Filtered CSV
          </Link>
        </div>
      </header>

      <nav aria-label="Report record sources" className="flex flex-wrap gap-2">
        {Object.entries(sources).map(([key, entry]) => (
          <Link
            key={key}
            aria-current={key === source ? "page" : undefined}
            href={recordUrl(path, query, { source: key, page: undefined, day: undefined, method: undefined, product: undefined })}
            className={`rounded-xl px-3.5 py-2 text-xs font-bold transition ${
              key === source
                ? "bg-[#FC5C03] text-white shadow-xs"
                : "border border-slate-200 bg-white text-slate-600 hover:border-[#FC5C03] hover:text-[#FC5C03]"
            }`}
          >
            {entry.title}
          </Link>
        ))}
      </nav>

      {refundSource && (
        <form action={path} className="dashboard-toolbar text-sm">
          {["source", "range", "from", "to"].map((key) => (
            <input key={key} name={key} type="hidden" value={key === "source" ? source : value(query, key)} />
          ))}
          <label className="grid gap-1 text-xs font-bold text-slate-600">
            Exact product name at purchase
            <input
              name="product"
              defaultValue={value(query, "product")}
              maxLength={191}
              placeholder="Product name filter..."
              className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm outline-none focus:border-[#FC5C03] focus:ring-2 focus:ring-[#FC5C03]/15"
            />
          </label>
          <button className="rounded-xl bg-[#FC5C03] px-4 py-2 text-xs font-bold text-white transition hover:bg-[#EC4001]">
            Filter Refunds
          </button>
          <p className="basis-full text-xs text-slate-500">Order-level refunds include the full refund amount if the order contains the product.</p>
        </form>
      )}

      <RecordTable
        headings={["Record", "Order", "Date (UTC)", "Detail", "Amount"]}
        rows={rows.slice(0, pageSize).map((row) => [
          row.id,
          row.id,
          row.order ? <Link className={linkStyle} href={orderUrl(row.order.id)}>{row.order.orderNumber}</Link> : "—",
          timestamp(row.date),
          row.detail,
          money(row.amount),
        ])}
      />
      <Pagination path={path} query={query} page={page} more={rows.length > pageSize} />
    </div>
  );
}
