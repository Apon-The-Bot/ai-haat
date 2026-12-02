// Pure email hygiene helpers. No nodemailer or DNS imports, so tests run under node --test.

/** Readable plain text from HTML. Drops script/style blocks and tags, keeps links and line breaks. */
export function htmlToPlainText(html: string): string {
  if (!html) return "";
  let s = html
    .replace(/<!--[\s\S]*?-->/g, "")
    .replace(/<(script|style|head|title)[^>]*>[\s\S]*?<\/\1>/gi, "")
    // Keep link targets next to their text: <a href="x">label</a> -> label (x)
    .replace(/<a\s[^>]*href=["']([^"']+)["'][^>]*>([\s\S]*?)<\/a>/gi, (_m, href: string, label: string) => {
      const text = label.replace(/<[^>]+>/g, "").trim();
      return text && text !== href ? `${text} (${href})` : href;
    })
    .replace(/<br\s*\/?>/gi, "\n")
    .replace(/<\/(p|div|h[1-6]|li|tr|section|article|ul|ol|table)>/gi, "\n")
    .replace(/<li[^>]*>/gi, "- ")
    .replace(/<[^>]+>/g, "");
  s = s
    .replace(/&nbsp;/gi, " ")
    .replace(/&amp;/gi, "&")
    .replace(/&lt;/gi, "<")
    .replace(/&gt;/gi, ">")
    .replace(/&quot;/gi, '"')
    .replace(/&#39;|&apos;/gi, "'");
  return s
    .split("\n")
    .map((line) => line.replace(/[ \t]+/g, " ").trim())
    .join("\n")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
}

/** Reply-To: explicit value, else SMTP_REPLY_TO, else SUPPORT_EMAIL, else the store default. */
export function resolveReplyTo(explicit: string | undefined, env: Record<string, string | undefined>): string {
  return explicit?.trim() || env.SMTP_REPLY_TO?.trim() || env.SUPPORT_EMAIL?.trim() || "delivery@aihaat.shop";
}

/**
 * Nodemailer DKIM options, or null when any of the three variables is missing.
 * Escaped \n sequences in the PEM key are converted back to real newlines.
 */
export function buildDkimOptions(env: Record<string, string | undefined>): { domainName: string; keySelector: string; privateKey: string } | null {
  const domainName = env.DKIM_DOMAIN?.trim();
  const keySelector = env.DKIM_SELECTOR?.trim();
  const rawKey = env.DKIM_PRIVATE_KEY?.trim();
  if (!domainName || !keySelector || !rawKey) return null;
  return { domainName, keySelector, privateKey: rawKey.replace(/\\n/g, "\n") };
}
