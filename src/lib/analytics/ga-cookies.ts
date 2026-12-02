// Pure GA4 cookie parsers. No imports, so they run in server, client and node --test.
//
// _ga            -> "GA1.1.<clientPart1>.<clientPart2>"  => client_id "<clientPart1>.<clientPart2>"
// _ga_<SUFFIX>   -> "GS1.1.<session_id>.<...>"           => session_id "<session_id>"
//                -> "GS2.1.s<session_id>$o<...>..."       => session_id "<session_id>"

export function readCookie(cookieHeader: string | null | undefined, name: string): string | null {
  if (!cookieHeader) return null;
  for (const part of cookieHeader.split(";")) {
    const idx = part.indexOf("=");
    if (idx === -1) continue;
    if (part.slice(0, idx).trim() === name) {
      try {
        return decodeURIComponent(part.slice(idx + 1).trim());
      } catch {
        return null;
      }
    }
  }
  return null;
}

/** Extracts the GA4 client id from the _ga cookie value. */
export function parseGa4ClientId(gaCookie: string | null | undefined): string | null {
  if (!gaCookie) return null;
  const match = /^GA\d\.\d\.(\d+\.\d+)$/.exec(gaCookie.trim());
  return match ? match[1] : null;
}

/** Extracts the GA4 session id from a _ga_<MEASUREMENT_ID_SUFFIX> cookie value (GS1 and GS2 formats). */
export function parseGa4SessionId(sessionCookie: string | null | undefined): string | null {
  if (!sessionCookie) return null;
  const value = sessionCookie.trim();
  const gs2 = /^GS2\.\d\.s(\d{6,12})(?:\$|\.|$)/.exec(value);
  if (gs2) return gs2[1];
  const gs1 = /^GS1\.\d\.(\d{6,12})(?:\.|$)/.exec(value);
  return gs1 ? gs1[1] : null;
}

/** Measurement id suffix used in the cookie name, e.g. G-ABC123 -> ABC123. */
export function ga4CookieSuffix(measurementId: string | null | undefined): string | null {
  if (!measurementId || !/^G-[A-Z0-9]+$/.test(measurementId)) return null;
  return measurementId.slice(2);
}

/** Reads both GA4 identifiers from a raw Cookie header. Missing values stay null. */
export function readGa4Identifiers(
  cookieHeader: string | null | undefined,
  measurementId: string | null | undefined
): { ga4ClientId: string | null; ga4SessionId: string | null } {
  const suffix = ga4CookieSuffix(measurementId);
  return {
    ga4ClientId: parseGa4ClientId(readCookie(cookieHeader, "_ga")),
    ga4SessionId: suffix ? parseGa4SessionId(readCookie(cookieHeader, `_ga_${suffix}`)) : null,
  };
}
