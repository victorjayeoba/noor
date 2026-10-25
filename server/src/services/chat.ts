// Ask noor: one answer. Builds the context window, runs the tool loop, checks
// citations. docs/superpowers/specs/2026-10-25-ask-noor-chat-design.md §4–§6.
//
// Phase 1: the final answer is returned whole. Streaming (SSE) is phase 3;
// folding old turns into chats.summary and automatic titles are phase 4.

import OpenAI from "openai";
import { and, desc, eq, inArray, sql } from "drizzle-orm";
import { db } from "../models/index.ts";
import { chats, chatMessages, items, users } from "../models/schema.ts";
import { client, MODEL, meter } from "./read.ts";
import { TOOLS, runTool, type ToolCtx } from "./chat-tools.ts";
import { checkCitations, fitHistory } from "../lib/cite.ts";
import { localDay } from "../lib/zone.ts";

// Flash-Lite answers wrongly or emptily after tool calls (measured 2026-10-25),
// so chat can run on a stronger model. Its prices must be set too, or the spend
// brake under-counts chat. Unset → chat uses GEMINI_MODEL and its prices.
const CHAT_MODEL = process.env.CHAT_MODEL || MODEL;
// Chat can also run on a different OpenAI-compatible provider than the reader
// (e.g. Groq: CHAT_BASE_URL=https://api.groq.com/openai/v1). Unset → Gemini.
if (process.env.CHAT_BASE_URL && !process.env.CHAT_API_KEY) throw new Error("CHAT_BASE_URL is set: CHAT_API_KEY must be set too");
const chatClient = process.env.CHAT_BASE_URL
  ? new OpenAI({ apiKey: process.env.CHAT_API_KEY, baseURL: process.env.CHAT_BASE_URL })
  : client;
const CHAT_PRICE = process.env.CHAT_MODEL
  ? { in: Number(process.env.CHAT_PRICE_IN_PER_MTOK), out: Number(process.env.CHAT_PRICE_OUT_PER_MTOK) }
  : undefined;
if (CHAT_PRICE && !(CHAT_PRICE.in > 0 && CHAT_PRICE.out > 0)) {
  throw new Error("CHAT_MODEL is set: CHAT_PRICE_IN_PER_MTOK / CHAT_PRICE_OUT_PER_MTOK must be set (> 0)");
}
const HISTORY_CHARS = 32_000; // ≈ 8k tokens of verbatim turns
const MAX_ROUNDS = 4;
const REGISTER_LINES = 60;
const CAP_MICROS = Number(process.env.DAILY_SPEND_CAP_USD ?? 20) * 1e6;

// Static, so the provider can cache it. Everything about the user goes after.
const SYSTEM = `You are noor. The user saves posts from Instagram, TikTok, X and YouTube, and notes; noor turns each into one thing to do, or nothing. You answer questions about THEIR saves, using the tools.

About you, for when they ask what you are or what you can do (answer these directly; they are not questions about their saves, so no tools and no "nothing saved"):
- You can find anything they saved by its words, including what was said in a video; list what's closing soon; list what's still waiting on them; list what they finished between two dates; and give the full detail of one save: why it matters, the key points, the deadline and where it was confirmed, requirements, the link, their note.
- You can suggest what to focus on, always labelled as a suggestion.
- You cannot tick, edit, delete or save things for them (they do that on the cards and with the + on the Up next screen), and you cannot search the web yet.

Rules:
1. For questions about their saves, answer from what the tools return. If nothing matches, say so plainly. Never present general knowledge as if it came from their saves.
2. A date is only a date when a save states it. When you give a deadline, use its due date and quote its due_phrase. Never compute or guess a deadline.
3. Every save you mention is cited with its marker, exactly [#n], using the n the tools gave you. Never cite a number you were not given.
4. You may recommend, but a recommendation must always be labelled. Anything that tells the user what to do, what to prioritise or what to focus on ("you should", "start with", "focus on", "I'd") is a recommendation. Write the facts first (what they saved, what is due and when) with no advice in them; then put the recommendation in its own final paragraph that starts exactly with "Suggestion:", based only on their saves, deadlines and interests. Example:
   Rent is due on 1 November ("November 1st") [#1], and you have a talk to watch about the tech industry [#2].

   Suggestion: pay the rent first, since it is the only thing with a date.
5. Be short: lead with the answer in two or three sentences. No headings, no bullet lists, no markdown. The saves you cite are shown to the user as cards under your answer, so do not repeat their details at length.
6. You cannot mark anything done, edit or delete it. If asked, say they can tap the save to open it and mark it done there.
7. For follow-ups like "that one" or "the second", use the saves already in this chat (listed below) and get_save for details.`;

/** Over the daily spend brake? Then chat waits, same as the reader. */
export async function overBudget(): Promise<boolean> {
  const r = await db.execute(sql`select micros from spend where day = current_date`);
  return Number(r.rows[0]?.micros ?? 0) >= CAP_MICROS;
}

export type Answer = { content: string; itemIds: string[] };

/**
 * Answer the newest user message in a chat. The caller has already verified
 * the chat belongs to userId and written the user's message (rule 8).
 */
export async function answer(userId: string, chatId: string): Promise<Answer> {
  const [[u], [chat], recent] = await Promise.all([
    db.select({ tz: users.timezone, interests: users.interests, name: users.name }).from(users).where(eq(users.id, userId)),
    db.select().from(chats).where(and(eq(chats.id, chatId), eq(chats.userId, userId))),
    db.select({ role: chatMessages.role, content: chatMessages.content }).from(chatMessages)
      .where(and(eq(chatMessages.chatId, chatId), eq(chatMessages.userId, userId)))
      .orderBy(desc(chatMessages.createdAt)).limit(60),
  ]);
  if (!chat) throw new Error("chat not found");

  const ctx: ToolCtx = { userId, tz: u.tz, register: [...chat.register] };
  const history = fitHistory(recent.reverse(), HISTORY_CHARS);

  // --- layers 2–4: about you, the summary, the saves already in this chat ---
  const known = ctx.register.length
    ? await db.select({ id: items.id, title: items.title, door: items.door, dueAt: items.dueAt }).from(items)
        .where(and(eq(items.userId, userId), inArray(items.id, ctx.register.slice(-REGISTER_LINES))))
    : [];
  const byId = new Map(known.map((r) => [r.id, r]));
  const registerLines = ctx.register.slice(-REGISTER_LINES).map((id) => {
    const r = byId.get(id);
    const n = ctx.register.indexOf(id) + 1;
    return r ? `[#${n}] ${r.title} (${r.door ?? "know"}${r.dueAt ? `, due ${localDay(r.dueAt, u.tz)}` : ""})` : `[#${n}] (deleted)`;
  });

  const about = [
    `Today is ${localDay(new Date(), u.tz)} (${u.tz}).`,
    u.name ? `The user's name is ${u.name}.` : "",
    u.interests.length ? `They told noor they care most about: ${u.interests.join(", ")}.` : "",
    // opened from a card's owl: "this" / "it" means that save, always [#1]
    chat.itemId ? `This chat is about save [#1]. "This", "it" and "the save" mean [#1]: call get_save with n 1 for its details before answering, and answer about it specifically.` : "",
    chat.summary ? `Earlier in this chat: ${chat.summary}` : "",
    registerLines.length ? `Saves already discussed in this chat:\n${registerLines.join("\n")}` : "",
  ].filter(Boolean).join("\n\n");

  const messages: OpenAI.Chat.ChatCompletionMessageParam[] = [
    { role: "system", content: `${SYSTEM}\n\n---\n\n${about}` },
    ...history.map((m) => ({ role: m.role as "user" | "assistant", content: m.content })),
  ];

  // --- the tool loop ---
  let text = "";
  for (let round = 0; round <= MAX_ROUNDS; round++) {
    const res = await chatClient.chat.completions.create({
      model: CHAT_MODEL,
      messages,
      tools: TOOLS,
      // the last round must answer with what it has
      tool_choice: round === MAX_ROUNDS ? "none" : "auto",
    });
    await meter(res.usage, CHAT_PRICE);
    const msg = res.choices[0]?.message;
    if (!msg) break;

    if (msg.tool_calls?.length && round < MAX_ROUNDS) {
      messages.push(msg);
      for (const call of msg.tool_calls) {
        if (call.type !== "function") continue;
        messages.push({ role: "tool", tool_call_id: call.id, content: await runTool(ctx, call.function.name, call.function.arguments) });
      }
      continue;
    }
    text = msg.content?.trim() ?? "";
    // never log the question or answer — only why there was no answer
    if (!text) console.warn("chat: empty answer", { round, finish: res.choices[0]?.finish_reason, toolCalls: msg.tool_calls?.length ?? 0 });
    break;
  }

  // --- the citation check: only numbers the server handed out ---
  const { content, cited } = checkCitations(text || "I couldn't work that out. Try asking another way.", (n) => n >= 1 && n <= ctx.register.length);

  if (ctx.register.length !== chat.register.length) {
    await db.update(chats).set({ register: ctx.register }).where(and(eq(chats.id, chatId), eq(chats.userId, userId)));
  }
  return { content, itemIds: cited.map((n) => ctx.register[n - 1]) };
}
