// Log in and out. Public on purpose; failed logins are rate limited in src/lib/auth.ts.
import { handlers } from "@/lib/auth";

export const { GET, POST } = handlers;
