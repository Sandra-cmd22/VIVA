import { PrismaClient } from "@prisma/client";

const globalForPrisma = globalThis as typeof globalThis & { __vivaPrisma?: PrismaClient };

/** Reutiliza o client entre invocações na mesma instância serverless. */
export const prisma =
  globalForPrisma.__vivaPrisma ??
  new PrismaClient({
    log: process.env.NODE_ENV === "development" ? ["error", "warn"] : ["error"],
  });

globalForPrisma.__vivaPrisma = prisma;