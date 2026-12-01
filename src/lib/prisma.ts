import { PrismaClient } from "@prisma/client";

// DATABASE_URL must be provided via environment variable (.env.local or server config).
// Never hardcode database credentials in source code.
if (!process.env.DATABASE_URL) {
  throw new Error(
    "[FATAL] DATABASE_URL environment variable is not set. " +
    "Please configure it in .env.local (development) or your server environment (production). " +
    "See .env.example for the required format."
  );
}

const globalForPrisma = globalThis as unknown as {
  prisma: PrismaClient | undefined;
};

function getPooledDatabaseUrl(): string | undefined {
  const rawUrl = process.env.DATABASE_URL?.trim();
  if (!rawUrl) return undefined;

  try {
    const parsed = new URL(rawUrl);
    if (!parsed.searchParams.has("connection_limit")) {
      parsed.searchParams.set("connection_limit", "8");
    }
    if (!parsed.searchParams.has("pool_timeout")) {
      parsed.searchParams.set("pool_timeout", "30");
    }
    return parsed.toString();
  } catch {
    const separator = rawUrl.includes("?") ? "&" : "?";
    const extras: string[] = [];
    if (!rawUrl.includes("connection_limit=")) extras.push("connection_limit=8");
    if (!rawUrl.includes("pool_timeout=")) extras.push("pool_timeout=30");
    return extras.length > 0 ? `${rawUrl}${separator}${extras.join("&")}` : rawUrl;
  }
}

const datasourceUrl = getPooledDatabaseUrl();

export const prisma =
  globalForPrisma.prisma ??
  new PrismaClient({
    ...(datasourceUrl ? { datasourceUrl } : {}),
    log: process.env.NODE_ENV === "development" ? ["error", "warn"] : ["error"],
  });

globalForPrisma.prisma = prisma;
