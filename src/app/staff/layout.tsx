import Link from "next/link";
import type { Metadata } from "next";
import type { ReactNode } from "react";
import { Logo } from "@/components/Logo";
import { LayoutDashboard, Store } from "lucide-react";

export const metadata: Metadata = {
  title: "Staff Workspace | AI Haat",
  robots: {
    index: false,
    follow: false,
    googleBot: { index: false, follow: false },
  },
};

export const dynamic = "force-dynamic";

export default function StaffLayout({ children }: { children: ReactNode }) {
  return (
    <div className="min-h-screen bg-[#F8FAFC] text-slate-900">
      <header className="sticky top-0 z-30 border-b border-slate-200 bg-white/95 backdrop-blur-sm">
        <div className="mx-auto flex h-16 max-w-6xl items-center justify-between gap-4 px-4 sm:px-6">
          <div className="flex items-center gap-3">
            <Link href="/staff" className="flex items-center gap-2.5">
              <Logo size="sm" />
            </Link>
            <span className="inline-flex items-center rounded-full border border-[#FFD9C2] bg-[#FFF2E8] px-2.5 py-0.5 text-[10px] font-black uppercase tracking-wider text-[#FC5C03]">
              Staff Workspace
            </span>
          </div>
          <nav className="flex items-center gap-2">
            <Link
              href="/staff"
              className="rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-xs font-bold text-slate-700 transition hover:border-[#FC5C03] hover:text-[#FC5C03]"
            >
              All Tools
            </Link>
            <Link
              href="/dashboard"
              className="hidden sm:inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-xs font-bold text-slate-700 transition hover:border-[#FC5C03] hover:text-[#FC5C03]"
            >
              <LayoutDashboard className="h-3.5 w-3.5" />
              Customer Hub
            </Link>
            <Link
              href="/"
              className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-xs font-bold text-slate-700 transition hover:border-[#FC5C03] hover:text-[#FC5C03]"
            >
              <Store className="h-3.5 w-3.5" />
              Storefront
            </Link>
          </nav>
        </div>
      </header>
      <main className="mx-auto max-w-6xl space-y-6 px-4 py-6 sm:px-6 sm:py-8">
        {children}
      </main>
    </div>
  );
}
