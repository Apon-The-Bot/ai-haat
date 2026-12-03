"use client";

import React, { useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Menu, X, LayoutGrid, LifeBuoy, Truck, Wallet, ScrollText, LayoutDashboard, Store } from "lucide-react";
import type { StaffRole } from "@/lib/staff-roles";

const TOOL_BY_ROLE: Record<StaffRole, { label: string; href: string; icon: typeof LifeBuoy }> = {
  SUPPORT: { label: "Support tickets", href: "/staff/support", icon: LifeBuoy },
  FULFILLMENT: { label: "Fulfilment queue", href: "/staff/fulfillment", icon: Truck },
  FINANCE: { label: "Finance & payouts", href: "/staff/finance", icon: Wallet },
  AUDITOR: { label: "Audit log", href: "/staff/audit", icon: ScrollText },
};

/** Mobile hamburger for the staff workspace: this person's tools only, plus the two exits. */
export function StaffMenuSheet({ tools }: { tools: StaffRole[] }) {
  const [open, setOpen] = useState(false);
  const pathname = usePathname();
  const close = () => setOpen(false);

  const items = [
    { label: "All tools", href: "/staff", icon: LayoutGrid },
    ...tools.map((role) => TOOL_BY_ROLE[role]),
  ];
  const exits = [
    { label: "Customer hub", href: "/dashboard", icon: LayoutDashboard },
    { label: "Storefront", href: "/", icon: Store },
  ];

  return (
    <div className="md:hidden">
      <button
        type="button"
        onClick={() => setOpen(true)}
        aria-label="Open staff menu"
        aria-expanded={open}
        className="flex h-11 w-11 items-center justify-center rounded-xl border border-slate-200 bg-white text-slate-700"
      >
        <Menu className="h-5 w-5" />
      </button>

      {open && (
        <div role="dialog" aria-modal="true" aria-label="Staff menu" className="fixed inset-0 z-[60] flex">
          <button type="button" aria-label="Close menu" onClick={close} className="absolute inset-0 bg-slate-900/40" />
          <aside className="relative flex h-full w-[82%] max-w-xs flex-col bg-white shadow-2xl">
            <div className="flex items-center justify-between border-b border-slate-200 px-4 py-3">
              <p className="text-sm font-black text-slate-900">Staff menu</p>
              <button type="button" onClick={close} aria-label="Close menu" className="flex h-10 w-10 items-center justify-center rounded-xl text-slate-500">
                <X className="h-5 w-5" />
              </button>
            </div>
            <nav className="flex-1 overflow-y-auto p-3" aria-label="Staff tools">
              <p className="px-2 pb-1 pt-2 text-[10px] font-black uppercase tracking-wider text-slate-400">Your tools</p>
              <ul className="space-y-1">
                {items.map((item) => {
                  const Icon = item.icon;
                  const active = pathname === item.href;
                  return (
                    <li key={item.href}>
                      <Link
                        href={item.href}
                        onClick={close}
                        aria-current={active ? "page" : undefined}
                        className={`flex min-h-[46px] items-center gap-3 rounded-xl px-3 text-sm font-bold ${
                          active ? "bg-[#FFF2E8] text-[#FC5C03]" : "text-slate-700 hover:bg-slate-50"
                        }`}
                      >
                        <Icon className="h-4 w-4" />
                        {item.label}
                      </Link>
                    </li>
                  );
                })}
              </ul>
              <p className="px-2 pb-1 pt-5 text-[10px] font-black uppercase tracking-wider text-slate-400">Switch to</p>
              <ul className="space-y-1">
                {exits.map((item) => {
                  const Icon = item.icon;
                  return (
                    <li key={item.href}>
                      <Link href={item.href} onClick={close} className="flex min-h-[46px] items-center gap-3 rounded-xl px-3 text-sm font-bold text-slate-600 hover:bg-slate-50">
                        <Icon className="h-4 w-4" />
                        {item.label}
                      </Link>
                    </li>
                  );
                })}
              </ul>
            </nav>
          </aside>
        </div>
      )}
    </div>
  );
}
