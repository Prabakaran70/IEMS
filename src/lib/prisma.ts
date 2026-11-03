import { PrismaClient } from "@prisma/client";

const globalForPrisma = globalThis as unknown as {
  prisma: PrismaClient | undefined;
};

// Ensure cached client is valid and has all registered models (e.g. company)
const hasValidCachedClient =
  Boolean(globalForPrisma.prisma && "company" in globalForPrisma.prisma);

export const prisma =
  hasValidCachedClient && globalForPrisma.prisma
    ? globalForPrisma.prisma
    : new PrismaClient({
        log: process.env.NODE_ENV === "development" ? ["query", "error", "warn"] : ["error"],
      });

if (process.env.NODE_ENV !== "production") globalForPrisma.prisma = prisma;

