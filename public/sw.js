/* AI Haat service worker. Rules mirror src/lib/pwa/sw-rules-core.ts (checked by scripts/pwa-media.test.mjs).
 * Never caches: /api, /admin, /checkout, /cart, /orders, /account, /payment, /webhook, /feed, /og,
 * /renew, /unsubscribe, and every non-GET request. Document navigations are network-first and fall
 * back to /offline only when the network fails. Stale product or checkout HTML is never served. */
const CACHE_NAME = "aihaat-static-v1";
const PRECACHE_URLS = [
  "/offline",
  "/icons/icon-192.png",
  "/icons/icon-512.png",
  "/icons/icon-maskable-512.png",
  "/apple-touch-icon.png",
];
const BYPASS_PREFIXES = [
  "/api/", "/admin", "/checkout", "/cart", "/orders", "/account", "/payment", "/webhook",
  "/feed/", "/og/", "/renew/", "/unsubscribe", "/dashboard", "/staff", "/wallet", "/auth/", "/login", "/gift",
];
const STATIC_PREFIXES = ["/_next/static/", "/icons/", "/fonts/"];
const STATIC_EXTENSIONS = [".woff2", ".woff", ".ttf", ".png", ".webp", ".svg", ".ico", ".css", ".js"];

function isBypassPath(pathname) {
  return BYPASS_PREFIXES.some((p) => pathname.startsWith(p));
}
function isStaticPath(pathname) {
  if (STATIC_PREFIXES.some((p) => pathname.startsWith(p))) return true;
  const lower = pathname.toLowerCase();
  return STATIC_EXTENSIONS.some((ext) => lower.endsWith(ext));
}

self.addEventListener("install", (event) => {
  event.waitUntil(caches.open(CACHE_NAME).then((cache) => cache.addAll(PRECACHE_URLS)));
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) => Promise.all(keys.filter((k) => k.startsWith("aihaat-") && k !== CACHE_NAME).map((k) => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener("fetch", (event) => {
  const request = event.request;
  const url = new URL(request.url);
  if (url.origin !== self.location.origin) return;
  if (request.method !== "GET") return;
  if (isBypassPath(url.pathname)) return;

  if (request.mode === "navigate") {
    event.respondWith(
      fetch(request).catch(() => caches.match("/offline").then((hit) => hit || Response.error()))
    );
    return;
  }

  if (isStaticPath(url.pathname)) {
    event.respondWith(
      caches.match(request).then((hit) => {
        if (hit) return hit;
        return fetch(request).then((response) => {
          if (response.ok) {
            const copy = response.clone();
            caches.open(CACHE_NAME).then((cache) => cache.put(request, copy));
          }
          return response;
        });
      })
    );
  }
});

self.addEventListener("push", (event) => {
  if (!event.data) return;
  let data = {};
  try {
    data = event.data.json();
  } catch {
    data = { title: "AI Haat Update", body: event.data.text() };
  }
  const title = data.title || "AI Haat — স্টক এলার্ট";
  const options = {
    body: data.body || "আপনার পছন্দের প্রোডাক্টটি স্টকে ফিরে এসেছে।",
    icon: data.icon || "/icons/icon-192.png",
    badge: "/icons/icon-192.png",
    tag: data.tag || "aihaat-restock",
    data: { url: data.url || "/shop" },
  };
  event.waitUntil(self.registration.showNotification(title, options));
});

self.addEventListener("notificationclick", (event) => {
  event.notification.close();
  const targetUrl = (event.notification.data && event.notification.data.url) || "/shop";
  event.waitUntil(
    self.clients.matchAll({ type: "window", includeUncontrolled: true }).then((clients) => {
      for (const client of clients) {
        if ("focus" in client && client.url.includes(self.location.origin)) {
          return client.navigate(targetUrl).then((nav) => (nav ? nav.focus() : client.focus()));
        }
      }
      if (self.clients.openWindow) return self.clients.openWindow(targetUrl);
    })
  );
});
