// Who may do what (SPEC.md sections 2 and 7). Kept free of server code so it can be tested alone.

export const ROLES = ["ADMIN", "DESK", "COLLECTOR", "TECH", "VERIFIER"] as const;
export type RoleName = (typeof ROLES)[number];

export const ANY_ROLE: readonly RoleName[] = ROLES;
export const ADMIN_ONLY: readonly RoleName[] = ["ADMIN"];

export function hasRole(role: RoleName, allowed: readonly RoleName[]): boolean {
  return allowed.includes(role);
}
