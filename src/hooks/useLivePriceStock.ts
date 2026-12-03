"use client";

import { useEffect, useMemo, useSyncExternalStore } from "react";
import type { Product } from "@/types";
import {
  applyLivePriceStock,
  type LivePriceStockEntry,
  type LivePriceStockMap,
} from "@/lib/commerce/live-price-stock";

/**
 * One shared poller per browser tab for live price and stock.
 * - Polls only while the tab is visible, every POLL_MS.
 * - Refreshes at once when the tab becomes visible again or the window regains focus.
 * - Requests are never cached (the endpoint answers no-store).
 */
const POLL_MS = 15_000;
const ENDPOINT = "/api/products/live";

let liveMap: LivePriceStockMap = new Map();
const listeners = new Set<() => void>();
let subscriberCount = 0;
let timer: ReturnType<typeof setInterval> | null = null;
let inFlight: Promise<void> | null = null;

function emit() {
  listeners.forEach((listener) => listener());
}

async function fetchLive(): Promise<void> {
  if (inFlight) return inFlight;
  inFlight = (async () => {
    try {
      const res = await fetch(ENDPOINT, { cache: "no-store", headers: { Accept: "application/json" } });
      if (!res.ok) return;
      const data = (await res.json()) as { success?: boolean; items?: LivePriceStockEntry[] };
      if (!data.success || !Array.isArray(data.items)) return;
      liveMap = new Map(data.items.map((item) => [item.id, item]));
      emit();
    } catch {
      // Network hiccup: keep showing the last server values and retry on the next tick.
    } finally {
      inFlight = null;
    }
  })();
  return inFlight;
}

function onVisibilityOrFocus() {
  if (document.visibilityState === "visible") void fetchLive();
}

function startPolling() {
  if (timer) return;
  void fetchLive();
  timer = setInterval(() => {
    if (document.visibilityState === "visible") void fetchLive();
  }, POLL_MS);
  document.addEventListener("visibilitychange", onVisibilityOrFocus);
  window.addEventListener("focus", onVisibilityOrFocus);
}

function stopPolling() {
  if (timer) clearInterval(timer);
  timer = null;
  document.removeEventListener("visibilitychange", onVisibilityOrFocus);
  window.removeEventListener("focus", onVisibilityOrFocus);
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

const getSnapshot = () => liveMap;
const EMPTY: LivePriceStockMap = new Map();
const getServerSnapshot = () => EMPTY;

/** Current live price/stock map; starts the shared poller while any component uses it. */
export function useLivePriceStockMap(): LivePriceStockMap {
  const map = useSyncExternalStore(subscribe, getSnapshot, getServerSnapshot);
  useEffect(() => {
    subscriberCount += 1;
    if (subscriberCount === 1) startPolling();
    return () => {
      subscriberCount -= 1;
      if (subscriberCount === 0) stopPolling();
    };
  }, []);
  return map;
}

/** Products with live server price and stock overlaid. */
export function useLiveProducts<T extends Product>(products: T[]): T[] {
  const map = useLivePriceStockMap();
  return useMemo(
    () => (map.size === 0 ? products : products.map((p) => applyLivePriceStock(p, map))),
    [products, map]
  );
}

/** A single product with live server price and stock overlaid. */
export function useLiveProduct<T extends Product>(product: T): T {
  const map = useLivePriceStockMap();
  return useMemo(() => (map.size === 0 ? product : applyLivePriceStock(product, map)), [product, map]);
}
