// Every entry in the audit log is written here, so each one carries the caller's address.
import type { Prisma } from "@prisma/client";
import { headers } from "next/headers";
import { db } from "./db";

type Entry = {
  /** Null for system jobs and public requests. */
  actorUserId: string | null;
  action: string;
  entity: string;
  entityId: string;
  meta?: Prisma.InputJsonValue;
};

/** As the server saw it. Without a proxy in front, a caller can set this header, so treat it as a hint. */
async function callerAddress(): Promise<string | null> {
  try {
    const forwarded = (await headers()).get("x-forwarded-for");
    return forwarded?.split(",")[0].trim().slice(0, 64) || null;
  } catch {
    return null; // Outside a request: seed scripts and tests.
  }
}

/** Pass the transaction, so the entry is saved only if the change is. */
export async function audit(client: Prisma.TransactionClient, entry: Entry) {
  await client.auditLog.create({ data: { ...entry, ip: await callerAddress() } });
}

/** For entries that stand alone, such as a view or a login. */
export const auditNow = (entry: Entry) => audit(db, entry);
