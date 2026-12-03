"use client";

function urlBase64ToUint8Array(base64String: string): Uint8Array {
  const padding = "=".repeat((4 - (base64String.length % 4)) % 4);
  const base64 = (base64String + padding).replace(/-/g, "+").replace(/_/g, "/");
  const raw = window.atob(base64);
  const bytes = new Uint8Array(raw.length);
  for (let i = 0; i < raw.length; i += 1) bytes[i] = raw.charCodeAt(i);
  return bytes;
}

/** True when this browser can receive web push (service worker + PushManager + Notification API). */
export function isBrowserPushSupported(): boolean {
  return (
    typeof window !== "undefined" &&
    "serviceWorker" in navigator &&
    "PushManager" in window &&
    "Notification" in window
  );
}

/**
 * Registers the service worker, creates a push subscription and saves it on the server.
 * Call only after Notification permission is granted. Returns false on any failure.
 */
export async function subscribeBrowserPush(): Promise<boolean> {
  try {
    const cfg = await fetch("/api/push/subscribe").then((r) => r.json());
    const key: string | undefined = cfg?.publicKey;
    if (!key) return false;

    const reg = await navigator.serviceWorker.register("/sw.js");
    await navigator.serviceWorker.ready;
    let subscription = await reg.pushManager.getSubscription();
    if (!subscription) {
      const appServerKey = new Uint8Array(urlBase64ToUint8Array(key).buffer.slice(0)) as unknown as BufferSource;
      subscription = await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: appServerKey });
    }
    const res = await fetch("/api/push/subscribe", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ subscription: subscription.toJSON() }),
    });
    return res.ok;
  } catch {
    return false;
  }
}
