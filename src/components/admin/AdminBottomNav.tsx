"use client";

import React from "react";
import Link from "next/link";
import { LayoutGrid, ShoppingBag, LifeBuoy, Package, MoreHorizontal } from "lucide-react";

interface AdminBottomNavProps {
  activeHref: string | null;
  onOpenMenu: () => void;
}

/** Full-admin mobile bar: the four daily-operations areas, plus the full menu. */
const TABS = [
  { label: "Overview", href: "/admin", icon: LayoutGrid },
  { label: "Orders", href: "/admin/orders", icon: ShoppingBag },
  { label: "Support", href: "/admin/support", icon: LifeBuoy },
  { label: "Products", href: "/admin/products", icon: Package },
];

export function AdminBottomNav({ activeHref, onOpenMenu }: AdminBottomNavProps) {
  return (
    <nav
      aria-label="Admin navigation"
      className="lg:hidden fixed inset-x-0 bottom-0 z-40 border-t border-slate-200 bg-white/95 backdrop-blur-md"
      style={{ paddingBottom: "max(6px, env(safe-area-inset-bottom, 0px))" }}
    >
      <ul className="mx-auto flex max-w-md items-stretch justify-between px-2 pt-1.5">
        {TABS.map((tab) => {
          const active = activeHref === tab.href;
          const Icon = tab.icon;
          return (
            <li key={tab.href} className="flex-1">
              <Link
                href={tab.href}
                aria-current={active ? "page" : undefined}
                className={`flex min-h-[56px] flex-col items-center justify-center gap-1 rounded-xl text-[11px] font-bold transition-colors active:scale-[0.97] ${
                  active ? "text-[#FC5C03]" : "text-slate-500"
                }`}
              >
                <Icon className="h-6 w-6" strokeWidth={active ? 2.4 : 2} />
                <span>{tab.label}</span>
              </Link>
            </li>
          );
        })}
        <li className="flex-1">
          <button
            type="button"
            onClick={onOpenMenu}
            className="flex min-h-[56px] w-full flex-col items-center justify-center gap-1 rounded-xl text-[11px] font-bold text-slate-500 active:scale-[0.97]"
          >
            <MoreHorizontal className="h-6 w-6" />
            <span>All menu</span>
          </button>
        </li>
      </ul>
    </nav>
  );
}
