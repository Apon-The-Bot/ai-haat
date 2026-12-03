export interface SilentStoreFeedRow {
  service_id: string;
  id: string;
  productId: string;
  name: string;
  title: string;
  description: string;
  price: number;
  currency: string;
  stock: number;
}

const DEFAULT_SILENT_STORE_FEED_URL = "https://cssx.store/merchant-feed.xml";

export function resolveProviderToken(provider: string): string | undefined {
  const direct =
    process.env[`${provider}_API_TOKEN`] ||
    process.env[`${provider}_API_KEY`];
  if (direct?.trim()) return direct.trim();

  if (provider === "GEMINIPROSUB") {
    return process.env.RENQIS_API_KEY?.trim() || process.env.GEMINI_PRO_API_KEY?.trim();
  }
  if (provider === "STOREBATMAN") {
    return process.env.BATMAN_STORE_API_KEY?.trim();
  }
  if (provider === "VEXORIX_STORE") {
    return process.env.VEXORIX_API_KEY?.trim();
  }
  if (provider === "AIDIGITALTOOLS") {
    return process.env.AIDIGITAL_API_KEY?.trim();
  }
  return undefined;
}

export function resolveAiDigitalSecret(): string | undefined {
  return (
    process.env.AIDIGITALTOOLS_API_SECRET?.trim() ||
    process.env.AIDIGITAL_API_SECRET?.trim()
  );
}

export function parseSilentStoreMerchantFeed(xml: string): SilentStoreFeedRow[] {
  const rawItems = xml.split("<item>").slice(1);
  const items: SilentStoreFeedRow[] = [];

  for (const raw of rawItems) {
    const idMatch = raw.match(/<g:id>(.*?)<\/g:id>/);
    const id = idMatch ? idMatch[1].trim() : "";
    const titleMatch =
      raw.match(/<title><!\[CDATA\[([\s\S]*?)\]\]><\/title>/) ||
      raw.match(/<title>(.*?)<\/title>/);
    const title = titleMatch ? titleMatch[1].trim() : "";
    if (!id || !title) continue;

    const descMatch =
      raw.match(/<description><!\[CDATA\[([\s\S]*?)\]\]><\/description>/) ||
      raw.match(/<description>(.*?)<\/description>/);
    const description = descMatch ? descMatch[1].trim() : "";

    const priceMatch = raw.match(/<g:price>([\d.]+)\s*([A-Z]{3})?<\/g:price>/);
    const price = priceMatch ? parseFloat(priceMatch[1]) : 0;
    const currency = priceMatch && priceMatch[2] ? priceMatch[2] : "USD";

    const availMatch = raw.match(/<g:availability>(.*?)<\/g:availability>/);
    const isAvail = availMatch ? availMatch[1].trim() === "in_stock" : true;

    items.push({
      service_id: id,
      id,
      productId: id,
      name: title,
      title,
      description,
      price: Number.isFinite(price) ? price : 0,
      currency,
      stock: isAvail ? 20 : 0,
    });
  }

  return items;
}

export async function fetchSilentStoreFeed(): Promise<SilentStoreFeedRow[]> {
  const feedUrl = process.env.SILENT_STORE_FEED_URL?.trim() || DEFAULT_SILENT_STORE_FEED_URL;
  let response: Response;
  try {
    response = await fetch(feedUrl, {
      headers: { Accept: "application/rss+xml, application/xml, text/xml" },
      signal: AbortSignal.timeout(15000),
      cache: "no-store",
    });
  } catch {
    throw new Error("Silent Store feed connection failed or timed out.");
  }
  if (!response.ok) {
    throw new Error(`Silent Store feed returned HTTP ${response.status}.`);
  }
  const xml = await response.text();
  const rows = parseSilentStoreMerchantFeed(xml);
  if (rows.length === 0) {
    throw new Error("Silent Store feed returned an empty catalog.");
  }
  return rows;
}
