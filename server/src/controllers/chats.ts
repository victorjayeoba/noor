// /chats — Ask noor. docs/superpowers/specs/2026-10-25-ask-noor-chat-design.md §7.
// Every route is requireUser and scoped by uid(res). A chat that isn't yours is
// a 404, exactly like items. Phase 1: answers come back whole (no SSE yet).

import { Router, type Request, type Response } from "express";
import OpenAI from "openai";
import { and, desc, eq, inArray, sql } from "drizzle-orm";
import { z } from "zod";
import { db } from "../models/index.ts";
import { chats, chatMessages, items, users } from "../models/schema.ts";
import { requireUser, uid } from "../lib/session.ts";
import { tooMany } from "../lib/rate-limit.ts";
import { answer, overBudget } from "../services/chat.ts";

const DAILY_MESSAGES = 100;

export const chatsRouter = Router();
const r = chatsRouter;
r.use(requireUser);

// A malformed id is a 404, not a Postgres error.
r.param("id", (_req, res, next, id) => {
  if (!/^[0-9a-f-]{36}$/i.test(String(id))) { res.status(404).end(); return; }
  next();
});

/** The ownership clause. Every chat query carries it. */
const own = (req: Request, res: Response) => and(eq(chats.id, String(req.params.id)), eq(chats.userId, uid(res)));

/** Item rows for cited ids, still scoped to the user — a deleted save just drops out. */
async function itemsFor(userId: string, ids: string[]) {
  if (!ids.length) return new Map<string, typeof items.$inferSelect>();
  const rows = await db.select().from(items).where(and(eq(items.userId, userId), inArray(items.id, ids)));
  return new Map(rows.map((row) => [row.id, row]));
}

const Create = z.object({ itemId: z.string().uuid().optional() }).catch({});

/**
 * A new chat. With itemId (a card's owl button) the chat is ABOUT that save:
 * it is [#1] in the register from the start, so "this" needs no search.
 */
r.post("/", async (req, res) => {
  const { itemId } = Create.parse(req.body ?? {});
  let origin: { id: string; title: string } | undefined;
  if (itemId) {
    [origin] = await db.select({ id: items.id, title: items.title }).from(items)
      .where(and(eq(items.id, itemId), eq(items.userId, uid(res))));
    if (!origin) { res.status(404).end(); return; } // not yours, or gone
  }
  const [c] = await db.insert(chats).values({
    userId: uid(res),
    ...(origin ? { itemId: origin.id, register: [origin.id], title: origin.title.slice(0, 60) } : {}),
  }).returning({ id: chats.id });
  res.status(201).json({ id: c.id });
});

r.get("/", async (_req, res) => {
  // The ☰ panel's list. Only chats with at least one message: a chat that was
  // opened but never asked anything is not history. ponytail: newest 50, no cursor yet.
  const rows = await db.select({ id: chats.id, title: chats.title, updatedAt: chats.updatedAt }).from(chats)
    .where(and(
      eq(chats.userId, uid(res)),
      sql`exists (select 1 from chat_messages m where m.chat_id = ${chats.id})`,
    ))
    .orderBy(desc(chats.updatedAt)).limit(50);
  res.json({ chats: rows });
});

r.get("/:id", async (req, res) => {
  const [c] = await db.select({ id: chats.id, title: chats.title, itemId: chats.itemId }).from(chats).where(own(req, res));
  if (!c) { res.status(404).end(); return; }
  const msgs = await db.select().from(chatMessages)
    .where(and(eq(chatMessages.chatId, c.id), eq(chatMessages.userId, uid(res))))
    .orderBy(chatMessages.createdAt);
  const found = await itemsFor(uid(res), [...(c.itemId ? [c.itemId] : []), ...msgs.flatMap((m) => m.itemIds ?? [])]);
  res.json({
    id: c.id,
    title: c.title,
    origin: (c.itemId && found.get(c.itemId)) || null, // the save this chat is about, if any
    messages: msgs.map((m) => ({
      id: m.id, role: m.role, content: m.content, createdAt: m.createdAt,
      items: (m.itemIds ?? []).map((id) => found.get(id)).filter(Boolean),
    })),
  });
});

const Send = z.object({ text: z.string().trim().min(1).max(2_000) });

r.post("/:id/messages", async (req, res) => {
  const p = Send.safeParse(req.body);
  if (!p.success) { res.status(400).json({ error: "bad input" }); return; }
  if (tooMany(`chat:${uid(res)}`, 20)) { res.status(429).json({ error: "Slow down a little." }); return; }

  const [c] = await db.select({ id: chats.id }).from(chats).where(own(req, res));
  if (!c) { res.status(404).end(); return; }

  const [{ n }] = await db.update(users).set({
    chatsToday: sql`case when ${users.chatsOn} = current_date then ${users.chatsToday} + 1 else 1 end`,
    chatsOn: sql`current_date`,
  }).where(eq(users.id, uid(res))).returning({ n: users.chatsToday });
  if (n > DAILY_MESSAGES) { res.status(429).json({ error: "That's 100 questions today. Ask again tomorrow." }); return; }

  // Rule 8: what was asked is written before any model call can fail. A retry
  // of the same unanswered question (the last message is it, with no answer
  // after) is not written twice.
  const [last] = await db.select({ role: chatMessages.role, content: chatMessages.content }).from(chatMessages)
    .where(and(eq(chatMessages.chatId, c.id), eq(chatMessages.userId, uid(res))))
    .orderBy(desc(chatMessages.createdAt)).limit(1);
  if (!(last?.role === "user" && last.content === p.data.text)) {
    await db.insert(chatMessages).values({ chatId: c.id, userId: uid(res), role: "user", content: p.data.text });
  }
  // The first question titles the chat. ponytail: no model call; a generated
  // title (spec §7) can replace it in phase 4.
  const firstLine = p.data.text.split("\n")[0];
  const title = firstLine.length > 60 ? `${firstLine.slice(0, 57).trimEnd()}…` : firstLine;
  await db.update(chats).set({
    updatedAt: new Date(),
    title: sql`case when ${chats.title} = 'New chat' then ${title} else ${chats.title} end`,
  }).where(own(req, res));

  if (await overBudget()) { res.status(503).json({ error: "Ask noor is resting until tomorrow." }); return; }

  let a;
  try {
    a = await answer(uid(res), c.id);
  } catch (err) {
    console.error("chat: answer failed", err instanceof Error ? err.message.slice(0, 300) : err); // never log the question
    // The provider's rate limits are the common case on a free key: say which one.
    if (err instanceof OpenAI.RateLimitError) {
      const daily = /per day/i.test(err.message);
      res.status(503).json({
        error: daily
          ? "Ask noor has used today's allowance. Your question is saved; try again tomorrow."
          : "Ask noor is busy for a moment. Your question is saved; try again in a minute.",
      });
      return;
    }
    res.status(502).json({ error: "Couldn't answer just now. Your question is saved; try again." });
    return;
  }

  const [m] = await db.insert(chatMessages)
    .values({ chatId: c.id, userId: uid(res), role: "assistant", content: a.content, itemIds: a.itemIds })
    .returning();
  await db.update(chats).set({ updatedAt: new Date() }).where(own(req, res));
  const found = await itemsFor(uid(res), a.itemIds);
  res.json({
    message: {
      id: m.id, role: m.role, content: m.content, createdAt: m.createdAt,
      items: a.itemIds.map((id) => found.get(id)).filter(Boolean),
    },
  });
});

const Rename = z.object({ title: z.string().trim().min(1).max(80) });

r.patch("/:id", async (req, res) => {
  const p = Rename.safeParse(req.body);
  if (!p.success) { res.status(400).json({ error: "bad input" }); return; }
  const [c] = await db.update(chats).set({ title: p.data.title }).where(own(req, res)).returning({ id: chats.id, title: chats.title });
  if (!c) { res.status(404).end(); return; }
  res.json(c);
});

r.delete("/:id", async (req, res) => {
  const [c] = await db.delete(chats).where(own(req, res)).returning({ id: chats.id });
  res.status(c ? 204 : 404).end();
});
