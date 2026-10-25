// The streak measures "I don't let saves rot", not "I open this app daily".
// settle/onDone/onDismiss are pure: the caller supplies `today` in the user's
// zone and whether a gap day had items. streakFor/engage load and save.
//
// ponytail: partial engagement (dismissed one of three, ignored two) counts as
// hold, not break. product.md's table only names "all" and "ignored"; tighten
// it if the streak turns out too forgiving in use.

import { and, eq, sql } from "drizzle-orm";
import { db } from "../models/index.ts";
import { items, users } from "../models/schema.ts";
import { addDays, localDay, zonedToUtc } from "../lib/zone.ts";

export type Streak = { count: number; on: string | null; advanced: boolean };

/** Lazy break. `ignoredGap`: did a day after `on` and before yesterday-inclusive have open items? */
export function settle(s: Streak, today: string, ignoredGap: boolean): Streak {
  if (!s.on || s.on >= addDays(today, -1)) return s;
  return ignoredGap ? { count: 0, on: null, advanced: false } : s;
}

export function onDone(s: Streak, today: string): Streak {
  if (s.on === today && s.advanced) return s;
  return { count: s.count + 1, on: today, advanced: true };
}

export function onDismiss(s: Streak, today: string): Streak {
  if (s.on === today) return s;
  return { count: s.count, on: today, advanced: false };
}

/** Load the user with their streak settled — lazy break detection, product.md "Streak". */
export async function streakFor(userId: string) {
  const [u] = await db.select().from(users).where(eq(users.id, userId));
  const today = localDay(new Date(), u.timezone);
  let s: Streak = { count: u.streakCount, on: u.streakOn, advanced: u.streakAdvanced };
  if (s.on && s.on < addDays(today, -1)) {
    const from = zonedToUtc(addDays(s.on, 1), 0, 0, u.timezone);   // start of first gap day
    const to = zonedToUtc(addDays(today, -1), 0, 0, u.timezone);   // start of last gap day
    // An item was open across a gap day if it existed before that day began and closed after.
    const gap = await db.select({ id: items.id }).from(items).where(and(
      eq(items.userId, u.id),
      sql`(${items.door} in ('watch','do') or ${items.demotedAt} is not null)`,
      sql`${items.createdAt} < ${to}`,
      sql`coalesce(least(${items.doneAt}, ${items.dismissedAt}, ${items.demotedAt}), 'infinity') > ${from}`,
    )).limit(1);
    const next = settle(s, today, gap.length > 0);
    if (next !== s) {
      await db.update(users).set({ streakCount: next.count, streakOn: next.on, streakAdvanced: next.advanced }).where(eq(users.id, u.id));
      s = next;
    }
  }
  return { user: u, today, streak: s };
}

export async function engage(userId: string, kind: "done" | "dismiss"): Promise<number> {
  const { today, streak } = await streakFor(userId);
  const next = kind === "done" ? onDone(streak, today) : onDismiss(streak, today);
  if (next !== streak) await db.update(users).set({ streakCount: next.count, streakOn: next.on, streakAdvanced: next.advanced }).where(eq(users.id, userId));
  return next.count;
}
