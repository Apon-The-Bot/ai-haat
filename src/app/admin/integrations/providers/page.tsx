import Link from "next/link";
import { redirect } from "next/navigation";
import { requireAdmin, requireAdminMfa } from "@/lib/auth-guard";
import { pendingProviders, providers, type Provider } from "@/lib/provider-catalog";
import { readCatalog, syncCatalog } from "@/lib/provider-catalog-store";
import { SyncAll } from "./sync-all";

export const dynamic = "force-dynamic";
const pageSize = 50;

async function syncOne(id: string): Promise<"ok" | "failed" | "mfa"> {
  "use server";
  if (typeof id !== "string" || !Object.hasOwn(providers, id)) return "failed";
  const admin = await requireAdminMfa();
  if (!("user" in admin)) return "mfa";
  try {
    return await syncCatalog(id as Provider, admin.user.id) ? "ok" : "failed";
  } catch {
    return "failed";
  }
}

export default async function ProviderProducts({ searchParams }: {
  searchParams: Promise<{ provider?: string; q?: string; page?: string; syncError?: string }>;
}) {
  const auth = await requireAdmin();
  if (!("user" in auth)) redirect("/admin");
  const query = await searchParams;
  const selected = typeof query.provider === "string" && Object.hasOwn(providers, query.provider)
    ? query.provider as Provider : null;
  const term = typeof query.q === "string" ? query.q.trim().slice(0, 100) : "";
  const requestedPage = Number(query.page);
  const page = Number.isSafeInteger(requestedPage) && requestedPage > 0 ? requestedPage : 1;
  const result = selected ? await readCatalog(selected)
    .then(snapshot => ({ ...snapshot, error: null }))
    .catch(() => ({ rows: [], history: [], fetchedAt: undefined, error: "Catalog storage is unavailable." })) : null;
  const matches = result?.rows.filter(row =>
    [row.id, row.name].some(value => value.toLowerCase().includes(term.toLowerCase())),
  ) ?? [];
  const maxPage = Math.max(1, Math.ceil(matches.length / pageSize));
  const currentPage = Math.min(page, maxPage);
  const pageHref = (next: number) => "?" + new URLSearchParams({ provider: selected ?? "", q: term, page: String(next) });

  async function sync(form: FormData) {
    "use server";
    const id = form.get("provider");
    if (typeof id !== "string" || !Object.hasOwn(providers, id)) redirect("/admin/integrations/providers");
    const href = "/admin/integrations/providers?" + new URLSearchParams({ provider: id });
    const admin = await requireAdminMfa();
    if (!("user" in admin)) redirect(href + "&syncError=mfa");
    let failed = false;
    try {
      await syncCatalog(id as Provider, admin.user.id);
    } catch {
      failed = true;
    }
    redirect(failed ? href + "&syncError=storage" : href);
  }

  return (
    <section className="space-y-6">
      <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <span className="inline-flex items-center rounded-full bg-[#FC5C03]/10 px-3 py-1 text-xs font-bold uppercase tracking-wider text-[#FC5C03]">
              Integrations
            </span>
            <h1 className="mt-2 text-2xl font-black tracking-tight text-slate-900">Provider Products</h1>
            <p className="mt-1 text-sm text-slate-500">
              Saved provider costs. USD prices are converted at ৳130 per USD.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2.5">
            <SyncAll ids={Object.keys(providers)} sync={syncOne} />
            {selected && (
              <form action={sync}>
                <input type="hidden" name="provider" value={selected} />
                <button className="rounded-xl bg-[#FC5C03] px-4 py-2.5 text-sm font-bold text-white shadow-sm transition-colors hover:bg-[#e05202]">
                  Sync provider
                </button>
              </form>
            )}
          </div>
        </div>

        <form className="mt-5 flex flex-wrap items-center gap-3 border-t border-slate-100 pt-5">
          <select
            aria-label="Provider"
            name="provider"
            defaultValue={selected ?? ""}
            className="rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-sm font-medium text-slate-800 outline-none transition-colors focus:border-[#FC5C03] focus:bg-white"
          >
            <option value="">Select provider</option>
            {Object.entries(providers).map(([id, name]) => (
              <option key={id} value={id}>@{name}</option>
            ))}
          </select>
          <input
            aria-label="Search products"
            name="q"
            placeholder="Product name or ID"
            defaultValue={term}
            className="min-w-[220px] flex-1 rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-sm text-slate-800 outline-none transition-colors focus:border-[#FC5C03] focus:bg-white"
          />
          <button className="rounded-xl bg-slate-900 px-5 py-2.5 text-sm font-bold text-white shadow-sm transition-colors hover:bg-slate-800">
            View products
          </button>
        </form>
      </div>

      {query.syncError === "mfa" && (
        <div role="alert" className="rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm font-semibold text-amber-800">
          Verify admin two-factor authentication before syncing.
        </div>
      )}
      {query.syncError === "storage" && (
        <div role="alert" className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm font-semibold text-red-700">
          Catalog storage is unavailable.
        </div>
      )}
      {result?.error && (
        <div role="alert" className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm font-semibold text-red-700">
          {result.error}
        </div>
      )}

      {result && !result.error && (
        <>
          <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-slate-200 bg-white px-5 py-3.5 text-sm text-slate-600 shadow-sm">
            {result.fetchedAt ? (
              <span>
                <strong className="font-bold text-slate-900">{matches.length}</strong> matching products ·{" "}
                <strong className="font-bold text-slate-900">{result.rows.length}</strong> saved · Last successful fetch{" "}
                <span className="font-mono text-xs text-slate-500">{result.fetchedAt.toISOString()}</span>
              </span>
            ) : (
              <span className="font-medium text-amber-700">No successful sync yet.</span>
            )}
          </div>

          {result.history.length > 0 && (
            <details className="rounded-2xl border border-slate-200 bg-white p-4 text-sm shadow-sm">
              <summary className="cursor-pointer font-bold text-slate-800">Recent sync history</summary>
              <ul className="mt-3 space-y-2 border-t border-slate-100 pt-3">
                {result.history.map(run => (
                  <li key={run.id} className="flex flex-wrap items-center gap-2 text-xs text-slate-600">
                    <span className="font-mono text-slate-500">{run.startedAt.toISOString()}</span>
                    <span className={`rounded-full px-2 py-0.5 font-bold uppercase ${run.status === "SUCCESS" ? "bg-emerald-100 text-emerald-700" : "bg-red-100 text-red-700"}`}>
                      {run.status}
                    </span>
                    {run.productCount !== null && <span className="font-semibold text-slate-700">{run.productCount} products</span>}
                    {run.error && <span className="text-red-600">· {run.error}</span>}
                  </li>
                ))}
              </ul>
            </details>
          )}

          {matches.length > 0 && (
            <div className="overflow-x-auto rounded-2xl border border-slate-200 bg-white shadow-sm">
              <table className="w-full text-left text-sm">
                <thead className="border-b border-slate-200 bg-slate-50/80 text-xs font-bold uppercase tracking-wider text-slate-500">
                  <tr>
                    {["Product", "ID", "Original price", "BDT price", "Availability"].map(label => (
                      <th key={label} className="whitespace-nowrap px-4 py-3.5">{label}</th>
                    ))}
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {matches.slice((currentPage - 1) * pageSize, currentPage * pageSize).map((row, index) => (
                    <tr key={row.id + ":" + index} className="align-top transition-colors hover:bg-slate-50/60">
                      <td className="min-w-56 px-4 py-3.5 font-medium text-slate-900">
                        {row.description ? (
                          <details>
                            <summary className="cursor-pointer hover:text-[#FC5C03]">{row.name}</summary>
                            <p className="mt-2 whitespace-pre-wrap text-xs text-slate-600">{row.description}</p>
                          </details>
                        ) : (
                          row.name
                        )}
                      </td>
                      <td className="px-4 py-3.5 font-mono text-xs text-slate-500">{row.id}</td>
                      <td className="whitespace-nowrap px-4 py-3.5 text-slate-700">
                        {row.original === null ? "Unavailable" : row.original + " " + (row.currency ?? "(unknown currency)")}
                        {row.tiers.map(tier => (
                          <div key={tier.label} className="text-xs text-slate-500">{tier.label}: {tier.original}</div>
                        ))}
                      </td>
                      <td className="px-4 py-3.5 font-bold text-slate-900">
                        {row.bdt === null ? "Conversion unavailable" : "৳" + row.bdt}
                      </td>
                      <td className="px-4 py-3.5">
                        <span className="inline-flex rounded-full bg-slate-100 px-2.5 py-0.5 text-xs font-bold text-slate-700">
                          {row.availability}
                        </span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}

          {maxPage > 1 && (
            <nav aria-label="Product pages" className="flex items-center justify-between rounded-2xl border border-slate-200 bg-white px-5 py-3 text-sm shadow-sm">
              <div>
                {currentPage > 1 && (
                  <Link prefetch={false} href={pageHref(currentPage - 1)} className="font-bold text-[#FC5C03] hover:underline">
                    ← Previous
                  </Link>
                )}
              </div>
              <span className="font-semibold text-slate-600">Page {currentPage} of {maxPage}</span>
              <div>
                {currentPage < maxPage && (
                  <Link prefetch={false} href={pageHref(currentPage + 1)} className="font-bold text-[#FC5C03] hover:underline">
                    Next →
                  </Link>
                )}
              </div>
            </nav>
          )}
        </>
      )}

      {Object.keys(pendingProviders).length > 0 && (
        <details className="rounded-2xl border border-slate-200 bg-white p-4 text-sm shadow-sm">
          <summary className="cursor-pointer font-bold text-slate-800">
            {Object.keys(pendingProviders).length} providers pending verification
          </summary>
          <ul className="mt-3 space-y-2 border-t border-slate-100 pt-3">
            {Object.entries(pendingProviders).map(([name, reason]) => (
              <li key={name} className="text-xs text-slate-600">
                <strong className="text-slate-900">@{name}</strong> · {reason}
              </li>
            ))}
          </ul>
        </details>
      )}
    </section>
  );
}
