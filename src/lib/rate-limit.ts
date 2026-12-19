// In-memory counter of failed attempts. Enough for one app process on a lab PC.
export function createLimiter(maxFailures: number, windowMs: number) {
  const failures = new Map<string, number[]>();
  const recent = (key: string, now: number) => (failures.get(key) ?? []).filter((at) => now - at < windowMs);

  return {
    blocked(key: string, now = Date.now()) {
      return recent(key, now).length >= maxFailures;
    },
    fail(key: string, now = Date.now()) {
      // Stops made-up phone numbers from growing the map without end.
      if (failures.size > 5000) failures.clear();
      failures.set(key, [...recent(key, now), now]);
    },
    reset(key: string) {
      failures.delete(key);
    },
  };
}
