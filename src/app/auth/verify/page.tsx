"use client";

import React, { useState, useRef, useEffect, useCallback, KeyboardEvent, ClipboardEvent, Suspense } from "react";
import { useSearchParams } from "next/navigation";
import { Logo } from "@/components/Logo";
import Link from "next/link";
import { AlertCircle } from "@/components/animated-icons/lucide";
import { CheckCircle2, Loader2 } from "lucide-react";
import { safeAuthReturn } from "@/lib/security/auth-return";
import { applyOtpInput, applyOtpPaste } from "@/lib/mfa/otp-input";

const EMPTY_DIGITS = ["", "", "", "", "", ""];

function VerifyContent() {
  const searchParams = useSearchParams();
  const rawCallback = searchParams?.get("callbackUrl") || searchParams?.get("redirect");
  const callbackUrl = safeAuthReturn(rawCallback, "/dashboard");
  const isStepUp = searchParams?.get("stepUp") === "1";

  const [digits, setDigits] = useState<string[]>(EMPTY_DIGITS);
  const [status, setStatus] = useState<"idle" | "verifying" | "error" | "success">("idle");
  const [isShaking, setIsShaking] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const inputRefs = useRef<(HTMLInputElement | null)[]>([]);
  const submittingRef = useRef(false);
  const shakeTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    inputRefs.current[0]?.focus();
    return () => {
      if (shakeTimerRef.current) clearTimeout(shakeTimerRef.current);
    };
  }, []);

  // If MFA was just verified recently (e.g. browser back or stale link), redirect immediately instead of re-prompting.
  useEffect(() => {
    if (isStepUp) return;
    let active = true;
    fetch("/api/security/status", { cache: "no-store" })
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (!active || !data?.isMfaVerified || !data?.mfaVerifiedAt) return;
        const verifiedAgeMs = Date.now() - Date.parse(String(data.mfaVerifiedAt));
        if (Number.isFinite(verifiedAgeMs) && verifiedAgeMs < 120_000) {
          setStatus("success");
          window.location.replace(callbackUrl);
        }
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [callbackUrl, isStepUp]);

  const triggerTelegramError = useCallback((message: string) => {
    setStatus("error");
    setError(message);
    setIsShaking(false);
    if (shakeTimerRef.current) clearTimeout(shakeTimerRef.current);

    requestAnimationFrame(() => {
      setIsShaking(true);
    });

    shakeTimerRef.current = setTimeout(() => {
      setIsShaking(false);
      setDigits(EMPTY_DIGITS);
      requestAnimationFrame(() => {
        inputRefs.current[0]?.focus();
      });
    }, 460);
  }, []);

  const submitToken = useCallback(
    async (token: string) => {
      if (submittingRef.current || status === "success") return;
      if (token.length !== 6) return triggerTelegramError("Please enter all 6 digits");
      if (shakeTimerRef.current) clearTimeout(shakeTimerRef.current);
      submittingRef.current = true;
      setIsShaking(false);
      setStatus("verifying");
      setError(null);
      try {
        const res = await fetch("/api/security/totp/verify", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          cache: "no-store",
          body: JSON.stringify({ token }),
        });
        const data = await res.json().catch(() => ({}));
        if (res.ok) {
          setStatus("success");
          window.location.assign(callbackUrl);
          return;
        }
        submittingRef.current = false;
        triggerTelegramError(
          res.status === 429 ? "Too many attempts. Please try again later." : data.error || "Invalid token"
        );
      } catch {
        submittingRef.current = false;
        triggerTelegramError("Network error. Please try again.");
      }
    },
    [callbackUrl, status, triggerTelegramError]
  );

  const handleChange = (index: number, rawValue: string) => {
    if (submittingRef.current || status === "success") return;
    if (shakeTimerRef.current) { clearTimeout(shakeTimerRef.current); setIsShaking(false); }
    const { nextDigits, nextFocusIndex, completedToken } = applyOtpInput(digits, index, rawValue);
    setDigits(nextDigits);
    setError(null);
    if (status === "error") setStatus("idle");
    inputRefs.current[nextFocusIndex]?.focus();
    if (completedToken) void submitToken(completedToken);
  };

  const handleKeyDown = (index: number, e: KeyboardEvent<HTMLInputElement>) => {
    if (submittingRef.current || status === "success") return;
    if (e.key === "Backspace" && !digits[index] && index > 0) {
      e.preventDefault();
      const nextDigits = [...digits];
      nextDigits[index - 1] = "";
      setDigits(nextDigits);
      setError(null);
      if (status === "error") setStatus("idle");
      inputRefs.current[index - 1]?.focus();
    } else if (e.key === "ArrowLeft" && index > 0) {
      e.preventDefault();
      inputRefs.current[index - 1]?.focus();
    } else if (e.key === "ArrowRight" && index < 5) {
      e.preventDefault();
      inputRefs.current[index + 1]?.focus();
    } else if (e.key === "Enter") {
      e.preventDefault();
      void submitToken(digits.join(""));
    }
  };

  const handlePaste = (index: number, e: ClipboardEvent<HTMLInputElement>) => {
    e.preventDefault();
    if (submittingRef.current || status === "success") return;
    if (shakeTimerRef.current) { clearTimeout(shakeTimerRef.current); setIsShaking(false); }
    const { nextDigits, nextFocusIndex, completedToken } = applyOtpPaste(digits, index, e.clipboardData.getData("text"));
    if (nextDigits === digits) return;
    setDigits(nextDigits);
    setError(null);
    if (status === "error") setStatus("idle");
    inputRefs.current[nextFocusIndex]?.focus();
    if (completedToken) void submitToken(completedToken);
  };

  const busy = status === "verifying" || status === "success";
  const allFilled = digits.join("").length === 6;

  return (
    <div className="min-h-screen flex flex-col items-center justify-center bg-gradient-to-br from-slate-50 to-gray-100 p-3 sm:p-4">
      <div className="w-full max-w-md bg-white rounded-2xl border border-[#E8E8EE] shadow-2xs p-5 sm:p-8">
        <div className="flex justify-center mb-6 sm:mb-8"><Logo size="lg" /></div>
        <div className="text-center mb-6 sm:mb-8">
          <h1 className="text-xl sm:text-2xl font-black text-[#1A1D26] mb-2">
            Two-Step Verification<br />
            <span className="text-lg sm:text-xl">টু-স্টেপ ভেরিফিকেশন</span>
          </h1>
          <p className="text-[#4B5563] text-xs sm:text-sm">Enter or paste the 6-digit code from your authenticator app</p>
        </div>

        {error && (
          <div role="alert" className="mb-5 p-3 bg-red-50 border border-red-200 rounded-xl flex items-start gap-2.5 text-red-600 text-xs sm:text-sm font-semibold transition-all">
            <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
            <span>{error}</span>
          </div>
        )}
        {status === "success" && (
          <div className="mb-5 p-3 bg-emerald-50 border border-emerald-200 rounded-xl flex items-center gap-2.5 text-emerald-700 text-xs sm:text-sm font-semibold">
            <CheckCircle2 className="w-4 h-4 shrink-0" />
            <span>Verified! Redirecting...</span>
          </div>
        )}

        <form onSubmit={(e) => { e.preventDefault(); void submitToken(digits.join("")); }} className="space-y-6">
          <div className={`flex justify-center gap-1.5 sm:gap-3 ${isShaking ? "animate-otp-shake" : ""}`} dir="ltr">
            {digits.map((digit, index) => {
              const boxClass =
                status === "success"
                  ? "border-emerald-500 bg-emerald-50 text-emerald-700 ring-2 ring-emerald-500/20"
                  : status === "error" || isShaking
                    ? "border-red-500 bg-red-50/90 text-red-600 ring-2 ring-red-500/20 focus:border-red-500"
                    : digit
                      ? "border-[#FC5C03]/45 bg-[#FFF9F5] text-[#1A1D26] focus:border-[#FC5C03] focus:ring-2 focus:ring-[#FC5C03]/20"
                      : "border-[#E8E8EE] bg-white text-[#1A1D26] focus:border-[#FC5C03] focus:ring-2 focus:ring-[#FC5C03]/20";
              return (
                <input
                  key={index}
                  ref={(el) => { inputRefs.current[index] = el; }}
                  type="text"
                  inputMode="numeric"
                  autoComplete={index === 0 ? "one-time-code" : "off"}
                  pattern="[0-9]*"
                  maxLength={6}
                  aria-label={`Verification digit ${index + 1} of 6`}
                  value={digit}
                  onChange={(e) => handleChange(index, e.target.value)}
                  onKeyDown={(e) => handleKeyDown(index, e)}
                  onPaste={(e) => handlePaste(index, e)}
                  disabled={busy}
                  className={`w-10 h-12 sm:w-12 sm:h-14 text-center text-lg sm:text-xl font-black rounded-xl border-2 transition-all duration-150 outline-none ${boxClass}`}
                />
              );
            })}
          </div>

          <button
            type="submit"
            disabled={busy || !allFilled}
            className="w-full py-3 px-4 bg-[#FC5C03] hover:bg-[#EC4001] text-white text-sm font-bold rounded-xl shadow-xs transition-colors flex items-center justify-center gap-2 disabled:opacity-70 disabled:cursor-not-allowed"
          >
            {status === "verifying" ? (<><Loader2 className="w-4 h-4 animate-spin" /><span>Verifying...</span></>) : status === "success" ? (<><CheckCircle2 className="w-4 h-4" /><span>Verified!</span></>) : "Verify Code"}
          </button>
        </form>

        <div className="mt-6 text-center">
          <Link href={`/auth/verify/recovery?callbackUrl=${encodeURIComponent(callbackUrl)}`} className="text-sm font-semibold text-[#7A8190] hover:text-[#1A1D26] transition-colors">
            Use Recovery Code / রিকাভারি কোড ব্যবহার করুন
          </Link>
        </div>
      </div>
    </div>
  );
}

export default function VerifyPage() {
  return (
    <Suspense fallback={<div className="min-h-screen flex items-center justify-center bg-gradient-to-br from-slate-50 to-gray-100"><Loader2 className="w-8 h-8 animate-spin text-[#FC5C03]" /></div>}>
      <VerifyContent />
    </Suspense>
  );
}
