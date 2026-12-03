"use client";

import { useCallback, useEffect, useState } from "react";

/**
 * Publishes the height of a fixed bottom bar as --sticky-cta-offset on <html>, so floating
 * widgets (WhatsApp, popups) stack above it instead of covering its buttons.
 * Attach the returned ref to the bar; the value resets to 0 when the bar unmounts.
 */
export function useStickyBottomHeight(enabled = true) {
  const [el, setEl] = useState<HTMLElement | null>(null);
  const ref = useCallback((node: HTMLElement | null) => setEl(node), []);

  useEffect(() => {
    const root = document.documentElement;
    if (!enabled || !el) {
      root.style.setProperty("--sticky-cta-offset", "0px");
      return;
    }
    const publish = () => root.style.setProperty("--sticky-cta-offset", `${el.offsetHeight}px`);
    publish();
    const observer = new ResizeObserver(publish);
    observer.observe(el);
    return () => {
      observer.disconnect();
      root.style.setProperty("--sticky-cta-offset", "0px");
    };
  }, [el, enabled]);

  return ref;
}
