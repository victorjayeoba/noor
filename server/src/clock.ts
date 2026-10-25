import webpush from "web-push";
import { eq, sql } from "drizzle-orm";
import { db } from "./models/index.ts";
import { pushSubscriptions } from "./models/schema.ts";
import { localDay } from "./lib/zone.ts";

webpush.setVapidDetails(process.env.VAPID_SUBJECT!, process.env.VAPID_PUBLIC_KEY!, process.env.VAPID_PRIVATE_KEY!);

// 1. Rescue rows a crashed worker left mid-read.
await db.execute(sql`update items set status = 'pending' where status = 'reading' and updated_at < now() - interval '10 minutes'`);

// 2. The drain. Untouched for 14 days → know. A dated item drains once its day has passed.
await db.execute(sql`
  update items set door = 'know', demoted_at = now()
  where door in ('watch','do') and done_at is null and dismissed_at is null
    and ((due_at is null and updated_at < now() - interval '14 days') or due_at < now() - interval '1 day')`);

// 3. Deadlines. sent_at is written BEFORE the send: a crash costs one missed
//    reminder; the other order costs duplicates, which teach people to mute.
const due = await db.execute(sql`
  update reminders r set sent_at = now()
  from items i join users u on u.id = i.user_id
  where r.item_id = i.id and r.id in (
    select id from reminders where fire_at <= now() and sent_at is null
    order by fire_at limit 200 for update skip locked)
  returning r.fire_at, i.id, i.user_id, i.title, i.action, i.due_at,
            i.done_at, i.dismissed_at, i.demoted_at, u.timezone`);

type Row = {
  fire_at: Date; id: string; user_id: string; title: string; action: string | null; due_at: Date;
  done_at: Date | null; dismissed_at: Date | null; demoted_at: Date | null; timezone: string;
};

for (const r of due.rows as Row[]) {
  if (r.done_at || r.dismissed_at || r.demoted_at) continue;
  // The box was down. A stale "closes in a week" is worse than none.
  if (Date.now() - new Date(r.fire_at).getTime() > 12 * 3600_000) continue;

  const days = Math.round(
    (Date.parse(localDay(new Date(r.due_at), r.timezone)) - Date.parse(localDay(new Date(), r.timezone))) / 86_400_000
  );
  const when = days <= 0 ? "Closes today." : days === 1 ? "Closes tomorrow." : days === 7 ? "Closes in a week." : `Closes in ${days} days.`;
  const payload = JSON.stringify({ title: r.title, body: [when, r.action].filter(Boolean).join(" "), url: `/app/items/${r.id}` });

  const subs = await db.select().from(pushSubscriptions).where(eq(pushSubscriptions.userId, r.user_id));
  for (const s of subs) {
    try {
      await webpush.sendNotification({ endpoint: s.endpoint, keys: { p256dh: s.p256dh, auth: s.auth } }, payload);
    } catch (err) {
      const code = (err as { statusCode?: number }).statusCode;
      if (code === 404 || code === 410) await db.delete(pushSubscriptions).where(eq(pushSubscriptions.id, s.id)); // unsubscribed
      else console.error("push failed", r.id, code);
    }
  }
}

console.log(`clock: ${due.rows.length} reminders`);
process.exit(0);
