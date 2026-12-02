"use client";

import React from "react";
import Link from "next/link";

interface Props {
  activeHref: string | null;
  onOpenMenu: () => void;
}

const quickLinks = [
  { label: "Overview", href: "/admin" },
  { label: "Orders", href: "/admin/orders" },
  { label: "Products", href: "/admin/products" },
  { label: "Inventory", href: "/admin/inventory" },
  { label: "Support", href: "/admin/support" },
  { label: "Users", href: "/admin/users" },
  { label: "Suppliers", href: "/admin/suppliers" },
  { label: "WhatsApp", href: "/admin/whatsapp" },
  { label: "Settings", href: "/admin/settings" },
];

export function AdminMobileQuickRibbon({ activeHref, onOpenMenu }: Props) {
  return (
    <nav
      aria-label="Admin quick links"
      className="lg:hidden bg-white border-b border-slate-200 px-3 py-2 flex items-center gap-1.5 overflow-x-auto scrollbar-none"
    >
      {quickLinks.map((quick) => {
        const isActive = activeHref === quick.href;
        return (
          <Link
            key={quick.href}
            href={quick.href}
            className={`min-h-[38px] px-3 py-1.5 rounded-xl text-xs font-bold whitespace-nowrap flex items-center transition-colors ${
              isActive
                ? "bg-[#FC5C03] text-white shadow-2xs"
                : "bg-slate-100 text-slate-700 hover:bg-slate-200"
            }`}
          >
            {quick.label}
          </Link>
        );
      })}
      <button
        type="button"
        onClick={onOpenMenu}
        className="min-h-[38px] px-3 py-1.5 rounded-xl text-xs font-bold whitespace-nowrap bg-slate-900 text-white flex items-center gap-1 shrink-0 cursor-pointer"
      >
        <span>All Menu</span>
      </button>
    </nav>
  );
}
