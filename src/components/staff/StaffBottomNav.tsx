import React from "react";
import Link from "next/link";
import { LayoutGrid, LifeBuoy, Truck, Wallet, ScrollText } from "lucide-react";
import type { StaffRole } from "@/lib/staff-roles";

/** Only the tools this person's grants allow. Full admins get every tool. */
const TOOL_BY_ROLE: Record<StaffRole, { label: string; href: string; icon: typeof LifeBuoy }> = {
  SUPPORT: { label: "Support", href: "/staff/support", icon: LifeBuoy },
  FULFILLMENT: { label: "Fulfil", href: "/staff/fulfillment", icon: Truck },
  FINANCE: { label: "Finance", href: "/staff/finance", icon: Wallet },
  AUDITOR: { label: "Audit", href: "/staff/audit", icon: ScrollText },
};

export function StaffBottomNav({ tools }: { tools: StaffRole[] }) {
  const items = [
    { label: "All tools", href: "/staff", icon: LayoutGrid },
    ...tools.map((role) => TOOL_BY_ROLE[role]),
  ];
  return (
    <nav
      aria-label="Staff navigation"
      className="md:hidden fixed inset-x-0 bottom-0 z-40 border-t border-slate-200 bg-white/95 backdrop-blur-md"
      style={{ paddingBottom: "max(6px, env(safe-area-inset-bottom, 0px))" }}
    >
      <ul className="mx-auto flex max-w-md items-stretch justify-around px-2 pt-1.5">
        {items.map((item) => {
          const Icon = item.icon;
          return (
            <li key={item.href} className="flex-1">
              <Link
                href={item.href}
                className="flex min-h-[56px] flex-col items-center justify-center gap-1 rounded-xl text-[11px] font-bold text-slate-500 active:scale-[0.97] hover:text-[#FC5C03]"
              >
                <Icon className="h-6 w-6" />
                <span>{item.label}</span>
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
