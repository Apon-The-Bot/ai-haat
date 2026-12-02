import { promises as dns } from "node:dns";
import { analyzeDkimRecords, analyzeDmarcRecords, analyzeSpfRecords, type DnsCheck } from "./email-dns-core";

const TIMEOUT_MS = 3000;
const CACHE_MS = 5 * 60 * 1000;
const cache = new Map<string, { at: number; value: EmailDnsReport }>();

/** TXT lookup with a hard timeout. Missing names and timeouts resolve to an empty list, never throw. */
async function resolveTxt(name: string): Promise<string[]> {
  let timer: ReturnType<typeof setTimeout> | undefined;
  try {
    const chunks = await Promise.race([
      dns.resolveTxt(name),
      new Promise<never>((_, reject) => {
        timer = setTimeout(() => reject(new Error("timeout")), TIMEOUT_MS);
      }),
    ]);
    return chunks.map((parts) => parts.join(""));
  } catch {
    return [];
  } finally {
    if (timer) clearTimeout(timer);
  }
}

export interface EmailDnsReport {
  domain: string;
  selector: string;
  spf: DnsCheck;
  dkim: DnsCheck;
  dmarc: DnsCheck;
  checkedAt: string;
}

/** Live SPF, DKIM and DMARC report, cached for five minutes per domain and selector. */
export async function checkEmailDns(
  domain: string,
  selector: string,
  refresh = false
): Promise<EmailDnsReport & { cached: boolean }> {
  const key = `${domain}|${selector}`;
  const hit = cache.get(key);
  if (!refresh && hit && Date.now() - hit.at < CACHE_MS) {
    return { ...hit.value, cached: true };
  }
  const [root, dkimTxt, dmarcTxt] = await Promise.all([
    resolveTxt(domain),
    resolveTxt(`${selector}._domainkey.${domain}`),
    resolveTxt(`_dmarc.${domain}`),
  ]);
  const report: EmailDnsReport = {
    domain,
    selector,
    spf: analyzeSpfRecords(root, domain),
    dkim: analyzeDkimRecords(dkimTxt, selector, domain),
    dmarc: analyzeDmarcRecords(dmarcTxt, domain),
    checkedAt: new Date().toISOString(),
  };
  cache.set(key, { at: Date.now(), value: report });
  return { ...report, cached: false };
}
