// Homepage shelf order. Kept apart from ./products so client components that only
// need the shelf list do not bundle the large static product catalogue.
export const HOMEPAGE_SECTIONS = [
  { id: "best-product", title: "Best Product", categoryKey: "Best Product" },
  { id: "best-selling", title: "Best Selling", categoryKey: "Best Selling" },
  { id: "ai-tools", title: "AI Tools", categoryKey: "AI Tools" },
  { id: "developer-tools", title: "Developer & Coding AI", categoryKey: "Developer & Coding AI" },
  { id: "virtual-cards-finance", title: "Virtual Cards & Finance", categoryKey: "Virtual Cards & Finance" },
  { id: "design-creative", title: "Design & Creative", categoryKey: "Design & Creative" },
  { id: "cloud-hosting-devops", title: "Cloud Hosting & DevOps", categoryKey: "Cloud Hosting & DevOps" },
  { id: "llm-apis-credits", title: "LLM APIs & AI Credits", categoryKey: "LLM APIs & AI Credits" },
  { id: "productivity-saas", title: "Productivity & Business SaaS", categoryKey: "Productivity & Business SaaS" },
  { id: "software-pc-keys", title: "Software & PC Keys", categoryKey: "Software & PC Keys" },
  { id: "digital-accounts-proxy-esim", title: "Digital Accounts, Proxy & eSIM", categoryKey: "Digital Accounts, Proxy & eSIM" },
  { id: "vpn", title: "VPN & Security", categoryKey: "VPN & Security" },
  { id: "education-learning", title: "Education & Learning", categoryKey: "Education & Learning" },
  { id: "ott-subscription", title: "OTT & Streaming", categoryKey: "OTT & Streaming" },
  { id: "music-audio", title: "Music & Audio", categoryKey: "Music & Audio" },
  { id: "gift-cards-gaming", title: "Gift Cards & Gaming", categoryKey: "Gift Cards & Gaming" },
];
