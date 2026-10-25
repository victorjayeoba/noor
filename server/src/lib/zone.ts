// Wall-clock maths in a named timezone. No library — Intl ships every zone.

function parts(d: Date, tz: string) {
  const p = Object.fromEntries(
    new Intl.DateTimeFormat("en-CA", {
      timeZone: tz, hourCycle: "h23",
      year: "numeric", month: "2-digit", day: "2-digit",
      hour: "2-digit", minute: "2-digit", second: "2-digit",
    }).formatToParts(d).map((x) => [x.type, x.value])
  );
  return { y: +p.year, m: +p.month, d: +p.day, h: +p.hour, min: +p.minute, s: +p.second };
}

/** The calendar day an instant falls on in `tz`, as YYYY-MM-DD. */
export function localDay(at: Date, tz: string): string {
  const p = parts(at, tz);
  return `${p.y}-${String(p.m).padStart(2, "0")}-${String(p.d).padStart(2, "0")}`;
}

export function addDays(day: string, n: number): string {
  const t = new Date(`${day}T00:00:00Z`);
  t.setUTCDate(t.getUTCDate() + n);
  return t.toISOString().slice(0, 10);
}

/** How far `tz` is ahead of UTC at instant t, in ms. */
function offset(t: number, tz: string): number {
  const p = parts(new Date(t), tz);
  return Date.UTC(p.y, p.m - 1, p.d, p.h, p.min, p.s) - Math.floor(t / 1000) * 1000;
}

/** `day` at hh:mm on the wall clock in `tz` → the UTC instant. */
export function zonedToUtc(day: string, hh: number, mm: number, tz: string): Date {
  const [y, m, d] = day.split("-").map(Number);
  const guess = Date.UTC(y, m - 1, d, hh, mm);
  // Two passes: the first offset can be from the wrong side of a DST switch.
  const first = guess - offset(guess, tz);
  return new Date(guess - offset(first, tz));
}

/** product.md "Notifications": T−7d 09:00, T−1d 09:00, T−0 08:00, user's zone. Past ones skipped. */
export function reminderTimes(dueAt: Date, tz: string, now: Date): Date[] {
  const due = localDay(dueAt, tz);
  return [
    zonedToUtc(addDays(due, -7), 9, 0, tz),
    zonedToUtc(addDays(due, -1), 9, 0, tz),
    zonedToUtc(due, 8, 0, tz),
  ].filter((t) => t > now);
}

/** Is `tz` a zone Intl knows? */
export function isZone(tz: string): boolean {
  try { new Intl.DateTimeFormat("en", { timeZone: tz }); return true; } catch { return false; }
}
