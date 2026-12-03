"use client";

import React, { useEffect, useState } from "react";
import {
  Bell,
  CheckCircle,
  MessageCircle,
  Send,
  ShieldCheck,
  Sparkles,
} from "@/components/animated-icons/lucide";
import { useToast } from "@/context/ToastContext";

interface WaitlistMultiChannelFormProps {
  productId: string;
  productName: string;
  variationId?: string | null;
  variationName?: string;
  userEmail?: string | null;
  userPhone?: string | null;
  containerRef?: React.RefObject<HTMLDivElement>;
}

function urlBase64ToUint8Array(base64String: string): Uint8Array {
  const padding = "=".repeat((4 - (base64String.length % 4)) % 4);
  const base64 = (base64String + padding).replace(/-/g, "+").replace(/_/g, "/");
  const rawData = window.atob(base64);
  const outputArray = new Uint8Array(rawData.length);
  for (let i = 0; i < rawData.length; i++) {
    outputArray[i] = rawData.charCodeAt(i);
  }
  return outputArray;
}

export function WaitlistMultiChannelForm({
  productId,
  variationId,
  variationName,
  userEmail,
  userPhone,
  containerRef,
}: WaitlistMultiChannelFormProps) {
  const { showToast } = useToast();
  const [email, setEmail] = useState(userEmail || "");
  const [phone, setPhone] = useState(userPhone || "");
  const [telegramUsername, setTelegramUsername] = useState("");
  const [pushSub, setPushSub] = useState<PushSubscriptionJSON | null>(null);
  const [pushState, setPushState] = useState<"idle" | "subscribing" | "enabled" | "unsupported">("idle");
  const [vapidPublicKey, setVapidPublicKey] = useState<string | null>(null);
  const [tgBotUsername, setTgBotUsername] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [submittedWaitlistId, setSubmittedWaitlistId] = useState<string | null>(null);

  useEffect(() => {
    if (userEmail && !email) setEmail(userEmail);
  }, [userEmail, email]);

  useEffect(() => {
    if (userPhone && !phone) setPhone(userPhone);
  }, [userPhone, phone]);

  useEffect(() => {
    if (typeof window === "undefined" || !("serviceWorker" in navigator) || !("PushManager" in window)) {
      setPushState("unsupported");
      return;
    }
    fetch("/api/stock-waitlist")
      .then((r) => (r.ok ? r.json() : null))
      .then((data) => {
        if (data?.vapidPublicKey) setVapidPublicKey(data.vapidPublicKey);
        if (data?.telegramBotUsername) setTgBotUsername(data.telegramBotUsername);
      })
      .catch(() => {});

    navigator.serviceWorker.ready
      .then((reg) => reg.pushManager.getSubscription())
      .then((existing) => {
        if (existing) {
          setPushSub(existing.toJSON());
          setPushState("enabled");
        }
      })
      .catch(() => {});
  }, []);

  const enableBrowserPush = async () => {
    if (pushState === "unsupported" || typeof window === "undefined") {
      showToast("এই ব্রাউজারে পুশ নোটিফিকেশন সাপোর্ট করে না", "error");
      return null;
    }
    setPushState("subscribing");
    try {
      let key = vapidPublicKey;
      if (!key) {
        const res = await fetch("/api/push/subscribe");
        const cfg = await res.json();
        key = cfg?.publicKey || null;
        if (cfg?.telegramBotUsername) setTgBotUsername(cfg.telegramBotUsername);
      }
      if (!key) throw new Error("VAPID key unavailable");

      const perm = await Notification.requestPermission();
      if (perm !== "granted") {
        setPushState("idle");
        showToast("অনুগ্রহ করে ব্রাউজার পারমিশন Allow করুন", "error");
        return null;
      }

      const reg = await navigator.serviceWorker.register("/sw.js");
      await navigator.serviceWorker.ready;
      let subscription = await reg.pushManager.getSubscription();
      if (!subscription) {
        const keyBytes = urlBase64ToUint8Array(key);
        const appServerKey = new Uint8Array(keyBytes.buffer.slice(0)) as unknown as BufferSource;
        subscription = await reg.pushManager.subscribe({
          userVisibleOnly: true,
          applicationServerKey: appServerKey,
        });
      }
      const json = subscription.toJSON();
      setPushSub(json);
      setPushState("enabled");
      showToast("ব্রাউজার Push নোটিফিকেশন চালু হয়েছে!", "success");
      return json;
    } catch {
      setPushState("idle");
      showToast("Push চালু করা যায়নি — ইমেইল/WhatsApp/Telegram চালু থাকবে।", "error");
      return null;
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!email || !email.includes("@")) {
      showToast("অনুগ্রহ করে একটি সঠিক ইমেইল লিখুন", "error");
      return;
    }

    setSubmitting(true);
    try {
      const res = await fetch("/api/stock-waitlist", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          email,
          phone: phone || undefined,
          telegramUsername: telegramUsername || undefined,
          pushSubscription: pushSub || undefined,
          productId,
          variationId: variationId && variationId !== "default" ? variationId : null,
        }),
      });
      const data = await res.json();
      if (res.ok && data.success) {
        setSubmittedWaitlistId(data.data?.subscription?.id || "ok");
        if (data.data?.telegramBotUsername) setTgBotUsername(data.data.telegramBotUsername);
        showToast(data.message || "রিস্টক এলার্ট যুক্ত হয়েছে!", "success");
      } else {
        showToast(data.error || "সাবস্ক্রিপশন ব্যর্থ হয়েছে।", "error");
      }
    } catch {
      showToast("নেটওয়ার্ক সমস্যা। অনুগ্রহ করে আবার চেষ্টা করুন।", "error");
    } finally {
      setSubmitting(false);
    }
  };

  const tgStartLink =
    tgBotUsername && submittedWaitlistId && submittedWaitlistId !== "ok"
      ? `https://t.me/${tgBotUsername}?start=wl_${submittedWaitlistId}`
      : tgBotUsername
      ? `https://t.me/${tgBotUsername}`
      : null;

  return (
    <div id="stock-alert" ref={containerRef} className="pt-2 space-y-3">
      <div className="p-4 sm:p-5 bg-gradient-to-b from-amber-50/70 to-orange-50/40 border border-amber-200/80 rounded-2xl space-y-3.5 shadow-2xs">
        <div className="flex items-start gap-3">
          <div className="w-10 h-10 rounded-xl bg-[#FC5C03]/10 text-[#FC5C03] flex items-center justify-center shrink-0 border border-[#FC5C03]/20">
            <Bell className="w-5 h-5 fill-current/20 text-[#FC5C03]" />
          </div>
          <div className="flex-1 min-w-0">
            <div className="flex items-center gap-2 flex-wrap">
              <span className="inline-flex items-center px-2 py-0.5 rounded text-[10.5px] font-black uppercase tracking-wider bg-rose-100 text-rose-800 border border-rose-200">
                সাময়িকভাবে স্টক আউট
              </span>
              {variationName && variationName !== "Standard Edition" && (
                <span className="text-[11px] text-gray-600 font-bold truncate max-w-[200px]">
                  ({variationName})
                </span>
              )}
            </div>
            <h4 className="text-sm sm:text-base font-black text-gray-900 mt-1">
              রিস্টক হলেই Email, Push, WhatsApp ও Telegram-এ এলার্ট পান
            </h4>
            <p className="text-xs text-gray-600 mt-0.5 leading-relaxed">
              প্রতি ৫ মিনিটে অটো স্টক চেক হয় — স্টক আসামাত্রই সরাসরি সব নির্বাচিত মাধ্যমে নোটিফিকেশন পাবেন।
            </p>
          </div>
        </div>

        {submittedWaitlistId ? (
          <div className="p-3.5 bg-emerald-50 border border-emerald-200 rounded-xl space-y-2.5 text-emerald-900">
            <div className="flex items-center gap-2.5">
              <CheckCircle className="w-5 h-5 text-emerald-600 shrink-0" />
              <div className="text-xs font-bold leading-snug">
                রিস্টক এলার্ট সক্রিয়! (Email{phone ? ", WhatsApp" : ""}{pushState === "enabled" ? ", Browser Push" : ""}{telegramUsername ? ", Telegram" : ""})
              </div>
            </div>
            {tgStartLink && (
              <a
                href={tgStartLink}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-sky-600 hover:bg-sky-700 text-white text-xs font-bold transition-colors"
              >
                <Send className="w-3.5 h-3.5" />
                Telegram বটে সরাসরি DM পেতে এখানে Start করুন
              </a>
            )}
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="space-y-2.5 pt-1">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              <input
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="আপনার ইমেইল অ্যাড্রেস (আবশ্যক)"
                className="w-full h-11 px-3.5 bg-white border border-gray-300 rounded-xl text-xs sm:text-sm text-gray-900 placeholder:text-gray-400 focus:outline-none focus:ring-2 focus:ring-[#FC5C03] focus:border-transparent"
              />
              <input
                type="tel"
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                placeholder="WhatsApp নাম্বার (যেমন: 017...)"
                className="w-full h-11 px-3.5 bg-white border border-gray-300 rounded-xl text-xs sm:text-sm text-gray-900 placeholder:text-gray-400 focus:outline-none focus:ring-2 focus:ring-[#FC5C03] focus:border-transparent"
              />
            </div>

            <div className="flex flex-col sm:flex-row gap-2">
              <input
                type="text"
                value={telegramUsername}
                onChange={(e) => setTelegramUsername(e.target.value)}
                placeholder="Telegram @username (ঐচ্ছিক)"
                className="flex-1 h-11 px-3.5 bg-white border border-gray-300 rounded-xl text-xs sm:text-sm text-gray-900 placeholder:text-gray-400 focus:outline-none focus:ring-2 focus:ring-[#FC5C03] focus:border-transparent"
              />
              {pushState !== "unsupported" && (
                <button
                  type="button"
                  onClick={enableBrowserPush}
                  disabled={pushState === "subscribing" || pushState === "enabled"}
                  className={`h-11 px-3.5 rounded-xl text-xs font-bold border transition-all flex items-center justify-center gap-1.5 shrink-0 cursor-pointer ${
                    pushState === "enabled"
                      ? "bg-emerald-50 border-emerald-300 text-emerald-700"
                      : "bg-white border-gray-300 text-gray-800 hover:border-[#FC5C03] hover:text-[#FC5C03]"
                  }`}
                >
                  <Sparkles className="w-3.5 h-3.5" />
                  <span>
                    {pushState === "enabled"
                      ? "Push চালু আছে ✓"
                      : pushState === "subscribing"
                      ? "চালু হচ্ছে..."
                      : "ব্রাউজার Push চালু করুন"}
                  </span>
                </button>
              )}
              <button
                type="submit"
                disabled={submitting}
                className="h-11 px-5 bg-gradient-to-r from-[#FC5C03] to-[#EC4001] hover:from-[#EC4001] hover:to-[#D43700] text-white text-xs sm:text-sm font-black rounded-xl shadow-md hover:shadow-lg transition-all flex items-center justify-center gap-1.5 shrink-0 cursor-pointer disabled:opacity-60"
              >
                <Bell className="w-4 h-4 fill-current" />
                <span>{submitting ? "সংরক্ষণ হচ্ছে..." : "স্টক আসলে জানান"}</span>
              </button>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-gray-500 px-1 pt-0.5">
              <span className="flex items-center gap-1">
                <ShieldCheck className="w-3.5 h-3.5 text-emerald-600" />
                কোনো স্প্যাম নয় — শুধুই রিস্টক নোটিফিকেশন।
              </span>
              <span className="flex items-center gap-1 text-emerald-700 font-semibold">
                <MessageCircle className="w-3.5 h-3.5" />
                Email · Push · WhatsApp · Telegram
              </span>
            </div>
          </form>
        )}
      </div>
    </div>
  );
}
