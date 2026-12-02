import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import ts from "typescript";
import { createRequire } from "node:module";

const require = createRequire(import.meta.url);
const root = process.cwd();
const moduleCache = new Map();

function loadTsModule(relativePath, mocks = {}) {
  const fullPath = path.resolve(root, relativePath);
  if (!mocks.__bypassCache && moduleCache.has(fullPath)) return moduleCache.get(fullPath);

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
    if (mocks[specifier]) return mocks[specifier];
    if (specifier.startsWith("@/")) {
      const target = specifier.slice(2);
      for (const candidate of [`src/${target}.ts`, `src/${target}.tsx`, `src/${target}/index.ts`]) {
        if (fs.existsSync(path.resolve(root, candidate))) {
          return loadTsModule(candidate, mocks);
        }
      }
    }
    if (specifier.startsWith(".")) {
      const resolved = path.resolve(path.dirname(fullPath), specifier);
      for (const ext of ["", ".ts", ".tsx", "/index.ts"]) {
        if (fs.existsSync(resolved + ext) && fs.statSync(resolved + ext).isFile()) {
          return loadTsModule(path.relative(root, resolved + ext), mocks);
        }
      }
    }
    return require(specifier);
  };

  const fn = new Function("exports", "require", "module", "__filename", "__dirname", outputText);
  fn(mod.exports, localRequire, mod, fullPath, path.dirname(fullPath));
  return mod.exports;
}

const FIXTURE_PRODUCTS = [
  {
    id: "prod_1",
    slug: "gpt-pro-plan",
    name: "GPT PRO SUBSCRIPTION",
    category: "AI Tools",
    shortDesc: "<p>Official **GPT** & Chat workspace 🔥</p>",
    descriptionEnglish: null,
    descriptionBangla: null,
    image: "/uploads/gpt.png",
    gallery: JSON.stringify(["/uploads/gpt.png", "https://cdn.aihaat.shop/g2.webp", "data:image/png;base64,AAA"]),
    minPriceBDT: 499,
    maxPriceBDT: 1500,
    regularPriceBDT: 650,
    salePriceBDT: 499,
    fulfillmentType: "AUTO_STOCK",
    deliverySla: "Instant",
    status: "ACTIVE",
    visibility: "PUBLIC",
    inStock: true,
    archivedAt: null,
    sortOrder: 1,
    variations: [
      {
        id: "var_1",
        productId: "prod_1",
        name: "1 Month",
        priceBDT: 499,
        regularPriceBDT: 650,
        salePriceBDT: 499,
        inStock: true,
        isDefault: true,
        sortOrder: 1,
      },
      {
        id: "var_2",
        productId: "prod_1",
        name: "3 Months",
        priceBDT: 1500,
        regularPriceBDT: 1500,
        salePriceBDT: null,
        inStock: false,
        isDefault: false,
        sortOrder: 2,
      },
    ],
    digitalStocks: [{ variationId: "var_1" }],
    productSuppliers: [
      { variationId: "var_1", supplierSku: "SECRET-SUPPLIER-99", notes: "internal", updatedAt: new Date(), supplier: { code: "Z2U" } },
    ],
  },
  {
    id: "prod_2",
    slug: "nord-vpn-key",
    name: "Nord VPN Key",
    category: "VPN",
    shortDesc: "Fast private VPN",
    descriptionEnglish: null,
    descriptionBangla: null,
    image: "http://aihaat.shop/uploads/nord.jpg",
    gallery: "[]",
    minPriceBDT: 1200,
    maxPriceBDT: 1200,
    regularPriceBDT: 1200,
    salePriceBDT: null,
    fulfillmentType: "MANUAL",
    deliverySla: "15 mins",
    status: "ACTIVE",
    visibility: "PUBLIC",
    inStock: true,
    archivedAt: null,
    sortOrder: 2,
    variations: [],
    digitalStocks: [],
    productSuppliers: [],
  },
  {
    id: "prod_excluded",
    slug: "hidden-by-override",
    name: "Excluded Tool",
    category: "Design",
    image: "/uploads/ex.png",
    gallery: "[]",
    regularPriceBDT: 300,
    status: "ACTIVE",
    visibility: "PUBLIC",
    inStock: true,
    archivedAt: null,
    variations: [],
    digitalStocks: [],
    productSuppliers: [],
  },
  {
    id: "prod_noimg",
    slug: "missing-image-item",
    name: "Placeholder Item",
    category: "Design",
    image: "/placeholder-product.png",
    gallery: "[]",
    regularPriceBDT: 300,
    status: "ACTIVE",
    visibility: "PUBLIC",
    inStock: true,
    archivedAt: null,
    variations: [],
    digitalStocks: [],
    productSuppliers: [],
  },
  {
    id: "prod_zero",
    slug: "zero-price-item",
    name: "Zero Price Item",
    category: "Design",
    image: "/uploads/zero.png",
    gallery: "[]",
    minPriceBDT: 0,
    regularPriceBDT: 0,
    status: "ACTIVE",
    visibility: "PUBLIC",
    inStock: true,
    archivedAt: null,
    variations: [],
    digitalStocks: [],
    productSuppliers: [],
  },
];

async function main() {
  const mocks = {
    "@/lib/prisma": {
      prisma: {
        product: {
          findMany: async () => FIXTURE_PRODUCTS,
          count: async () => 2,
        },
        siteSetting: {
          findUnique: async ({ where }) =>
            where?.key === "meta_catalog_overrides_v1"
              ? {
                  key: "meta_catalog_overrides_v1",
                  value: JSON.stringify({
                    prod_excluded: { excludeFromMetaFeed: true },
                    prod_2: { metaTitle: "NordVPN Official Subscription" },
                  }),
                }
              : null,
        },
        providerCatalogProduct: { findMany: async () => [] },
      },
    },
  };

  const crawlers = loadTsModule("src/lib/seo/crawlers.ts", mocks);
  const feedRoute = loadTsModule("src/app/feed/meta.xml/route.ts", mocks);
  const feedMod = loadTsModule("src/lib/seo/meta-feed.ts", mocks);
  const catalogIdMod = loadTsModule("src/lib/analytics/meta-catalog-id.ts", mocks);
  const purchaseMod = loadTsModule("src/lib/analytics/meta-purchase.ts", mocks);

  assert.equal(
    crawlers.PUBLIC_ALLOW_PATHS.includes("/feed/meta.xml"),
    true,
    "/feed/meta.xml must be included in PUBLIC_ALLOW_PATHS"
  );
  assert.equal(
    crawlers.isPublicReadOnlyCrawlerRequest(
      new Request("https://aihaat.shop/feed/meta.xml", {
        method: "GET",
        headers: { "user-agent": "facebookexternalhit/1.1" },
      })
    ),
    true,
    "Meta crawler must be whitelisted for /feed/meta.xml"
  );

  feedMod.invalidateMetaCatalogCache();
  const res = await feedRoute.GET(new Request("https://aihaat.shop/feed/meta.xml"));
  assert.equal(res.status, 200);
  assert.equal(res.headers.get("content-type"), "application/xml; charset=utf-8");
  assert.equal(res.headers.get("cache-control"), "public, max-age=900, stale-while-revalidate=3600");
  const etag = res.headers.get("etag");
  assert.ok(etag && res.headers.get("last-modified"), "ETag and Last-Modified headers required");

  const xml = await res.text();
  assert.match(xml, /<\?xml version="1\.0" encoding="UTF-8"\?>/);
  assert.match(xml, /xmlns:g="http:\/\/base\.google\.com\/ns\/1\.0"/);
  assert.ok(xml.includes("<g:id>prod_1:var_1</g:id>"));
  assert.ok(xml.includes("<g:item_group_id>prod_1</g:item_group_id>"));
  assert.ok(xml.includes("<g:id>prod_1:var_2</g:id>"));
  assert.ok(xml.includes("<g:id>prod_2</g:id>"));
  assert.ok(!xml.includes("prod_excluded"), "Excluded override product must be omitted");
  assert.ok(!xml.includes("prod_noimg"), "Placeholder image product must be omitted");
  assert.ok(!xml.includes("prod_zero"), "Zero price product must be omitted");
  assert.ok(!xml.includes("SECRET-SUPPLIER-99"), "Supplier SKU must never leak");
  assert.ok(!xml.includes("data:image/png"), "Data URI must be stripped");
  assert.ok(xml.includes("<g:title>NordVPN Official Subscription</g:title>"));
  assert.ok(xml.includes("<g:image_link>https://aihaat.shop/uploads/nord.jpg</g:image_link>"));
  assert.ok(xml.includes("<g:price>650 BDT</g:price>") && xml.includes("<g:sale_price>499 BDT</g:sale_price>"));
  assert.ok(xml.includes("<g:availability>out of stock</g:availability>"));

  const notModified = await feedRoute.HEAD(
    new Request("https://aihaat.shop/feed/meta.xml", { method: "HEAD", headers: { "if-none-match": etag } })
  );
  assert.equal(notModified.status, 304, "HEAD with matching If-None-Match must return 304");

  // Parity check across JSON-LD, Pixel, CAPI, and Feed
  const prod1 = FIXTURE_PRODUCTS[0];
  const defaultId = catalogIdMod.getDefaultProductMetaCatalogId(prod1);
  assert.equal(defaultId, "prod_1:var_1");
  const jsonLdOffers = catalogIdMod.buildProductJsonLdOffers({
    productId: prod1.id,
    productName: prod1.name,
    canonicalUrl: "https://aihaat.shop/product/gpt-pro-plan",
    siteUrl: "https://aihaat.shop",
    inStock: true,
    minPriceBDT: 499,
    maxPriceBDT: 1500,
    variations: prod1.variations,
  });
  assert.deepEqual(
    jsonLdOffers.offers.map((o) => o.sku),
    ["prod_1:var_1", "prod_1:var_2"]
  );
  const capi = purchaseMod.buildCapiPurchaseData({
    orderNumber: "ORD-1",
    totalBDT: 1699,
    items: [
      { productId: "prod_1", variationId: "var_1", priceBDT: 499, quantity: 1 },
      { productId: "prod_2", variationId: "default", priceBDT: 1200, quantity: 1 },
    ],
  });
  assert.deepEqual(capi.content_ids, ["prod_1:var_1", "prod_2"]);

  // Cache hit + invalidation check
  const cached1 = await feedMod.buildMetaCatalogFeed();
  const cached2 = await feedMod.buildMetaCatalogFeed();
  assert.equal(cached1.lastGeneratedAt, cached2.lastGeneratedAt);
  feedMod.invalidateMetaCatalogCache();
  assert.equal(feedMod.getMetaCatalogCacheStats(), null);

  console.log("All Meta Commerce Catalog feed, parity, and cache assertions PASSED.");
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
