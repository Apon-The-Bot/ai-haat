// Pure SPF, DKIM and DMARC analysis. No DNS or Node imports, so tests run under node --test.

export type Verdict = "pass" | "warn" | "fail" | "missing";

export interface DnsCheck {
  verdict: Verdict;
  message: string;
  recommended: string | null;
  records: string[];
}

const spfRecords = (txt: string[]) => txt.filter((r) => /^\s*v=spf1\b/i.test(r));

export function analyzeSpfRecords(txtRecords: string[], domain = "aihaat.shop"): DnsCheck {
  const spf = spfRecords(txtRecords);
  const recommended = `v=spf1 include:_spf.${domain} ~all`;
  if (spf.length === 0) {
    return { verdict: "missing", message: "No SPF record found on the root domain.", recommended, records: [] };
  }
  if (spf.length > 1) {
    return {
      verdict: "fail",
      message: `${spf.length} SPF records found. Receivers treat multiple SPF records as a permanent error (PermError). Merge them into one.`,
      recommended,
      records: spf,
    };
  }
  const record = spf[0].trim();
  if (/(^|\s)\+all(\s|$)/i.test(record) || /(^|\s)\?all(\s|$)/i.test(record)) {
    return {
      verdict: "fail",
      message: "SPF ends with +all or ?all, which lets anyone send as this domain. Use ~all or -all.",
      recommended,
      records: spf,
    };
  }
  if (/(^|\s)-all(\s|$)/i.test(record)) {
    return { verdict: "pass", message: "SPF is valid (-all).", recommended, records: spf };
  }
  if (/(^|\s)~all(\s|$)/i.test(record)) {
    return { verdict: "pass", message: "SPF is valid (~all).", recommended, records: spf };
  }
  return { verdict: "warn", message: "SPF has no all-mechanism. Add ~all or -all to set a policy for other senders.", recommended, records: spf };
}

export function analyzeDkimRecords(txtRecords: string[], selector: string, domain = "aihaat.shop"): DnsCheck {
  const recommended = `${selector}._domainkey.${domain} TXT "v=DKIM1; k=rsa; p=<your-public-key>"`;
  const dkim = txtRecords.filter((r) => /v=DKIM1/i.test(r));
  if (dkim.length === 0) {
    return { verdict: "missing", message: `No DKIM key published at ${selector}._domainkey.${domain}.`, recommended, records: [] };
  }
  const record = dkim[0];
  const key = /(?:^|;)\s*p=([^;]*)/i.exec(record);
  if (!key || key[1].trim() === "") {
    return {
      verdict: "fail",
      message: "DKIM record has an empty p= value, which means the key was revoked. Publish the current public key.",
      recommended,
      records: dkim,
    };
  }
  return { verdict: "pass", message: "DKIM public key is published.", recommended, records: dkim };
}

export function analyzeDmarcRecords(txtRecords: string[], domain = "aihaat.shop"): DnsCheck {
  const recommended = `v=DMARC1; p=quarantine; rua=mailto:dmarc@${domain}; adkim=s; aspf=s`;
  const dmarc = txtRecords.filter((r) => /^\s*v=DMARC1\b/i.test(r));
  if (dmarc.length === 0) {
    return { verdict: "missing", message: "No DMARC policy found at _dmarc.", recommended, records: [] };
  }
  const policy = /(?:^|;)\s*p=(none|quarantine|reject)\b/i.exec(dmarc[0]);
  if (!policy) {
    return { verdict: "fail", message: "DMARC record has no valid p= policy (none, quarantine or reject).", recommended, records: dmarc };
  }
  const p = policy[1].toLowerCase();
  if (p === "none") {
    return { verdict: "warn", message: "DMARC policy is p=none (monitor only). Move to quarantine or reject once reports look clean.", recommended, records: dmarc };
  }
  return { verdict: "pass", message: `DMARC policy is p=${p}.`, recommended, records: dmarc };
}

export function isValidSelector(selector: string): boolean {
  return /^[a-z0-9._-]{1,63}$/i.test(selector);
}

/** Domain from an address such as "AI Haat <noreply@aihaat.shop>". Falls back to the store domain. */
export function domainFromAddress(from: string | undefined, fallback = "aihaat.shop"): string {
  const match = /@([a-z0-9.-]+\.[a-z]{2,})/i.exec(from ?? "");
  return match ? match[1].toLowerCase() : fallback;
}
