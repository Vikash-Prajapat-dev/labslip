import { redirect } from "next/navigation";
import { auth } from "./auth";
import { db } from "./db";
import { hasRole, type RoleName } from "./roles";

export type CurrentUser = { id: string; name: string; role: RoleName };

/**
 * The logged-in user, read from the database on every request so that a role change,
 * deactivation or password reset takes effect at once.
 */
export async function getCurrentUser(): Promise<CurrentUser | null> {
  const session = (await auth()) as { userId?: string; sessionVersion?: number } | null;
  if (!session?.userId) return null;
  const user = await db.user.findUnique({ where: { id: session.userId } });
  if (!user || !user.active || user.sessionVersion !== session.sessionVersion) return null;
  return { id: user.id, name: user.name, role: user.role };
}

/** For pages: sends visitors to the login page, and the wrong role to the dashboard. */
export async function requirePageUser(allowed?: readonly RoleName[]): Promise<CurrentUser> {
  const user = await getCurrentUser();
  if (!user) redirect("/login");
  if (allowed && !hasRole(user.role, allowed)) redirect("/dashboard");
  return user;
}
