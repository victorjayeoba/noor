// ponytail: in-process counters — correct for one API process. Move to Postgres if you run two.
const hits = new Map<string, { at: number; n: number }>();

export function tooMany(key: string, max: number, windowMs = 60_000): boolean {
  const now = Date.now();
  if (hits.size > 50_000) hits.clear();
  const h = hits.get(key);
  if (!h || now - h.at > windowMs) { hits.set(key, { at: now, n: 1 }); return false; }
  return ++h.n > max;
}
