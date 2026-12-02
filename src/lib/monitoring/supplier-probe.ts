import { createTtlCache, parseProbeUrl, type ProbeResult } from "./supplier-probe-core";

const TIMEOUT_MS = 3000;
const cache = createTtlCache<ProbeResult>(5 * 60 * 1000);

async function probeOnce(url: string): Promise<ProbeResult> {
  const started = Date.now();
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), TIMEOUT_MS);
  try {
    // Any HTTP response (including 401/403) means the supplier host is reachable.
    await fetch(url, { method: "HEAD", signal: controller.signal, redirect: "manual" });
    return { status: "up", latencyMs: Date.now() - started, checkedAt: new Date().toISOString() };
  } catch {
    return { status: "down", latencyMs: Date.now() - started, checkedAt: new Date().toISOString() };
  } finally {
    clearTimeout(timer);
  }
}

/**
 * Cached supplier reachability for the admin health panel. Uses SUPPLIER_PROBE_URL (https only).
 * Never throws and never spams the supplier: at most one probe per 5 minutes.
 */
export async function getSupplierBotStatus(): Promise<ProbeResult & { cached: boolean }> {
  const url = parseProbeUrl(process.env.SUPPLIER_PROBE_URL);
  if (!url) return { status: "unconfigured", cached: false };
  try {
    const { value, cached } = await cache.get(() => probeOnce(url));
    return { ...value, cached };
  } catch {
    return { status: "down", cached: false, checkedAt: new Date().toISOString() };
  }
}
