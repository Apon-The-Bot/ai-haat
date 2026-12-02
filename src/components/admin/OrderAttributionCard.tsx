import { ga4PurchaseStatus, readTouches, type TouchView } from "@/lib/analytics/order-attribution-view";

interface Props {
  attributionData: unknown;
  fbclid?: string | null;
  gclid?: string | null;
  ga4PurchaseSentAt?: string | Date | null;
}

function TouchColumn({ title, touch }: { title: string; touch: TouchView | null }) {
  const rows: Array<[string, string | undefined]> = [
    ["Source", touch?.utmSource],
    ["Medium", touch?.utmMedium],
    ["Campaign", touch?.utmCampaign],
    ["Landing page", touch?.landingPage],
    ["External referrer", touch?.referrer],
  ];
  return (
    <div className="space-y-1.5">
      <p className="text-[11px] font-bold uppercase tracking-wide text-slate-500">{title}</p>
      {rows.map(([k, v]) => (
        <div key={k} className="flex justify-between gap-2 text-xs">
          <span className="text-slate-500">{k}</span>
          <span className="break-all text-right font-medium text-slate-800">{v || "—"}</span>
        </div>
      ))}
    </div>
  );
}

/** Traffic Attribution card for the order detail view: first-touch, last-touch, click IDs and GA4 status. */
export default function OrderAttributionCard({ attributionData, fbclid, gclid, ga4PurchaseSentAt }: Props) {
  const { firstTouch, lastTouch } = readTouches(attributionData);
  const ga4 = ga4PurchaseStatus(ga4PurchaseSentAt);
  const hasAny = !!(firstTouch || lastTouch || fbclid || gclid);
  return (
    <section className="rounded-2xl border border-slate-200 bg-white p-4 space-y-3">
      <div className="flex items-center justify-between">
        <h3 className="text-sm font-bold text-slate-800">Traffic Attribution</h3>
        <span className={`rounded-full px-2 py-0.5 text-[10px] font-bold ${ga4.sent ? "bg-emerald-100 text-emerald-800" : "bg-slate-100 text-slate-600"}`}>
          GA4 server purchase: {ga4.sent ? "Sent" : "Not sent"}
        </span>
      </div>
      {!hasAny ? (
        <p className="text-xs text-slate-500">এই অর্ডারের জন্য কোনো ট্রাফিক ডেটা নেই (direct)।</p>
      ) : (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          <TouchColumn title="First touch" touch={firstTouch} />
          <TouchColumn title="Last touch" touch={lastTouch} />
        </div>
      )}
      <div className="flex flex-wrap gap-2">
        {fbclid && <span className="rounded-full bg-blue-50 px-2 py-0.5 text-[10px] font-semibold text-blue-700">fbclid</span>}
        {gclid && <span className="rounded-full bg-amber-50 px-2 py-0.5 text-[10px] font-semibold text-amber-700">gclid</span>}
      </div>
      <p className="text-[11px] text-slate-500">{ga4.label}</p>
    </section>
  );
}
