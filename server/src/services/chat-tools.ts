// Ask noor's tools. Every query is scoped to ctx.userId, which comes from the
// SESSION (rule 12) — the model never sees or supplies a user id. Rows go to
// the model as compact one-liners (the index tier) carrying a citation number
// n, never a uuid; get_save takes an n back. docs/memory.md §4.

import type OpenAI from "openai";
import { and, desc, eq, isNull, isNotNull, sql, type SQL } from "drizzle-orm";
import { z } from "zod";
import { db } from "../models/index.ts";
import { items, type ItemRow } from "../models/schema.ts";
import { addDays, localDay, zonedToUtc } from "../lib/zone.ts";

export type ToolCtx = {
  userId: string;
  tz: string;
  /** chats.register: item ids in order of first appearance. Mutated as tools return new rows. */
  register: string[];
};

const MAX_ROWS = 20;

/** The register number for an item, adding it on first sight. */
function num(ctx: ToolCtx, id: string): number {
  const i = ctx.register.indexOf(id);
  if (i >= 0) return i + 1;
  ctx.register.push(id);
  return ctx.register.length;
}

const day = (d: Date | null, tz: string) => (d ? localDay(d, tz) : null);

/** The index tier: one short line's worth per save. */
function compact(ctx: ToolCtx, r: ItemRow) {
  return {
    n: num(ctx, r.id),
    title: r.title,
    action: r.action,
    door: r.door ?? "know",
    due: day(r.dueAt, ctx.tz),
    due_phrase: r.dateLabel,
    effort: r.effort, // quick ≤15 min · medium ≤2 h · big
    done: r.doneAt ? day(r.doneAt, ctx.tz) : null,
    not_for_me: Boolean(r.dismissedAt),
  };
}

const mine = (ctx: ToolCtx) => eq(items.userId, ctx.userId);
const openSave = and(eq(items.status, "ready"), isNull(items.doneAt), isNull(items.dismissedAt));

// --- the tools ----------------------------------------------------------------

const Search = z.object({
  query: z.string().min(1).max(200),
  state: z.enum(["open", "done", "any"]).catch("open"),
  limit: z.number().int().min(1).max(MAX_ROWS).catch(10),
});

async function searchSaves(ctx: ToolCtx, raw: unknown) {
  const a = Search.parse(raw);
  // OR the words: websearch_to_tsquery ANDs by default, which misses a save
  // that matches "squats" but not "video". ts_rank_cd still puts the save that
  // matches most words first. ponytail: FTS only; pg_trgm + RRF is phase 5.
  const q = a.query.replace(/[^\p{L}\p{N}\s'-]/gu, " ").trim().split(/\s+/).join(" or ");
  const where: (SQL | undefined)[] = [mine(ctx), sql`search @@ websearch_to_tsquery('english', ${q})`];
  if (a.state === "open") where.push(openSave);
  if (a.state === "done") where.push(isNotNull(items.doneAt));
  const rows = await db.select().from(items).where(and(...where))
    .orderBy(sql`ts_rank_cd(search, websearch_to_tsquery('english', ${q})) desc`)
    .limit(a.limit);
  return rows.map((r) => compact(ctx, r));
}

const Deadlines = z.object({ within_days: z.number().int().min(1).max(60).catch(14) });

async function listDeadlines(ctx: ToolCtx, raw: unknown) {
  const a = Deadlines.parse(raw);
  const rows = await db.select().from(items).where(and(
    mine(ctx), openSave, eq(items.door, "do"),
    sql`${items.dueAt} between now() and now() + make_interval(days => ${a.within_days})`,
  )).orderBy(items.dueAt).limit(MAX_ROWS);
  return rows.map((r) => compact(ctx, r));
}

const Open = z.object({ limit: z.number().int().min(1).max(MAX_ROWS).catch(10) });

async function listOpen(ctx: ToolCtx, raw: unknown) {
  const a = Open.parse(raw);
  // Open action points, ranked like Today: dated first, then interests × age (controllers/items.ts).
  const rows = await db.select().from(items).where(and(mine(ctx), openSave, eq(items.door, "do")))
    .orderBy(
      sql`${items.dueAt} asc nulls last`,
      sql`(case when ${items.tags} && (select interests from users where id = ${ctx.userId}) then 2 else 1 end)
          * least(extract(epoch from now() - ${items.createdAt}) / 86400, 14) desc`,
    ).limit(a.limit);
  return rows.map((r) => compact(ctx, r));
}

const Done = z.object({ from: z.string().regex(/^\d{4}-\d{2}-\d{2}$/), to: z.string().regex(/^\d{4}-\d{2}-\d{2}$/) });

async function listDone(ctx: ToolCtx, raw: unknown) {
  const a = Done.parse(raw);
  // whole days in the user's zone: [from 00:00, to + 1 day 00:00)
  const from = zonedToUtc(a.from, 0, 0, ctx.tz);
  const to = zonedToUtc(addDays(a.to, 1), 0, 0, ctx.tz);
  const rows = await db.select().from(items).where(and(
    mine(ctx), sql`${items.doneAt} >= ${from} and ${items.doneAt} < ${to}`,
  )).orderBy(desc(items.doneAt)).limit(MAX_ROWS);
  return rows.map((r) => compact(ctx, r));
}

const Get = z.object({ n: z.number().int().min(1) });

async function getSave(ctx: ToolCtx, raw: unknown) {
  const a = Get.parse(raw);
  const id = ctx.register[a.n - 1];
  if (!id) return { error: `no save #${a.n} in this chat` }; // the model can only use numbers it was given
  const [r] = await db.select().from(items).where(and(eq(items.id, id), mine(ctx)));
  if (!r) return { error: `save #${a.n} no longer exists` };
  return {
    ...compact(ctx, r),
    why_it_matters: r.summary,
    key_points: r.keyPoints,
    tags: r.tags,
    date_confidence: r.dateConfidence,
    deadline_confirmed_at: r.sourceUrl, // the official page the date was checked against
    requirements: r.requirements,
    // where to act: "post" links came from the post, "search" ones were found on the web — say so
    action_links: r.links,
    link: r.url,
    author: r.author,
    platform: r.source,
    caption: r.caption?.slice(0, 1_500) ?? null,
    said_in_video: r.transcript?.slice(0, 2_000) ?? null,
    your_note: r.userNote,
    saved: day(r.createdAt, ctx.tz),
  };
}

// --- registry -----------------------------------------------------------------

const RUN: Record<string, (ctx: ToolCtx, a: unknown) => Promise<unknown>> = {
  search_saves: searchSaves,
  list_deadlines: listDeadlines,
  list_open: listOpen,
  list_done: listDone,
  get_save: getSave,
};

/** Runs one tool call. Bad arguments come back as an error the model can read, not a crash. */
export async function runTool(ctx: ToolCtx, name: string, argsJson: string): Promise<string> {
  const fn = RUN[name];
  if (!fn) return JSON.stringify({ error: `unknown tool ${name}` });
  try {
    const out = await fn(ctx, JSON.parse(argsJson || "{}"));
    return JSON.stringify(Array.isArray(out) ? { saves: out } : out);
  } catch (err) {
    return JSON.stringify({ error: err instanceof z.ZodError ? "bad arguments" : "lookup failed" });
  }
}

const fn = (name: string, description: string, properties: Record<string, unknown>, required: string[] = []) => ({
  type: "function" as const,
  function: { name, description, parameters: { type: "object", properties, required } },
});

export const TOOLS: OpenAI.Chat.ChatCompletionTool[] = [
  fn("search_saves",
    "Find the user's saves by words in them (title, action, caption, what was said in the video, tags, their note). Use 1-4 distinctive keywords, not a sentence.",
    {
      query: { type: "string", description: "keywords, e.g. 'chevening scholarship' or 'squats legs'" },
      state: { type: "string", enum: ["open", "done", "any"], description: "open (default): not done, not dismissed" },
      limit: { type: "integer", description: "max rows, up to 20" },
    }, ["query"]),
  fn("list_deadlines",
    "The user's open to-dos with a stated deadline in the next N days, soonest first. Use for 'what's closing', 'what's due', 'what am I about to miss'.",
    { within_days: { type: "integer", description: "1-60, default 14" } }, ["within_days"]),
  fn("list_open",
    "The user's open action points, ranked like their Up next screen. Use for 'what should I do', 'what's left'.",
    { limit: { type: "integer", description: "max rows, up to 20" } }),
  fn("list_done",
    "Saves the user ticked as done between two dates (inclusive, YYYY-MM-DD in their timezone).",
    { from: { type: "string" }, to: { type: "string" } }, ["from", "to"]),
  fn("get_save",
    "Everything known about one save: why it matters, key points, deadline and the exact phrase it came from, where it was confirmed, requirements, link, caption, what was said in the video, the user's note. Pass the n from an earlier result.",
    { n: { type: "integer", description: "the save's number, e.g. 2 for [#2]" } }, ["n"]),
];
