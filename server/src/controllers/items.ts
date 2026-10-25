// /capture, /today, /items — saving, reading and acting on items.

import { Router, type Request, type Response } from "express";
import { and, desc, eq, isNull, sql, type SQL } from "drizzle-orm";
import { z } from "zod";
import { db } from "../models/index.ts";
import { items, users } from "../models/schema.ts";
import { requireUser, sha256, uid } from "../lib/session.ts";
import { tooMany } from "../lib/rate-limit.ts";
import { Body, capture } from "../services/capture.ts";
import { reschedule } from "../services/pipeline.ts";
import { streakFor, engage } from "../services/streak.ts";

export const itemsRouter = Router();
const r = itemsRouter;

// A malformed id is a 404, not a Postgres error.
r.param("id", (_req, res, next, id) => {
  if (!/^[0-9a-f-]{36}$/i.test(String(id))) { res.status(404).end(); return; }
  next();
});

/** The ownership clause. Every item query carries it. */
const own = (req: Request, res: Response) => and(eq(items.id, String(req.params.id)), eq(items.userId, uid(res)));

// --- capture ------------------------------------------------------------------

/** The iOS Shortcut. Bearer token, no cookie. */
r.post("/capture", async (req, res) => {
  const token = req.get("authorization")?.replace(/^Bearer\s+/i, "") ?? "";
  if (!token || tooMany(`capip:${req.ip}`, 60) || tooMany(`cap:${sha256(token)}`, 20)) { res.status(429).send("Slow down"); return; }
  const [u] = await db.select({ id: users.id }).from(users).where(eq(users.captureTokenHash, sha256(token)));
  if (!u) { res.status(401).send("Unauthorized"); return; }
  const p = Body.safeParse(req.body);
  if (!p.success) { res.status(400).json({ error: "bad input" }); return; }
  const row = await capture(u.id, p.data);
  if (!row) { res.status(429).json({ error: "That's 200 saves today. Try again tomorrow." }); return; }
  res.status(201).json({ id: row.id, status: row.status });
});

r.post("/items", requireUser, async (req, res) => {
  const p = Body.safeParse(req.body);
  if (!p.success) { res.status(400).json({ error: "bad input" }); return; }
  const row = await capture(uid(res), p.data);
  if (!row) { res.status(429).json({ error: "That's 200 saves today. Try again tomorrow." }); return; }
  res.status(201).json(row);
});

// --- reading ------------------------------------------------------------------

// Today is the plan: action points only. know lives in Saves and never nags.
const open = (userId: string) => and(
  eq(items.userId, userId), eq(items.status, "ready"), eq(items.door, "do"),
  isNull(items.doneAt), isNull(items.dismissedAt),
);

/** product.md "Ranking on Today": deadlines first, soonest first, then interests × age. No model call. */
// The plan is grouped on the client (due this week · quick wins · your goals ·
// coming up), so this returns the ranked open action points, not a fixed 3.
// ponytail: top 30. A backlog past that is what the 14-day drain is for.
r.get("/today", requireUser, async (_req, res) => {
  const { user: u, streak } = await streakFor(uid(res));
  const [{ n }] = await db.select({ n: sql<number>`count(*)::int` }).from(items).where(open(u.id));
  const rows = await db.select().from(items).where(open(u.id)).orderBy(
    sql`${items.dueAt} asc nulls last`,
    sql`(case when ${items.tags} && (select interests from users where id = ${u.id}) then 2 else 1 end)
        * least(extract(epoch from now() - ${items.createdAt}) / 86400, 14) desc`,
  ).limit(30);
  res.json({ items: rows, streak: streak.count, backlog: n, interests: u.interests });
});

const Filter = z.enum(["all", "deadlines", "do", "watch", "know"]).catch("all");

r.get("/items", requireUser, async (req, res) => {
  const f = Filter.parse(req.query.filter);
  const q = typeof req.query.q === "string" ? req.query.q.trim().slice(0, 200) : "";
  const where: (SQL | undefined)[] = [eq(items.userId, uid(res))];
  if (f === "deadlines") where.push(sql`${items.dueAt} is not null and ${items.doneAt} is null`);
  if (f === "do" || f === "watch") where.push(eq(items.door, f));
  if (f === "know") where.push(sql`(${items.door} = 'know' or ${items.door} is null)`);
  if (q) where.push(sql`search @@ websearch_to_tsquery('english', ${q})`);
  // ponytail: 200 rows, no pagination. Add a cursor on created_at past that.
  const rows = await db.select().from(items).where(and(...where))
    .orderBy(q ? sql`ts_rank_cd(search, websearch_to_tsquery('english', ${q})) desc` : desc(items.createdAt))
    .limit(200);
  res.json({ items: rows });
});

r.get("/items/:id", requireUser, async (req, res) => {
  const [row] = await db.select().from(items).where(own(req, res));
  if (!row) { res.status(404).end(); return; }
  res.json(row);
});

r.get("/items/:id/thumb", requireUser, async (req, res) => {
  const q = await db.execute(sql`
    select t.type, t.bytes from thumbs t join items i on i.id = t.item_id
    where t.item_id = ${req.params.id} and i.user_id = ${uid(res)}`);
  const t = q.rows[0] as { type: string; bytes: Buffer } | undefined;
  if (!t) { res.status(404).end(); return; }
  res.set("cache-control", "private, max-age=31536000, immutable").type(t.type).send(t.bytes);
});

// --- acting -------------------------------------------------------------------

const Patch = z.object({
  action: z.string().trim().min(1).max(200).optional(),   // "the action is editable" — product.md
  userNote: z.string().max(2_000).nullable().optional(),
  dueAt: z.string().datetime().nullable().optional(),       // the user is a source
});

r.patch("/items/:id", requireUser, async (req, res) => {
  const p = Patch.safeParse(req.body);
  if (!p.success) { res.status(400).json({ error: "bad input" }); return; }
  const { dueAt, ...rest } = p.data;
  const [row] = await db.update(items).set({
    ...rest,
    ...(dueAt !== undefined ? { dueAt: dueAt ? new Date(dueAt) : null, dateLabel: null, sourceUrl: null, dateConfidence: dueAt ? "high" : "none" } : {}),
    updatedAt: new Date(),
  }).where(own(req, res)).returning();
  if (!row) { res.status(404).end(); return; }
  if (dueAt !== undefined) {
    const [{ tz }] = await db.select({ tz: users.timezone }).from(users).where(eq(users.id, uid(res)));
    await reschedule(row.id, row.dueAt, tz);
  }
  res.json(row);
});

r.post("/items/:id/done", requireUser, async (req, res) => {
  const [row] = await db.update(items).set({ doneAt: new Date(), updatedAt: new Date() }).where(own(req, res)).returning({ id: items.id });
  if (!row) { res.status(404).end(); return; }
  res.json({ streak: await engage(uid(res), "done") });
});

r.post("/items/:id/dismiss", requireUser, async (req, res) => {
  const [row] = await db.update(items).set({ dismissedAt: new Date(), updatedAt: new Date() }).where(own(req, res)).returning({ id: items.id });
  if (!row) { res.status(404).end(); return; }
  res.json({ streak: await engage(uid(res), "dismiss") }); // "not for me" never costs the streak
});

r.post("/items/:id/useful", requireUser, async (req, res) => {
  const p = z.object({ useful: z.boolean() }).safeParse(req.body);
  if (!p.success) { res.status(400).json({ error: "bad input" }); return; }
  const [row] = await db.update(items).set({ useful: p.data.useful }).where(own(req, res)).returning({ id: items.id });
  res.status(row ? 204 : 404).end();
});

/** "Actually, remind me" — the only way a wrong KNOW ever gets reported. */
r.post("/items/:id/remind", requireUser, async (req, res) => {
  const p = z.object({ action: z.string().trim().min(1).max(200) }).safeParse(req.body);
  if (!p.success) { res.status(400).json({ error: "bad input" }); return; }
  const [row] = await db.update(items).set({ door: "do", action: p.data.action, demotedAt: null, updatedAt: new Date() }).where(own(req, res)).returning();
  if (!row) { res.status(404).end(); return; }
  res.json(row);
});

r.delete("/items/:id", requireUser, async (req, res) => {
  const [row] = await db.delete(items).where(own(req, res)).returning({ id: items.id });
  res.status(row ? 204 : 404).end();
});
