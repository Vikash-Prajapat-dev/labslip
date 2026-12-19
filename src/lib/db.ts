import { PrismaClient } from "@prisma/client";

const globalForPrisma = globalThis as unknown as { prisma?: PrismaClient };

// Orders placed together queue for their accession number. On a slow lab PC the defaults
// (2 s to start, 5 s to finish) would make some of them fail instead of wait.
export const db =
  globalForPrisma.prisma ?? new PrismaClient({ transactionOptions: { maxWait: 20_000, timeout: 30_000 } });

// Reuse one client across hot reloads in development.
if (process.env.NODE_ENV !== "production") globalForPrisma.prisma = db;
