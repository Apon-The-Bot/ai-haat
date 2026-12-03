"use client";

import React, { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { Bell, Check, X } from "@/components/animated-icons/lucide";
import { useAuth } from "@/context/AuthContext";
import { useLanguage } from "@/context/LanguageContext";
import { useNotification } from "@/context/NotificationContext";
import { isBrowserPushSupported, subscribeBrowserPush } from "@/lib/notifications/browser-push";

interface SavedNotification {
  id: string;
  title: string;
  message: string;
  isRead: boolean;
  link: string;
  time: string;
}

const POLL_MS = 60_000;

/**
 * Header bell: collects live in-app updates (order feed) and saved account notifications,
 * and offers browser push. Guests see the panel with a sign-in prompt.
 */
export function NotificationBell() {
  const { user, openLoginModal } = useAuth();
  const { language } = useLanguage();
  const { notifications: live, unreadCount: liveUnread, markAllAsRead: markLiveRead, pushPermission, requestPushPermission } =
    useNotification();
  const isBn = language === "bn";

  const [open, setOpen] = useState(false);
  const [saved, setSaved] = useState<SavedNotification[]>([]);
  const [savedUnread, setSavedUnread] = useState(0);
  const [pushBusy, setPushBusy] = useState(false);
  const wrapRef = useRef<HTMLDivElement>(null);

  const loadSaved = useCallback(async () => {
    if (!user) return;
    try {
      const res = await fetch("/api/notifications");
      if (!res.ok) return;
      const data = await res.json();
      if (data?.success) {
        setSaved(data.notifications.slice(0, 20));
        setSavedUnread(data.unreadCount || 0);
      }
    } catch {
      // Keep the last known list; the next poll will retry.
    }
  }, [user]);

  useEffect(() => {
    loadSaved();
    if (!user) return;
    const id = window.setInterval(loadSaved, POLL_MS);
    return () => window.clearInterval(id);
  }, [loadSaved, user]);

  useEffect(() => {
    if (open) loadSaved();
  }, [open, loadSaved]);

  useEffect(() => {
    if (!open) return;
    const onDown = (e: MouseEvent) => {
      if (!wrapRef.current?.contains(e.target as Node)) setOpen(false);
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setOpen(false);
    };
    document.addEventListener("mousedown", onDown);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("mousedown", onDown);
      document.removeEventListener("keydown", onKey);
    };
  }, [open]);

  // Live items already saved to the account are hidden to avoid showing the same update twice.
  const savedKeys = new Set(saved.map((n) => `${n.title}|${n.message}`));
  const liveOnly = live.filter((n) => !savedKeys.has(`${n.title}|${n.message}`)).slice(0, 10);
  const badge = Math.max(savedUnread, liveUnread);
  const canPush = isBrowserPushSupported() && pushPermission !== "denied" && pushPermission !== "granted";

  const markAllRead = async () => {
    markLiveRead();
    setSavedUnread(0);
    setSaved((prev) => prev.map((n) => ({ ...n, isRead: true })));
    if (!user) return;
    try {
      await fetch("/api/notifications", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ all: true }),
      });
    } catch {
      // Local state is already updated; the next poll reconciles.
    }
  };

  const enablePush = async () => {
    setPushBusy(true);
    try {
      const granted = await requestPushPermission();
      if (granted) await subscribeBrowserPush();
    } finally {
      setPushBusy(false);
    }
  };

  const hasItems = saved.length > 0 || liveOnly.length > 0;

  return (
    <div ref={wrapRef} className="relative">
      <button
        type="button"
        onClick={() => setOpen((o) => !o)}
        aria-label={isBn ? "নোটিফিকেশন" : "Notifications"}
        aria-expanded={open}
        aria-haspopup="dialog"
        className="relative flex h-10 w-10 items-center justify-center rounded-full text-[#1A1D26] transition-colors hover:bg-[#FFF2E8] hover:text-[#FC5C03] active:scale-95 cursor-pointer"
      >
        <Bell className="h-5 w-5" />
        {badge > 0 && (
          <span className="absolute -right-0.5 -top-0.5 flex h-[18px] min-w-[18px] items-center justify-center rounded-full border-2 border-white bg-[#FC5C03] px-1 text-[10px] font-bold leading-none text-white">
            {badge > 99 ? "99+" : badge}
          </span>
        )}
      </button>

      {open && (
        <div
          role="dialog"
          aria-label={isBn ? "নোটিফিকেশন" : "Notifications"}
          className="fixed inset-x-3 top-[68px] z-50 flex max-h-[70vh] flex-col overflow-hidden rounded-2xl border border-[#E8E8EE] bg-white shadow-[0_20px_50px_-12px_rgba(26,29,38,0.3)] md:absolute md:inset-x-auto md:right-0 md:top-12 md:w-96"
        >
          <div className="flex items-center justify-between gap-2 border-b border-[#F1F2F5] px-4 py-3">
            <h2 className="text-[15px] font-extrabold text-[#1A1D26]">{isBn ? "নোটিফিকেশন" : "Notifications"}</h2>
            <div className="flex items-center gap-1">
              {user && badge > 0 && (
                <button
                  type="button"
                  onClick={markAllRead}
                  className="flex h-9 items-center gap-1 rounded-full px-2.5 text-[12px] font-bold text-[#FC5C03] hover:bg-[#FFF2E8] cursor-pointer"
                >
                  <Check className="h-3.5 w-3.5" />
                  {isBn ? "সব পড়া হয়েছে" : "Mark all read"}
                </button>
              )}
              <button
                type="button"
                onClick={() => setOpen(false)}
                aria-label={isBn ? "বন্ধ করুন" : "Close"}
                className="flex h-9 w-9 items-center justify-center rounded-full text-[#7A8190] hover:bg-gray-100 cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
          </div>

          {canPush && (
            <div className="flex items-center justify-between gap-3 border-b border-[#F1F2F5] bg-[#FFF9F5] px-4 py-2.5">
              <p className="text-[12px] font-semibold leading-snug text-[#1A1D26]">
                {isBn ? "অর্ডার আপডেট সরাসরি ফোনে পান" : "Get order updates on this device"}
              </p>
              <button
                type="button"
                onClick={enablePush}
                disabled={pushBusy}
                className="h-9 shrink-0 rounded-full bg-gradient-to-r from-[#FE7113] to-[#FC5C03] px-3.5 text-[12px] font-bold text-white disabled:opacity-60 cursor-pointer"
              >
                {pushBusy ? (isBn ? "চালু হচ্ছে…" : "Enabling…") : isBn ? "চালু করুন" : "Turn on"}
              </button>
            </div>
          )}

          <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain">
            {!user ? (
              <div className="px-5 py-10 text-center">
                <p className="text-[14px] font-bold text-[#1A1D26]">
                  {isBn ? "লগইন করলে আপনার আপডেট এখানে জমা হবে" : "Sign in to collect your updates here"}
                </p>
                <p className="mt-1 text-[12px] text-[#7A8190]">
                  {isBn ? "অর্ডার, ডেলিভারি আর ওয়ালেটের খবর।" : "Orders, delivery and wallet updates."}
                </p>
                <button
                  type="button"
                  onClick={() => {
                    setOpen(false);
                    openLoginModal();
                  }}
                  className="mt-4 h-11 rounded-full bg-gradient-to-r from-[#FE7113] to-[#FC5C03] px-6 text-[13px] font-bold text-white cursor-pointer"
                >
                  {isBn ? "লগইন করুন" : "Sign in"}
                </button>
              </div>
            ) : !hasItems ? (
              <div className="px-5 py-10 text-center">
                <p className="text-[14px] font-bold text-[#1A1D26]">{isBn ? "এখনো কোনো নোটিফিকেশন নেই" : "No notifications yet"}</p>
                <p className="mt-1 text-[12px] text-[#7A8190]">
                  {isBn ? "নতুন অর্ডার বা আপডেট হলে এখানে দেখাবে।" : "New order or account updates will appear here."}
                </p>
              </div>
            ) : (
              <ul className="divide-y divide-[#F1F2F5]">
                {liveOnly.map((n) => (
                  <li key={n.id}>
                    <Link
                      href={n.link || "/dashboard"}
                      onClick={() => setOpen(false)}
                      className={`flex gap-3 px-4 py-3 transition-colors hover:bg-[#FFF9F5] ${n.isRead ? "" : "bg-[#FFF9F5]/60"}`}
                    >
                      <span className={`mt-1.5 h-2 w-2 shrink-0 rounded-full ${n.isRead ? "bg-transparent" : "bg-[#FC5C03]"}`} />
                      <span className="min-w-0 flex-1">
                        <span className="block text-[13px] font-bold text-[#1A1D26]">{n.title}</span>
                        <span className="mt-0.5 block text-[12px] leading-snug text-[#4B5563]">{n.message}</span>
                        <span className="mt-1 block text-[11px] text-[#9CA3AF]">{n.date}</span>
                      </span>
                    </Link>
                  </li>
                ))}
                {saved.map((n) => (
                  <li key={n.id}>
                    <Link
                      href={n.link || "/dashboard"}
                      onClick={() => setOpen(false)}
                      className={`flex gap-3 px-4 py-3 transition-colors hover:bg-[#FFF9F5] ${n.isRead ? "" : "bg-[#FFF9F5]/60"}`}
                    >
                      <span className={`mt-1.5 h-2 w-2 shrink-0 rounded-full ${n.isRead ? "bg-transparent" : "bg-[#FC5C03]"}`} />
                      <span className="min-w-0 flex-1">
                        <span className="block text-[13px] font-bold text-[#1A1D26]">{n.title}</span>
                        <span className="mt-0.5 block text-[12px] leading-snug text-[#4B5563]">{n.message}</span>
                        <span className="mt-1 block text-[11px] text-[#9CA3AF]">{n.time}</span>
                      </span>
                    </Link>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
