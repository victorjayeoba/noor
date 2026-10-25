// The queue is the items table. docs/infrastructure.md §7.
// ponytail: one process polling every 5s. SKIP LOCKED means a second worker
// cannot double-claim — add processes, not a queue library.

import { sql } from "drizzle-orm";
import { db } from "./models/index.ts";
import { run } from "./services/pipeline.ts";

const IDLE_MS = 5_000;
const CAP_MICROS = Number(process.env.DAILY_SPEND_CAP_USD ?? 20) * 1e6;

/** The global breaker. Over budget → rows wait as 'pending'. Rule 8 holds: nothing is lost. */
async function overBudget(): Promise<boolean> {
  const r = await db.execute(sql`select micros from spend where day = current_date`);
  return Number(r.rows[0]?.micros ?? 0) >= CAP_MICROS;
}

async function claim(): Promise<string | null> {
  const r = await db.execute(sql`
    update items set status = 'reading', updated_at = now()
    where id = (
      select id from items
      where status = 'pending' and (next_attempt_at is null or next_attempt_at <= now())
      order by created_at
      for update skip locked
      limit 1
    )
    returning id`);
  return (r.rows[0]?.id as string) ?? null;
}

let running = true;
process.on("SIGTERM", () => { running = false; });
const idle = () => new Promise((r) => setTimeout(r, IDLE_MS));

console.log("worker: started");
while (running) {
  try {
    if (await overBudget()) { console.warn("worker: daily spend cap reached"); await idle(); continue; }
    const id = await claim();
    if (!id) { await idle(); continue; }
    console.log("worker: processing", id);
    await run(id);
  } catch (err) {
    console.error("worker: loop error", err);
    await idle();
  }
}
console.log("worker: stopped");
