"use client";

import { useRef, useState } from "react";
import { useToast } from "@/context/ToastContext";

interface VerifyResponse {
  success?: boolean;
  found?: boolean;
  confirmed?: boolean;
  paymentStatus?: string | null;
  message?: string;
  error?: string;
}

/**
 * Compact "Verify Payment" action for pending orders. Asks the gateway live through the
 * idempotent server path. A ref guards against double clicks in the same tick.
 */
export default function VerifyPaymentButton({
  orderId,
  onResolved,
}: {
  orderId: string;
  onResolved: () => void;
}) {
  const { showToast } = useToast();
  const [loading, setLoading] = useState(false);
  const inFlight = useRef(false);

  const run = async (event: React.MouseEvent) => {
    event.stopPropagation();
    if (inFlight.current) return;
    inFlight.current = true;
    setLoading(true);
    try {
      const res = await fetch(`/api/admin/orders/${encodeURIComponent(orderId)}/verify-payment`, {
        method: "POST",
        cache: "no-store",
      });
      const data = (await res.json().catch(() => ({}))) as VerifyResponse;
      if (!res.ok || data.success === false) {
        showToast(data.error || data.message || "Verification failed", "error");
        return;
      }
      if (data.confirmed) {
        showToast("গেটওয়ে পেমেন্ট নিশ্চিত করেছে — অর্ডার VERIFIED হয়েছে", "success");
        onResolved();
      } else if (data.paymentStatus === "VERIFIED") {
        showToast("অর্ডারটি ইতিমধ্যে পেইড", "success");
        onResolved();
      } else {
        showToast(data.message || "এখনো পেন্ডিং — গেটওয়ে পেমেন্ট নিশ্চিত করেনি", "info");
      }
    } catch {
      showToast("নেটওয়ার্ক সমস্যা — আবার চেষ্টা করুন", "error");
    } finally {
      inFlight.current = false;
      setLoading(false);
    }
  };

  return (
    <button
      type="button"
      onClick={run}
      disabled={loading}
      className="inline-flex items-center gap-1 rounded-full border border-violet-200 bg-violet-50 px-2 py-0.5 text-[10px] font-bold text-violet-700 disabled:opacity-60"
    >
      {loading && <span className="h-2.5 w-2.5 animate-spin rounded-full border-2 border-violet-600 border-t-transparent" aria-hidden />}
      Verify Payment
    </button>
  );
}
