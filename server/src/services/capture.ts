import { eq, sql } from "drizzle-orm";
import { z } from "zod";
import { db } from "../models/index.ts";
import { items, users } from "../models/schema.ts";
import { canonicalUrl, detectPlatform } from "./oembed.ts";

const DAILY_CAPTURES = 200;

export const Body = z.object({
  text: z.string().max(50_000).optional(),
  url: z.string().url().optional(),
  note: z.string().max(2_000).optional(),
}).refine((b) => b.text || b.url, "nothing to save");

/** Rule 8: the row is written before anything else runs. Returns null when over the daily cap. */
export async function capture(userId: string, input: z.infer<typeof Body>) {
  const [{ n }] = await db.update(users).set({
    capturesToday: sql`case when ${users.capturesOn} = current_date then ${users.capturesToday} + 1 else 1 end`,
    capturesOn: sql`current_date`,
  }).where(eq(users.id, userId)).returning({ n: users.capturesToday });
  if (n > DAILY_CAPTURES) return null;

  const raw = (input.url ?? input.text ?? "").trim();
  const match = raw.match(/https?:\/\/\S+/i);
  const found = input.url ?? match?.[0] ?? null;
  const url = found && canonicalUrl(found);
  const note = input.note?.trim() || (match ? raw.replace(match[0], "").replace(/^[\s—–-]+|[\s—–-]+$/g, "").trim() : "") || null;

  const [row] = await db.insert(items).values({
    userId,
    kind: url ? "link" : "note",
    source: url ? detectPlatform(url) : "note",
    url,
    status: "pending",
    title: url ?? raw.slice(0, 80),
    caption: url ? null : raw,
    userNote: note,
  }).onConflictDoUpdate({
    // the same reel shared twice is one save: bump it, return the existing row
    target: [items.userId, items.url],
    targetWhere: sql`url is not null`,
    set: { updatedAt: sql`now()` },
  }).returning();
  return row; // the worker picks it up within 5s
}
