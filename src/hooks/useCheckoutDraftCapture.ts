"use client";

import { useCallback, useEffect, useRef } from "react";

// Silent, debounced draft capture for abandoned-checkout recovery.
// Fails silently and never blocks checkout. Sends nothing until an email or BD phone is valid.

const DEBOUNCE_MS = 1500;
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
const BD_PHONE_RE = /^(?:\+?880|0)?1[3-9]\d{8}$/;

export interface DraftLine {
  productId: string;
  variantId: string | null;
  quantity: number;
}

export interface DraftInput {
  name: string;
  email: string;
  phone: string;
  couponCode: string | null;
  items: DraftLine[];
}

export function isDraftReady(input: DraftInput): boolean {
  const email = input.email.trim().toLowerCase();
  const phone = input.phone.replace(/[\s-]/g, "");
  const hasValidContact = (EMAIL_RE.test(email) && email.length <= 191) || BD_PHONE_RE.test(phone);
  return hasValidContact && input.items.length > 0;
}

export function useCheckoutDraftCapture(input: DraftInput) {
  const lastSentRef = useRef<string>("");
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const latestRef = useRef(input);
  latestRef.current = input;

  const send = useCallback((keepalive: boolean) => {
    const current = latestRef.current;
    if (!isDraftReady(current)) return;
    const body = JSON.stringify({
      name: current.name.trim(),
      email: current.email.trim(),
      phone: current.phone.replace(/[\s-]/g, ""),
      couponCode: current.couponCode,
      items: current.items,
    });
    if (body === lastSentRef.current) return;
    lastSentRef.current = body;
    fetch("/api/checkout/capture-draft", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body,
      keepalive,
      credentials: "same-origin",
    }).catch(() => {
      // Silent: a failed capture must never interrupt checkout.
      lastSentRef.current = "";
    });
  }, []);

  useEffect(() => {
    if (timerRef.current) clearTimeout(timerRef.current);
    timerRef.current = setTimeout(() => send(false), DEBOUNCE_MS);
    return () => {
      if (timerRef.current) clearTimeout(timerRef.current);
    };
  }, [input.name, input.email, input.phone, input.couponCode, input.items, send]);

  /** Immediate, fire-and-forget send before submitting or redirecting to a payment gateway. */
  const flush = useCallback(() => send(true), [send]);
  return { flush };
}
