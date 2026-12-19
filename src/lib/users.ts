import { db } from "./db";

/** Never send password hashes to the browser. */
export const userSelect = { id: true, name: true, phone: true, role: true, active: true } as const;

export function listUsers() {
  return db.user.findMany({ select: userSelect, orderBy: [{ active: "desc" }, { name: "asc" }] });
}
export type UserDto = Awaited<ReturnType<typeof listUsers>>[number];
