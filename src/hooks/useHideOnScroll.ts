"use client";

import { useEffect, useState } from "react";

/**
 * Returns true while the user is scrolling down past `offset` px, false as soon
 * as they scroll up (or are near the top). Used to tuck the mobile header away
 * and give content more room. Pass `disabled` to pin it visible (e.g. menu open).
 */
export function useHideOnScroll({ offset = 120, threshold = 8, disabled = false } = {}) {
  const [hidden, setHidden] = useState(false);

  useEffect(() => {
    if (disabled) {
      setHidden(false);
      return;
    }
    let lastY = window.scrollY;
    let frame = 0;

    const update = () => {
      frame = 0;
      const y = window.scrollY;
      const delta = y - lastY;
      if (y < offset) setHidden(false);
      else if (delta > threshold) setHidden(true);
      else if (delta < -threshold) setHidden(false);
      if (Math.abs(delta) > threshold || y < offset) lastY = y;
    };

    const onScroll = () => {
      if (!frame) frame = window.requestAnimationFrame(update);
    };

    window.addEventListener("scroll", onScroll, { passive: true });
    return () => {
      window.removeEventListener("scroll", onScroll);
      if (frame) window.cancelAnimationFrame(frame);
    };
  }, [offset, threshold, disabled]);

  return hidden;
}
