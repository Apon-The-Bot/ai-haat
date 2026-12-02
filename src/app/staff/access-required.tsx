import Link from "next/link";
import { ShieldAlert, ShieldCheck, KeyRound, LogIn } from "lucide-react";

export function StaffAccessRequired({ path }: { path: string }) {
  return (
    <section className="mx-auto max-w-lg py-10">
      <div className="dashboard-surface p-7 sm:p-8 text-center space-y-5">
        <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl border border-[#FFD9C2] bg-[#FFF2E8] text-[#FC5C03]">
          <ShieldAlert className="h-7 w-7" />
        </div>
        <div className="space-y-1.5">
          <h1 className="text-xl font-black text-slate-900">Staff Permission &amp; MFA Required</h1>
          <p className="text-sm text-slate-600">
            এই ওয়ার্কস্পেস ব্যবহার করতে আপনার স্টাফ রোল এবং সক্রিয় টু-ফ্যাক্টর (MFA) ভেরিফিকেশন প্রয়োজন।
          </p>
        </div>
        <div className="flex flex-wrap justify-center gap-2.5 pt-1">
          <Link
            href={`/auth/verify?callbackUrl=${encodeURIComponent(path)}`}
            className="inline-flex items-center gap-1.5 rounded-xl bg-[#FC5C03] hover:bg-[#EC4001] px-4 py-2.5 text-xs font-bold text-white shadow-xs transition"
          >
            <ShieldCheck className="h-4 w-4" />
            Verify MFA
          </Link>
          <Link
            href="/dashboard/security"
            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-xs font-bold text-slate-700 transition hover:border-[#FC5C03] hover:text-[#FC5C03]"
          >
            <KeyRound className="h-4 w-4" />
            Set up MFA
          </Link>
          <Link
            href={`/login?callbackUrl=${encodeURIComponent(path)}`}
            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-xs font-bold text-slate-700 transition hover:border-slate-300"
          >
            <LogIn className="h-4 w-4" />
            Sign in
          </Link>
        </div>
      </div>
    </section>
  );
}
