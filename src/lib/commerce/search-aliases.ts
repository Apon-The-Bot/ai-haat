// Bengali and common misspelled search terms mapped to catalog keywords.
const SEARCH_ALIASES: Record<string, string[]> = {
  "ভিপিএন": ["vpn"],
  "ক্যানভা": ["canva"],
  "ক্যানবা": ["canva"],
  "চ্যাটজিপিটি": ["chatgpt"],
  "চ্যাটজিপটি": ["chatgpt"],
  "জিপিটি": ["chatgpt", "gpt"],
  "ইউটিউব": ["youtube"],
  "নেটফ্লিক্স": ["netflix"],
  "উইন্ডোজ": ["windows"],
  "গুগল": ["google"],
  "জেমিনি": ["gemini"],
  "ক্যাপকাট": ["capcut"],
  "পাসওয়ার্ড": ["password"],
  "অফিস": ["office", "microsoft 365"],
  "মাইক্রোসফট": ["microsoft"],
  "ডিসকর্ড": ["discord"],
};

const TYPO_ALIASES: Record<string, string> = {
  chatgtp: "chatgpt",
  chatgpt4: "chatgpt",
  canvaa: "canva",
  nordvp: "nordvpn",
  vpnn: "vpn",
  netflx: "netflix",
  wndows: "windows",
  yutube: "youtube",
};

/** Returns the original query plus any alias/typo expansions, all lowercased. */
export function expandSearchTerms(query: string): string[] {
  const raw = query.trim();
  const lower = raw.toLowerCase();
  const terms = new Set<string>([lower]);
  const aliased = SEARCH_ALIASES[raw] ?? SEARCH_ALIASES[raw.normalize("NFC")];
  if (aliased) aliased.forEach((t) => terms.add(t));
  const typo = TYPO_ALIASES[lower];
  if (typo) terms.add(typo);
  return Array.from(terms).filter(Boolean);
}
