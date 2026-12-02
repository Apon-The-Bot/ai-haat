import type { Metadata } from "next";
import { Logo } from "@/components/Logo";
import { WalletPaymentStatus } from "./wallet-payment-status";

export const metadata: Metadata = {
  title: "EPS Payment | AI Haat",
  robots: { index: false, follow: false },
};

export default async function EpsWalletReturnPage({
  searchParams,
}: {
  searchParams: Promise<{ merchantTransactionId?: string | string[] }>;
}) {
  const { merchantTransactionId: raw } = await searchParams;
  const merchantTransactionId = Array.isArray(raw)
    ? raw.every((value) => value === raw[0]) ? raw[0] : undefined
    : raw;

  return (
    <main className="min-h-[80vh] flex items-center justify-center bg-[#F8FAFC] px-4 py-12">
      <div className="w-full max-w-md rounded-2xl border border-[#E8E8EE] bg-white p-7 sm:p-8 shadow-2xs space-y-6 text-center">
        <div className="flex justify-center"><Logo size="md" /></div>
        <div className="space-y-1">
          <span className="inline-flex items-center rounded-full border border-[#FFD9C2] bg-[#FFF2E8] px-3 py-1 text-[11px] font-black uppercase tracking-wider text-[#FC5C03]">
            Payment Verification
          </span>
          <h1 className="text-2xl font-black text-[#1A1D26] pt-2">EPS পেমেন্ট স্ট্যাটাস</h1>
        </div>
        <WalletPaymentStatus key={merchantTransactionId} reference={merchantTransactionId} />
      </div>
    </main>
  );
}
