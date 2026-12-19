// Thirty report checks a minute from one address, shared by the public API and page.
import { createLimiter } from "./rate-limit";

const limiter = createLimiter(30, 60_000);

export function allowCheck(caller: string): boolean {
  if (limiter.blocked(caller)) return false;
  limiter.fail(caller);
  return true;
}
