// Who may do what (SPEC.md sections 2 and 7). Kept free of server code so it can be tested alone.

export const ROLES = ["ADMIN", "DESK", "COLLECTOR", "TECH", "VERIFIER"] as const;
export type RoleName = (typeof ROLES)[number];

export const ANY_ROLE: readonly RoleName[] = ROLES;
export const ADMIN_ONLY: readonly RoleName[] = ["ADMIN"];

/** Registers patients and takes orders. */
export const FRONT_DESK: readonly RoleName[] = ["DESK", "ADMIN"];
/** Collects, receives and rejects samples (SPEC.md section 7). */
export const SAMPLE_HANDLERS: readonly RoleName[] = ["COLLECTOR", "TECH"];
/** May print tube labels, including the new one after a recollection. */
export const LABEL_PRINTERS: readonly RoleName[] = ["DESK", "ADMIN", "COLLECTOR", "TECH"];

/** Works the department worklists. */
export const BENCH: readonly RoleName[] = ["TECH"];
/** Enters and corrects results (SPEC.md section 7). */
export const RESULT_ENTRY: readonly RoleName[] = ["TECH", "VERIFIER"];
/** Signs results off. */
export const VERIFIERS: readonly RoleName[] = ["VERIFIER"];

/** Opens and hands out patient reports (SPEC.md section 7). */
export const REPORT_READERS: readonly RoleName[] = ["DESK", "VERIFIER"];
/** Turnaround, workload, rejections and the results export. */
export const ANALYSTS: readonly RoleName[] = ["ADMIN", "VERIFIER"];

export function hasRole(role: RoleName, allowed: readonly RoleName[]): boolean {
  return allowed.includes(role);
}
