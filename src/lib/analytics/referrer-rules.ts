// Pure referrer classification. No imports, so it runs in node --test.

export const OWN_HOSTS = ["aihaat.shop", "www.aihaat.shop"];

/** Payment gateways redirect shoppers back to the store; they must never replace last-touch. */
export const PAYMENT_GATEWAY_DOMAINS = [
  "bkash.com", "pay.bka.sh", "nagad.com.bd", "sslcommerz.com", "uddoktapay.com", "rupantorpay.com",
  "piprapay.com", "paystation.com.bd", "shurjopay.com.bd", "stripe.com", "eps.com.bd", "sandbox.sslcommerz.com",
];

const SEARCH_HOSTS: Array<[string, string]> = [
  ["google.", "google"], ["bing.com", "bing"], ["search.brave.com", "brave"], ["duckduckgo.com", "duckduckgo"],
];
const SOCIAL_HOSTS: Array<[string, string]> = [
  ["facebook.com", "facebook"], ["fb.com", "facebook"], ["instagram.com", "instagram"], ["youtube.com", "youtube"],
  ["youtu.be", "youtube"], ["t.me", "telegram"], ["telegram.org", "telegram"], ["whatsapp.com", "whatsapp"], ["wa.me", "whatsapp"],
];

export function hostOf(url: string | null | undefined): string | null {
  if (!url) return null;
  try {
    return new URL(url).hostname.toLowerCase();
  } catch {
    return null;
  }
}

function matchesDomain(host: string, domain: string): boolean {
  return host === domain || host.endsWith(`.${domain}`);
}

/** True when a referrer must not overwrite last-touch (own site or payment gateway). */
export function isExcludedReferrer(referrer: string | null | undefined, currentHost?: string | null): boolean {
  const host = hostOf(referrer);
  if (!host) return false;
  const own = [...OWN_HOSTS, ...(currentHost ? [currentHost.toLowerCase()] : [])];
  return own.some((d) => matchesDomain(host, d)) || PAYMENT_GATEWAY_DOMAINS.some((d) => matchesDomain(host, d));
}

/** Source classification when no UTM or click id exists. */
export function classifyReferrer(referrer: string | null | undefined): { source: string; medium: string } {
  const host = hostOf(referrer);
  if (!host) return { source: "direct", medium: "none" };
  for (const [needle, source] of SEARCH_HOSTS) {
    if (host.includes(needle)) return { source, medium: "organic" };
  }
  for (const [domain, source] of SOCIAL_HOSTS) {
    if (matchesDomain(host, domain)) return { source, medium: "social" };
  }
  return { source: host, medium: "referral" };
}
