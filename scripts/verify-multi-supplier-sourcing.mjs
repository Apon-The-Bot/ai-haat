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

const SNAPSHOT_FIXTURES = [
  {
    providerId: "PRODSELLER",
    products: [
      { id: "ps-1", original: "2.90", currency: null, availability: "In stock" },
      { id: "ps-oos", original: "2.95", currency: null, availability: "Out of stock" },
      { id: "ps-man", original: "0.60", currency: null, availability: "In stock" },
    ],
  },
  {
    providerId: "ZFOURSTORE",
    products: [
      { id: "zf-1", original: "2.87", currency: "USDT", availability: "0" },
      { id: "zf-oos", original: "2.87", currency: "USDT", availability: "0" },
      { id: "zf-in", original: "3.10", currency: "USDT", availability: "7" },
    ],
  },
  {
    providerId: "QAMIFY",
    products: [{ id: "74", original: "3.41", currency: "USD", availability: "3", deliveryType: "auto" }],
  },
];

const MAPPING_FIXTURES = [
  {
    id: "map-zf",
    productId: "prod-gpt",
    variationId: "var-nw",
    supplierId: "sup-zf",
    supplierSku: "zf-1",
    defaultCost: 2.87,
    currency: "USD",
    isPreferred: false,
    isActive: true,
    notes: JSON.stringify({ providerId: "ZFOURSTORE", providerProductId: "zf-1", deliveryMode: "auto" }),
    updatedAt: new Date(),
    supplier: { id: "sup-zf", code: "ZFOURSTORE", name: "ZFour Store Bot", telegram: "@zfourstorebot" },
  },
  {
    id: "map-ps",
    productId: "prod-gpt",
    variationId: "var-nw",
    supplierId: "sup-ps",
    supplierSku: "ps-1",
    defaultCost: 2.9,
    currency: "USD",
    isPreferred: true,
    isActive: true,
    notes: JSON.stringify({ providerId: "PRODSELLER", providerProductId: "ps-1", deliveryMode: "auto" }),
    updatedAt: new Date(),
    supplier: { id: "sup-ps", code: "PRODSELLER", name: "ProdSeller Bot", telegram: "@ProdSellerBot" },
  },
  {
    id: "map-qm",
    productId: "prod-gpt",
    variationId: "var-nw",
    supplierId: "sup-qm",
    supplierSku: "74",
    defaultCost: 3.41,
    currency: "USD",
    isPreferred: false,
    isActive: true,
    notes: JSON.stringify({ providerId: "QAMIFY", providerProductId: "74", deliveryMode: "auto" }),
    updatedAt: new Date(),
    supplier: { id: "sup-qm", code: "QAMIFY", name: "Qamify Bot", telegram: "@Qamify_bot" },
  },
  {
    id: "map-canva-manual",
    productId: "prod-canva",
    variationId: "var-2y",
    supplierId: "sup-ps",
    supplierSku: "ps-man",
    defaultCost: 0.6,
    currency: "USD",
    isPreferred: true,
    isActive: true,
    notes: JSON.stringify({ providerId: "PRODSELLER", providerProductId: "ps-man", deliveryMode: "manual" }),
    updatedAt: new Date(),
    supplier: { id: "sup-ps", code: "PRODSELLER", name: "ProdSeller Bot", telegram: "@ProdSellerBot" },
  },
];

const mockPrisma = {
  providerCatalogSnapshot: { findMany: async () => SNAPSHOT_FIXTURES },
  siteSetting: { findUnique: async () => null },
  productSupplier: {
    findMany: async ({ where }) =>
      MAPPING_FIXTURES.filter((m) => !where?.productId?.in || where.productId.in.includes(m.productId)),
  },
  digitalStock: {
    groupBy: async () => [{ productId: "prod-pool", variationId: "var-pool", _count: { _all: 4 } }],
  },
};

const mocks = {
  "@/lib/prisma": { prisma: mockPrisma },
  "@/lib/seo/meta-feed": { invalidateMetaCatalogCache: () => {} },
  "server-only": {},
};

const pricingShared = loadTsModule("src/lib/provider-pricing-shared.ts", mocks);
const pricingLib = loadTsModule("src/lib/provider-pricing.ts", mocks);
const sourcing = loadTsModule("src/lib/commerce/supplier-sourcing.ts", mocks);
const orderSourcing = loadTsModule("src/lib/commerce/order-sourcing.ts", mocks);
const stockLib = loadTsModule("src/lib/commerce/provider-stock.ts", mocks);

async function run() {
  assert.equal(pricingShared.resolveProviderCostUsd({ providerId: "PRODSELLER", currency: null, original: "2.90" }), 2.9);
  assert.equal(pricingShared.resolveProviderCostUsd({ providerId: "ZFOURSTORE", currency: "USDT", original: "2.87" }), 2.87);
  assert.equal(pricingShared.resolveProviderCostUsd({ providerId: "QAMIFY", currency: "BDT", original: "500" }), null);

  const snapshotMap = await stockLib.loadProviderAvailabilityMap();
  const snapshotPriceMap = await sourcing.loadSnapshotPriceMap();
  const settings = await pricingLib.getProviderPricingSettings();

  // Cheapest IN-STOCK beats cheaper OOS ($2.90 IN beats $2.87 OOS and $3.41 IN)
  const ranked1 = sourcing.rankSupplierCandidates({
    mappings: MAPPING_FIXTURES.slice(0, 3),
    snapshotMap,
    settings,
    snapshotPriceMap,
  });
  assert.equal(ranked1.winning?.supplierCode, "PRODSELLER");
  assert.equal(ranked1.winning?.costUsd, 2.9);
  assert.equal(ranked1.candidates[1]?.supplierCode, "QAMIFY");
  assert.equal(ranked1.candidates[2]?.supplierCode, "ZFOURSTORE");

  // If all are OOS, pick cheapest listed USD cost
  const oosOnly = [
    { ...MAPPING_FIXTURES[0], supplierSku: "zf-oos", notes: JSON.stringify({ providerId: "ZFOURSTORE", providerProductId: "zf-oos" }) },
    { ...MAPPING_FIXTURES[1], supplierSku: "ps-oos", notes: JSON.stringify({ providerId: "PRODSELLER", providerProductId: "ps-oos" }) },
  ];
  const rankedOos = sourcing.rankSupplierCandidates({
    mappings: oosOnly,
    snapshotMap,
    settings,
    snapshotPriceMap,
  });
  assert.equal(rankedOos.winning?.supplierCode, "ZFOURSTORE");
  assert.equal(rankedOos.winning?.inStock, false);

  const orderMap = await orderSourcing.resolveOrderItemsSourcing([
    { id: "oi-auto-bot", productId: "prod-gpt", variationId: "var-nw", fulfillmentType: "AUTO_STOCK" },
    { id: "oi-local-pool", productId: "prod-pool", variationId: "var-pool", fulfillmentType: "AUTO_STOCK" },
    { id: "oi-manual", productId: "prod-canva", variationId: "var-2y", fulfillmentType: "MANUAL" },
  ]);

  const botItem = orderMap.get("oi-auto-bot");
  assert.equal(botItem?.mode, "AUTO_BOT");
  assert.equal(botItem?.primary?.supplierCode, "PRODSELLER");
  assert.equal(botItem?.primary?.telegram, "@ProdSellerBot");
  assert.equal(botItem?.backups.length, 2);

  const poolItem = orderMap.get("oi-local-pool");
  assert.equal(poolItem?.mode, "AUTO_POOL");
  assert.equal(poolItem?.localPoolAvailable, 4);

  const manualItem = orderMap.get("oi-manual");
  assert.equal(manualItem?.mode, "MANUAL_BOT");
  assert.equal(manualItem?.primary?.telegram, "@ProdSellerBot");
  assert.equal(manualItem?.primary?.deliveryMode, "manual");

  console.log("ALL MULTI-SUPPLIER SOURCING CHECKS PASSED");
}

run().catch((err) => {
  console.error(err);
  process.exit(1);
});
