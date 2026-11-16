import { PrismaClient } from "@prisma/client";

// ---------------------------------------------------------------------------
// Prisma singleton — one PrismaClient instance per Node.js process.
//
// Why: Next.js (especially with Turbopack) re-evaluates modules on every hot
// reload in development.  Without the global cache every reload creates a new
// PrismaClient, each of which opens its own connection pool against the
// database.  Supabase Session-Mode pooler (pooler.supabase.com:5432) caps
// the total at pool_size connections, so even a handful of reloads exhausts
// the budget and raises EMAXCONNSESSION.
//
// The model-existence guard ("company" in prisma) that was here previously
// caused the cache to be bypassed whenever the Prisma Client was regenerated
// (e.g. after `prisma generate`), creating a fresh client and leaking the
// old one's connections.  It has been removed — if you change the schema,
// restart the dev server so the new generated client is loaded cleanly.
// ---------------------------------------------------------------------------

const globalForPrisma = globalThis as unknown as {
  prisma: PrismaClient | undefined;
};

function createPrismaClient(): PrismaClient {
  return new PrismaClient({
    log:
      process.env.NODE_ENV === "development"
        ? ["error", "warn"]
        : ["error"],
  });
}

export const prisma: PrismaClient =
  globalForPrisma.prisma ?? createPrismaClient();

// Pin the singleton to globalThis in every environment so that module
// re-evaluations (Turbopack HMR, Jest module isolation, etc.) always reuse
// the same underlying connection pool instead of opening a new one.
if (!globalForPrisma.prisma) {
  globalForPrisma.prisma = prisma;
}

