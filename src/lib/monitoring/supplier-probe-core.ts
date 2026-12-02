// Pure TTL cache helper for health probes. No framework imports.

export interface ProbeResult {
  status: "up" | "down" | "unconfigured";
  latencyMs?: number;
  checkedAt?: string;
}

/** Returns a cached value for `ttlMs`, then calls the loader again. Injectable clock for tests. */
export function createTtlCache<T>(ttlMs: number, now: () => number = () => Date.now()) {
  let value: T | null = null;
  let storedAt = 0;
  let inFlight: Promise<T> | null = null;
  return {
    async get(load: () => Promise<T>): Promise<{ value: T; cached: boolean }> {
      if (value !== null && now() - storedAt < ttlMs) return { value, cached: true };
      if (!inFlight) {
        inFlight = load()
          .then((v) => {
            value = v;
            storedAt = now();
            return v;
          })
          .finally(() => {
            inFlight = null;
          });
      }
      return { value: await inFlight, cached: false };
    },
    clear() {
      value = null;
      storedAt = 0;
    },
  };
}

/** Parses the optional probe URL. Only https URLs are allowed. */
export function parseProbeUrl(raw: string | undefined): string | null {
  if (!raw) return null;
  try {
    const u = new URL(raw.trim());
    return u.protocol === "https:" ? u.toString() : null;
  } catch {
    return null;
  }
}
