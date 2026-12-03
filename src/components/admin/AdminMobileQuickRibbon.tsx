"use client";

import React, { useEffect, useRef } from "react";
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
  const scrollerRef = useRef<HTMLElement>(null);

  // Bring the current section's chip into view, e.g. "Settings" is off-screen on phones.
  useEffect(() => {
    const active = scrollerRef.current?.querySelector<HTMLElement>('[aria-current="page"]');
    active?.scrollIntoView({ block: "nearest", inline: "center" });
  }, [activeHref]);

  return (
    <nav
      ref={scrollerRef}
      aria-label="Admin quick links"
      // Sticks under the 64px admin topbar so quick links stay reachable on long pages.
      className="lg:hidden sticky top-16 z-30 bg-white/95 backdrop-blur-md border-b border-slate-200 px-3 py-1.5 flex items-center gap-1.5 overflow-x-auto overscroll-x-contain scroll-px-3 scrollbar-none"
    >
      {quickLinks.map((quick) => {
        const isActive = activeHref === quick.href;
        return (
          <Link
            key={quick.href}
            href={quick.href}
            aria-current={isActive ? "page" : undefined}
            className={`min-h-[40px] px-3.5 rounded-xl text-xs font-bold whitespace-nowrap flex items-center shrink-0 transition-colors active:scale-[0.97] ${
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
        className="min-h-[40px] px-3.5 rounded-xl text-xs font-bold whitespace-nowrap bg-slate-900 text-white flex items-center gap-1 shrink-0 cursor-pointer active:scale-[0.97]"
      >
        <span>All Menu</span>
      </button>
    </nav>
  );
}
