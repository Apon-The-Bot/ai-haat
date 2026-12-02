import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import ts from "typescript";
import { createRequire } from "node:module";

const require = createRequire(import.meta.url);
const root = process.cwd();
const moduleCache = new Map();

function loadTsModule(relativePath) {
  const fullPath = path.resolve(root, relativePath);
  if (moduleCache.has(fullPath)) return moduleCache.get(fullPath);

  const source = fs.readFileSync(fullPath, "utf8");
  const { outputText } = ts.transpileModule(source, {
    compilerOptions: {
      module: ts.ModuleKind.CommonJS,
      target: ts.ScriptTarget.ES2020,
      esModuleInterop: true,
    },
    fileName: fullPath,
  });

  const mod = { exports: {} };
  moduleCache.set(fullPath, mod.exports);

  const localRequire = (specifier) => {
    if (specifier === "@/lib/prisma") {
      const emptyFind = async () => [];
      const nullFind = async () => null;
      return {
        prisma: {
          product: { findMany: emptyFind, findFirst: nullFind, count: async () => 0 },
          blog: { findMany: emptyFind },
          siteSetting: { findUnique: nullFind, findMany: emptyFind },
          providerCatalogProduct: { findMany: emptyFind },
        },
      };
    }
    if (specifier.startsWith("@/")) {
      const target = specifier.slice(2);
      for (const candidate of [
        `src/${target}.ts`,
        `src/${target}.tsx`,
        `src/${target}/index.ts`,
      ]) {
        if (fs.existsSync(path.resolve(root, candidate))) {
          return loadTsModule(candidate);
        }
      }
    }
    if (specifier.startsWith(".")) {
      const base = path.dirname(fullPath);
      const resolved = path.resolve(base, specifier);
      for (const ext of ["", ".ts", ".tsx", "/index.ts"]) {
        if (fs.existsSync(resolved + ext) && fs.statSync(resolved + ext).isFile()) {
          return loadTsModule(path.relative(root, resolved + ext));
        }
      }
    }
    return require(specifier);
  };

  const fn = new Function("exports", "require", "module", "__filename", "__dirname", outputText);
  fn(mod.exports, localRequire, mod, fullPath, path.dirname(fullPath));
  moduleCache.set(fullPath, mod.exports);
  return mod.exports;
}

async function main() {
  const crawlers = loadTsModule("src/lib/seo/crawlers.ts");
  const rateLimit = loadTsModule("src/lib/rate-limit.ts");
  const robotsMod = loadTsModule("src/app/robots.ts");
  const manifestMod = loadTsModule("src/app/manifest.ts");
  const seoMod = loadTsModule("src/lib/seo.ts");
  const nextConfigMod = await import(new URL("../next.config.mjs", import.meta.url).href);

  // 1. Verify all required Search, AI/GEO, and Social Preview user-agents are whitelisted
  const expectedAgents = [
    "Mozilla/5.0 (compatible; Googlebot/2.1; +http://www.google.com/bot.html)",
    "Googlebot-Image/1.0",
    "Googlebot-News",
    "Googlebot-Video",
    "Google-InspectionTool",
    "Google-Extended",
    "GoogleOther",
    "Storebot-Google",
    "Mozilla/5.0 (compatible; bingbot/2.0; +http://www.bing.com/bingbot.htm)",
    "msnbot/2.0b",
    "BingPreview",
    "adidxbot/2.0",
    "Mozilla/5.0 (compatible; Bravebot/1.0)",
    "OAI-SearchBot/1.0",
    "ChatGPT-User/1.0",
    "GPTBot/1.0",
    "PerplexityBot/1.0",
    "Perplexity-User/1.0",
    "ClaudeBot/1.0",
    "Claude-SearchBot/1.0",
    "Claude-Web",
    "anthropic-ai",
    "Applebot/0.1",
    "Applebot-Extended",
    "DuckDuckBot/1.1",
    "Meta-ExternalAgent/1.1",
    "Amazonbot/0.1",
    "YouBot/1.0",
    "Cohere-ai",
    "facebookexternalhit/1.1",
    "Twitterbot/1.0",
    "LinkedInBot/1.0",
    "WhatsApp/2.23.20.0",
    "TelegramBot (like TwitterBot)",
  ];

  for (const ua of expectedAgents) {
    assert.equal(
      crawlers.isWhitelistedSearchOrAiBot(ua),
      true,
      `Expected crawler UA to be whitelisted: ${ua}`
    );
    assert.equal(
      crawlers.isPublicReadOnlyCrawlerRequest({
        method: "GET",
        headers: new Headers({ "user-agent": ua }),
      }),
      true,
      `Expected GET request to be exempt for: ${ua}`
    );
    assert.equal(
      crawlers.isPublicReadOnlyCrawlerRequest({
        method: "POST",
        headers: new Headers({ "user-agent": ua }),
      }),
      false,
      `Expected POST request NOT to be exempted for: ${ua}`
    );
  }

  // 2. Verify checkPublicReadRateLimit exempts crawlers on GET while limiting normal clients
  const crawlerReq = {
    method: "GET",
    headers: new Headers({ "user-agent": "GPTBot/1.0", "x-real-ip": "203.0.113.10" }),
  };
  for (let i = 0; i < 10; i++) {
    assert.equal(rateLimit.checkPublicReadRateLimit(crawlerReq, "test-pub-rl", 2, 60_000).allowed, true);
  }
  const humanReq = {
    method: "GET",
    headers: new Headers({ "user-agent": "Mozilla/5.0", "x-real-ip": "203.0.113.11" }),
  };
  assert.equal(rateLimit.checkPublicReadRateLimit(humanReq, "test-human-rl", 1, 60_000).allowed, true);
  assert.equal(rateLimit.checkPublicReadRateLimit(humanReq, "test-human-rl", 1, 60_000).allowed, false);

  // 3. Verify robots.txt structure
  const robotsData = robotsMod.default();
  assert.ok(Array.isArray(robotsData.rules) && robotsData.rules.length >= 20, "robots.ts should include dedicated crawler rules");
  for (const rule of robotsData.rules) {
    assert.equal(rule.crawlDelay, undefined, `robots rule for ${rule.userAgent} must not set crawlDelay`);
    assert.ok(rule.allow.includes("/"), `robots rule for ${rule.userAgent} must allow /`);
    assert.ok(rule.disallow.includes("/admin"), `robots rule for ${rule.userAgent} must disallow /admin`);
    assert.ok(rule.disallow.includes("/api/"), `robots rule for ${rule.userAgent} must disallow /api/`);
  }
  assert.match(robotsData.sitemap, /\/sitemap\.xml$/);

  // 4. Verify next.config.mjs never attaches X-Robots-Tag to public routes
  const headersConfig = await nextConfigMod.default.headers();
  const noindexSources = headersConfig
    .filter((entry) => entry.headers.some((h) => h.key.toLowerCase() === "x-robots-tag"))
    .map((entry) => entry.source);
  for (const forbiddenPublic of ["/:path*", "/", "/shop", "/product/:path*", "/blog/:path*", "/images/:path*"]) {
    assert.equal(noindexSources.includes(forbiddenPublic), false, `Public route ${forbiddenPublic} must not receive X-Robots-Tag`);
  }
  for (const expectedPrivate of ["/api/:path*", "/admin/:path*", "/dashboard/:path*", "/checkout/:path*", "/login"]) {
    assert.equal(noindexSources.includes(expectedPrivate), true, `Private route ${expectedPrivate} should receive X-Robots-Tag`);
  }

  // 5. Verify SEO helpers, JSON-LD safety & Manifest
  assert.equal(seoMod.safeJsonLd({ html: "</script><img onerror=alert(1)>" }).includes("</script>"), false);
  assert.equal(seoMod.getCanonicalUrl("/shop?category=AI"), `${seoMod.SITE_URL}/shop`);
  assert.equal(seoMod.ORGANIZATION_SCHEMA["@type"], "Organization");
  assert.equal(seoMod.WEBSITE_SCHEMA["@type"], "WebSite");
  assert.equal(seoMod.buildHowToOrderJsonLd()["@type"], "HowTo");
  assert.equal(manifestMod.default().start_url, "/");

  // 6. Verify llms.txt, llms-full.txt, feed.xml, feed.json, sitemap.xml & IndexNow route (isolated fixture)
  const llmsRes = await loadTsModule("src/app/llms.txt/route.ts").GET();
  assert.equal(llmsRes.status, 200);
  assert.match(llmsRes.headers.get("content-type") || "", /text\/markdown/);
  const llmsText = await llmsRes.text();
  assert.ok(llmsText.includes("# AI Haat") && llmsText.includes("/sitemap.xml") && llmsText.includes("/feed.xml"));

  const llmsFullRes = await loadTsModule("src/app/llms-full.txt/route.ts").GET();
  assert.equal(llmsFullRes.status, 200);
  const llmsFullText = await llmsFullRes.text();
  assert.ok(llmsFullText.includes("## Complete Product Catalog") && llmsFullText.includes("## Frequently Asked Buyer Questions"));

  const feedXmlRes = await loadTsModule("src/app/feed.xml/route.ts").GET();
  assert.equal(feedXmlRes.status, 200);
  assert.match(feedXmlRes.headers.get("content-type") || "", /application\/rss\+xml/);
  const feedXml = await feedXmlRes.text();
  assert.ok(feedXml.includes('<rss version="2.0"') && feedXml.includes("<item>"));

  const feedJsonRes = await loadTsModule("src/app/feed.json/route.ts").GET();
  assert.equal(feedJsonRes.status, 200);
  assert.match(feedJsonRes.headers.get("content-type") || "", /application\/feed\+json/);
  const feedJson = await feedJsonRes.json();
  assert.equal(feedJson.version, "https://jsonfeed.org/version/1.1");
  assert.ok(Array.isArray(feedJson.items) && feedJson.items.length > 0);

  const sitemapEntries = await loadTsModule("src/app/sitemap.ts").default();
  const sitemapUrls = sitemapEntries.map((e) => e.url);
  assert.equal(sitemapUrls.some((u) => u.includes("/shop?category=")), false, "Sitemap should not contain query-duplicate shop URLs");
  assert.ok(sitemapUrls.includes(`${seoMod.SITE_URL}/compare`), "Sitemap should include /compare");
  assert.ok(sitemapUrls.includes(`${seoMod.SITE_URL}/gift-cards`), "Sitemap should include /gift-cards");
  assert.ok(sitemapUrls.includes(`${seoMod.SITE_URL}/legal/refund-policy`), "Sitemap should include /legal/refund-policy");

  const indexNowUnconfigured = await loadTsModule("src/app/.well-known/indexnow-key.txt/route.ts").GET();
  assert.equal(indexNowUnconfigured.status, process.env.INDEXNOW_KEY ? 200 : 404);

  console.log(`SEO/GEO/AEO verification passed (${expectedAgents.length} crawler UAs, ${sitemapUrls.length} sitemap URLs, llms.txt, feeds, headers, rate-limit, and schema checks).`);
}

main().catch((err) => {
  console.error(err);
  process.exitCode = 1;
});
