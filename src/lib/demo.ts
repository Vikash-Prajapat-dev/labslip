// Demo mode: the public site with invented data (SPEC.md "Publish the landing page on Vercel").
import type { RoleName } from "./roles";

export const isDemo = () => process.env.DEMO_MODE === "true";

/** The seeded users a visitor can log in as with one tap. */
export const DEMO_LOGINS: { role: RoleName; phone: string }[] = [
  { role: "ADMIN", phone: "9000000001" },
  { role: "DESK", phone: "9000000002" },
  { role: "COLLECTOR", phone: "9000000003" },
  { role: "TECH", phone: "9000000004" },
  { role: "VERIFIER", phone: "9000000005" },
];
