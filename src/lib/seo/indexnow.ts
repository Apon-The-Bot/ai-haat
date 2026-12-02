import { SITE_URL } from "@/lib/seo";

const INDEXNOW_ENDPOINT = "https://api.indexnow.org/indexnow";

export function getIndexNowKey(): string {
  return (process.env.INDEXNOW_KEY || "").trim();
}

export function getIndexNowKeyLocation(): string {
  return `${SITE_URL}/.well-known/indexnow-key.txt`;
}

export async function submitIndexNowUrls(
  urls: string[]
): Promise<{ submitted: boolean; status?: number; count: number; reason?: string }> {
  const key = getIndexNowKey();
  if (!key) {
    return { submitted: false, count: 0, reason: "INDEXNOW_KEY is not configured" };
  }

  const normalized = Array.from(
    new Set(
      urls
        .map((u) => u.trim())
        .filter((u) => u.startsWith("http://") || u.startsWith("https://"))
    )
  ).slice(0, 10000);

  if (normalized.length === 0) {
    return { submitted: false, count: 0, reason: "No valid URLs provided" };
  }

  const host = new URL(SITE_URL).host;
  const response = await fetch(INDEXNOW_ENDPOINT, {
    method: "POST",
    headers: { "Content-Type": "application/json; charset=utf-8" },
    body: JSON.stringify({
      host,
      key,
      keyLocation: getIndexNowKeyLocation(),
      urlList: normalized,
    }),
    signal: AbortSignal.timeout(5000),
  });

  return {
    submitted: response.ok,
    status: response.status,
    count: normalized.length,
  };
}
