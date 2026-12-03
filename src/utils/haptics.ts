/**
 * Short, subtle vibration for key touch actions (add to cart, buy, pick a plan).
 * Only fires on touch devices that support the Vibration API (Android browsers);
 * iOS Safari and desktops silently ignore it.
 */
export function tapHaptic(pattern: number | number[] = 12): void {
  try {
    if (typeof navigator === "undefined" || typeof navigator.vibrate !== "function") return;
    if (!window.matchMedia("(pointer: coarse)").matches) return;
    navigator.vibrate(pattern);
  } catch {
    // Some browsers throw if vibration is blocked by policy; it is purely decorative.
  }
}
