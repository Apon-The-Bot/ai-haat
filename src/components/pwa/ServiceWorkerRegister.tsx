"use client";

import { useEffect } from "react";

/**
 * Registers /sw.js on storefront pages only. Skipped on /admin, outside production, and on browsers
 * without service worker support. Registration failures are silent.
 */
export default function ServiceWorkerRegister() {
  useEffect(() => {
    if (process.env.NODE_ENV !== "production") return;
    if (typeof window === "undefined" || !("serviceWorker" in navigator)) return;
    if (window.location.pathname.startsWith("/admin")) return;

    const register = () => {
      navigator.serviceWorker.register("/sw.js", { scope: "/" }).catch(() => {
        // Unsupported or blocked: the site works normally without offline support.
      });
    };
    if (document.readyState === "complete") register();
    else window.addEventListener("load", register, { once: true });
  }, []);
  return null;
}
