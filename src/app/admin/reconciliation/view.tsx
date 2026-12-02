import type { ReactNode } from "react";
import Link from "next/link";
import { redirect } from "next/navigation";
import { requireAdminMfa } from "@/lib/auth-guard";
import type { Query } from "./records";

export async function requireFinanceAccess() {
  const auth = await requireAdminMfa();
  if ("user" in auth) return;
  if (auth.status === 401) redirect("/admin");
  const body = await auth.json() as { code?: string };
  if (body.code === "MFA_ENROLLMENT_REQUIRED") redirect("/admin/mfa-setup");
  return (
    <div className="dashboard-page py-8">
      <p role="alert" className="max-w-lg rounded-2xl border border-red-200 bg-white p-5 text-sm font-semibold text-red-700 shadow-2xs">
        Admin access and MFA verification are required to view financial records.
      </p>
    </div>
  );
}

export function recordUrl(path: string, query: Query, overrides: Query = {}) {
  const params = new URLSearchParams();
  for (const [key, value] of Object.entries({ ...query, ...overrides })) {
    if (typeof value === "string" && value) params.set(key, value);
  }
  return params.size ? `${path}?${params}` : path;
}

const bdt = new Intl.NumberFormat("en-BD", { style: "currency", currency: "BDT" });
export const money = (value: number | null) => value === null ? "Unrecorded" : bdt.format(value);
export const timestamp = (value: Date | null) => value ? value.toISOString().replace("T", " ").slice(0, 19) : "—";
export const orderUrl = (order: string) => recordUrl("/admin/reconciliation", { q: order });
export const walletUrl = (id: string) => recordUrl("/admin/reconciliation", { view: "wallet", q: id });
export const linkStyle = "font-semibold text-[#FC5C03] hover:underline underline-offset-2";

export function RecordTable({ headings, rows }: { headings: string[]; rows: ReactNode[][] }) {
  if (!rows.length) return <p className="dashboard-surface p-5 text-sm text-slate-600">No matching records on this page.</p>;
  return (
    <div className="dashboard-table-wrap">
      <table className="w-full text-left text-sm">
        <thead>
          <tr>{headings.map(heading => <th scope="col" key={heading} className="px-4 py-3">{heading}</th>)}</tr>
        </thead>
        <tbody className="divide-y">
          {rows.map(([id, ...cells]) => (
            <tr key={String(id)} className="align-top">
              {cells.map((cell, index) => <td key={headings[index]} className="px-4 py-3">{cell}</td>)}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

export function Pagination({ path, query, page, more }: { path: string; query: Query; page: number; more: boolean }) {
  return (
    <nav aria-label="Record pages" className="flex items-center gap-3 text-xs font-bold text-slate-500">
      {page > 1 && <Link className="rounded-xl border border-slate-200 bg-white px-3 py-2 transition hover:border-orange-300 hover:text-orange-600" href={recordUrl(path, query, { page: String(page - 1) })}>Previous</Link>}
      <span className="rounded-xl bg-slate-100 px-3 py-2">Page {page}</span>
      {more && page < 10000 && <Link className="rounded-xl border border-slate-200 bg-white px-3 py-2 transition hover:border-orange-300 hover:text-orange-600" href={recordUrl(path, query, { page: String(page + 1) })}>Next</Link>}
    </nav>
  );
}
