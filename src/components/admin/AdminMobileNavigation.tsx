"use client";

import React, { useMemo, useState } from "react";
import Link from "next/link";
import type { Dispatch, SetStateAction } from "react";
import {
  ChevronDown,
  ChevronUp,
  ExternalLink,
  LogOut,
  Search,
  Store,
  X,
} from "@/components/animated-icons/lucide";
import { Logo } from "@/components/Logo";
import { UserAvatar } from "@/components/admin/UserAvatar";
import { Tooltip } from "@/components/ui/Tooltip";
import { adminNavigation as navigation, getActiveAdminHref } from "./admin-navigation";

type Props = {
  pathname: string | null;
  unreadCount: number;
  expandedGroups: Record<string, boolean>;
  setExpandedGroups: Dispatch<SetStateAction<Record<string, boolean>>>;
  setIsMobileMenuOpen: Dispatch<SetStateAction<boolean>>;
  logout: () => void;
  user?: { name?: string | null; email?: string | null; avatar?: string | null } | null;
  favorites?: string[];
  hiddenItems?: string[];
  onOpenSearch?: () => void;
};

export function AdminMobileNavigation({
  pathname,
  unreadCount,
  expandedGroups,
  setExpandedGroups,
  setIsMobileMenuOpen,
  logout,
  user,
  favorites = [],
  hiddenItems = [],
  onOpenSearch,
}: Props) {
  const [filterQuery, setFilterQuery] = useState("");
  const activeHref = getActiveAdminHref(pathname);
  const query = filterQuery.trim().toLowerCase();

  const visibleGroups = useMemo(
    () =>
      navigation
        .map((group) => ({
          ...group,
          items: group.items.filter(
            (item) =>
              !hiddenItems.includes(item.href) &&
              (!query ||
                item.name.toLowerCase().includes(query) ||
                group.group.toLowerCase().includes(query))
          ),
        }))
        .filter((group) => group.items.length > 0),
    [hiddenItems, query]
  );

  const favoriteItems = useMemo(
    () =>
      navigation.flatMap((group) =>
        group.items.filter(
          (item) => favorites.includes(item.href) && !hiddenItems.includes(item.href)
        )
      ),
    [favorites, hiddenItems]
  );

  return (
    <div
      className="lg:hidden fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex animate-in fade-in duration-150"
      onClick={() => setIsMobileMenuOpen(false)}
      role="dialog"
      aria-modal="true"
      aria-label="Admin Mobile Navigation"
    >
      <div
        className="w-[88%] max-w-xs bg-white h-full flex flex-col justify-between shadow-2xl overflow-hidden animate-in slide-in-from-left duration-200"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Sticky Drawer Header */}
        <div className="px-4 py-3 border-b border-slate-200 flex items-center justify-between gap-2 shrink-0 bg-white">
          <Logo size="sm" showSubtitle={false} className="[&>div:last-child>div]:text-xl" />
          <Tooltip content="Close the navigation menu">
            <button
              type="button"
              onClick={() => setIsMobileMenuOpen(false)}
              aria-label="Close navigation menu"
              className="w-11 h-11 min-w-[44px] min-h-[44px] flex items-center justify-center rounded-xl text-slate-500 hover:text-black hover:bg-slate-100 cursor-pointer"
            >
              <X className="w-5 h-5" />
            </button>
          </Tooltip>
        </div>

        {/* Scrollable Content */}
        <div className="flex-1 overflow-y-auto px-3 py-3 space-y-4 overscroll-contain">
          {/* Admin Identity + Quick Switcher */}
          <div className="p-3 bg-slate-50 rounded-2xl border border-slate-200/80 space-y-2.5">
            {user && (
              <div className="flex items-center gap-2.5">
                <UserAvatar name={user.name} email={user.email} image={user.avatar} size="sm" />
                <div className="min-w-0 flex-1">
                  <p className="text-xs font-black text-slate-900 truncate">{user.name || "Administrator"}</p>
                  <p className="text-[11px] font-mono text-slate-500 truncate">{user.email || ""}</p>
                </div>
              </div>
            )}

            <div className="grid grid-cols-3 gap-1.5">
              <button
                type="button"
                onClick={() => {
                  setIsMobileMenuOpen(false);
                  onOpenSearch?.();
                }}
                className="min-h-[42px] px-2 rounded-xl bg-white border border-slate-200 hover:border-[#FC5C03]/40 text-slate-700 text-[11px] font-bold flex flex-col items-center justify-center gap-0.5 cursor-pointer"
              >
                <Search className="w-3.5 h-3.5 text-[#FC5C03]" />
                <span>Search</span>
              </button>
              <Link
                href="/dashboard"
                onClick={() => setIsMobileMenuOpen(false)}
                className="min-h-[42px] px-2 rounded-xl bg-white border border-slate-200 hover:border-blue-300 text-slate-700 text-[11px] font-bold flex flex-col items-center justify-center gap-0.5"
              >
                <ExternalLink className="w-3.5 h-3.5 text-blue-600" />
                <span>Customer</span>
              </Link>
              <Link
                href="/"
                target="_blank"
                onClick={() => setIsMobileMenuOpen(false)}
                className="min-h-[42px] px-2 rounded-xl bg-white border border-slate-200 hover:border-orange-300 text-slate-700 text-[11px] font-bold flex flex-col items-center justify-center gap-0.5"
              >
                <Store className="w-3.5 h-3.5 text-[#FC5C03]" />
                <span>Store</span>
              </Link>
            </div>
          </div>

          {/* Instant Filter Input */}
          <div className="relative">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={filterQuery}
              onChange={(e) => setFilterQuery(e.target.value)}
              placeholder="Filter admin tools..."
              className="w-full pl-9 pr-8 py-2 min-h-[42px] bg-slate-50 border border-slate-200 rounded-xl text-xs text-slate-900 placeholder:text-slate-400 focus:outline-none focus:border-[#FC5C03] focus:bg-white"
            />
            {filterQuery && (
              <button
                type="button"
                onClick={() => setFilterQuery("")}
                aria-label="Clear filter"
                className="absolute right-1.5 top-1/2 -translate-y-1/2 w-8 h-8 flex items-center justify-center text-slate-400 hover:text-slate-700 cursor-pointer"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            )}
          </div>

          {/* Pinned Favorites */}
          {!query && favoriteItems.length > 0 && (
            <div className="space-y-1">
              <div className="px-3 py-1 text-[10px] font-bold uppercase tracking-wider text-orange-500">
                Quick Access
              </div>
              {favoriteItems.map((item) => {
                const Icon = item.icon;
                const isActive = activeHref === item.href;
                return (
                  <Link
                    key={`mob-fav-${item.href}`}
                    href={item.href}
                    onClick={() => setIsMobileMenuOpen(false)}
                    className={`flex items-center gap-2.5 px-3 py-2.5 min-h-[44px] rounded-xl text-xs font-bold transition-colors ${
                      isActive ? "bg-[#FFF2E8] text-[#FC5C03]" : "text-slate-700 hover:bg-slate-50"
                    }`}
                  >
                    <Icon className="h-4 w-4 text-[#FC5C03] shrink-0" />
                    <span className="truncate">{item.name}</span>
                  </Link>
                );
              })}
            </div>
          )}

          {/* Navigation Groups */}
          {visibleGroups.map((group) => {
            const isExpanded = Boolean(query) || expandedGroups[group.group] !== false;

            return (
              <div key={group.group} className="space-y-1">
                <button
                  type="button"
                  onClick={() =>
                    setExpandedGroups((prev) => ({ ...prev, [group.group]: !(prev[group.group] !== false) }))
                  }
                  className="w-full flex items-center justify-between px-3 py-2 cursor-pointer rounded-xl hover:bg-slate-50 transition-colors min-h-[44px]"
                >
                  <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">
                    {group.group}
                  </span>
                  {isExpanded ? (
                    <ChevronUp className="w-3.5 h-3.5 text-slate-400" />
                  ) : (
                    <ChevronDown className="w-3.5 h-3.5 text-slate-400" />
                  )}
                </button>

                {isExpanded && (
                  <div className="space-y-0.5">
                    {group.items.map((item) => {
                      const Icon = item.icon;
                      const isActive = activeHref === item.href;
                      const showBadge = (item.name === "Orders" || item.name === "Support Queue") && unreadCount > 0;

                      return (
                        <Link
                          key={item.name}
                          href={item.href}
                          onClick={() => setIsMobileMenuOpen(false)}
                          className={`relative flex items-center justify-between px-3 py-2.5 min-h-[44px] rounded-xl text-xs font-bold transition-all ${
                            isActive
                              ? "bg-[#FFF2E8] text-[#FC5C03]"
                              : "text-slate-600 hover:text-black hover:bg-slate-50"
                          }`}
                        >
                          <div className="flex items-center gap-2.5 min-w-0">
                            <Icon className={`h-4 w-4 shrink-0 ${isActive ? "text-[#FC5C03]" : "text-slate-400"}`} />
                            <span className="truncate">{item.name}</span>
                          </div>
                          {showBadge && (
                            <span className="w-5 h-5 bg-[#FC5C03] text-white text-[10px] font-black rounded-full flex items-center justify-center shrink-0">
                              {unreadCount > 99 ? "99+" : unreadCount}
                            </span>
                          )}
                          {isActive && (
                            <span aria-hidden="true" className="absolute right-1.5 top-1/2 h-5 w-[3px] -translate-y-1/2 rounded-full bg-[var(--primary-orange)]" />
                          )}
                        </Link>
                      );
                    })}
                  </div>
                )}
              </div>
            );
          })}

          {visibleGroups.length === 0 && (
            <p className="text-center text-xs text-slate-400 py-6">No admin tool matches &ldquo;{filterQuery}&rdquo;</p>
          )}
        </div>

        {/* Sticky Footer Sign Out */}
        <div
          className="px-3 py-3 border-t border-slate-200 bg-slate-50/70 shrink-0"
          style={{ paddingBottom: "max(12px, env(safe-area-inset-bottom, 0px))" }}
        >
          <button
            type="button"
            onClick={() => {
              setIsMobileMenuOpen(false);
              logout();
            }}
            className="w-full flex items-center justify-center gap-2 px-3 py-2 min-h-[44px] text-xs font-bold text-red-600 bg-red-50 hover:bg-red-100 border border-red-200 rounded-xl transition-all cursor-pointer"
          >
            <LogOut className="w-4 h-4" />
            <span>Sign Out</span>
          </button>
        </div>
      </div>
    </div>
  );
}
