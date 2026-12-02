import { attributionLabel } from "@/lib/analytics/order-attribution-view";

/** Compact source/campaign pill for order rows. Shows "direct" when there is no UTM source. */
export default function OrderAttributionBadge({
  utmSource,
  utmCampaign,
}: {
  utmSource?: string | null;
  utmCampaign?: string | null;
}) {
  const label = attributionLabel(utmSource, utmCampaign);
  const direct = label === "direct";
  return (
    <span
      title={direct ? "No campaign tracked" : `Traffic source: ${label}`}
      className={`inline-flex max-w-[180px] items-center truncate rounded-full border px-2 py-0.5 text-[10px] font-semibold ${
        direct ? "border-slate-200 bg-slate-50 text-slate-500" : "border-violet-200 bg-violet-50 text-violet-700"
      }`}
    >
      {label}
    </span>
  );
}
