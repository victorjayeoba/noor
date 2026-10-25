// The model parses; code decides what happens. Post-conditions live in pipeline.ts.

import OpenAI from "openai";
import { zodResponseFormat } from "openai/helpers/zod";
import { z } from "zod";
import { sql } from "drizzle-orm";
import { db } from "../models/index.ts";
import { INTERESTS } from "../../../shared/types.ts";
import type { Image } from "../lib/safe-fetch.ts";

// Gemini through its OpenAI-compatible endpoint — the `openai` SDK, Chat Completions.
if (!process.env.GEMINI_API_KEY) throw new Error("GEMINI_API_KEY is not set");
export const client = new OpenAI({
  apiKey: process.env.GEMINI_API_KEY,
  baseURL: "https://generativelanguage.googleapis.com/v1beta/openai/",
});
// No default on purpose: pick a model with vision + structured outputs and set it in .env.
export const MODEL = process.env.GEMINI_MODEL!;
if (!MODEL) throw new Error("GEMINI_MODEL is not set");
// $ per million tokens == micro-dollars per token. Copy them from the model's pricing page.
// Zero would make every call free to the meter and switch the spend cap off silently.
const PRICE_IN = Number(process.env.GEMINI_PRICE_IN_PER_MTOK);
const PRICE_OUT = Number(process.env.GEMINI_PRICE_OUT_PER_MTOK);
if (!(PRICE_IN > 0 && PRICE_OUT > 0)) throw new Error("GEMINI_PRICE_IN_PER_MTOK / GEMINI_PRICE_OUT_PER_MTOK must be set (> 0)");

// Structured outputs are strict: every field required, absence is `null`.
// Array caps are enforced in pipeline.ts with .slice() rather than in the schema.
export const Reading = z.object({
  title: z.string().describe("the thing itself, max 80 chars, not a sentence about it"),
  summary: z.string().describe("why it matters: ONE sentence on the value to this person"),
  key_points: z.array(z.string()).describe("up to 3 short takeaways from the post and what was said in the video, each under 90 chars, so they never need to rewatch it"),
  tags: z.array(z.string()).describe("up to 6, lowercase, single words where possible"),
  door: z.enum(["do", "know"]),
  action: z.string().nullable().describe("the action point: verb first, specific, max 8 words; null for know"),
  due_at: z.string().nullable().describe("YYYY-MM-DD, or full ISO 8601 if a time is stated; null unless the source states a date"),
  date_confidence: z.enum(["high", "medium", "low", "none"]),
  date_label: z.string().nullable().describe("the EXACT phrase the date came from"),
  follow_url: z.string().nullable().describe("official https URL from the caption or on-screen text where a deadline can be confirmed; else null"),
  follow_why: z.string().nullable(),
});
export type Reading = z.infer<typeof Reading>;

export const Confirmed = z.object({
  due_at: z.string().nullable().describe("YYYY-MM-DD, or ISO 8601 if a time is stated; null if the page states none"),
  date_confidence: z.enum(["high", "medium", "low", "none"]),
  date_label: z.string().nullable().describe("the EXACT phrase on the page"),
  requirements: z.array(z.string()).describe("up to 5 concrete things the page says are needed, short"),
});
export type Confirmed = z.infer<typeof Confirmed>;

// Static, so the provider can cache the prefix. Today's date goes in the user turn, never here.
const READ_SYSTEM = `You read a post someone saved from social media and decide what, if anything, they owe it.

You watch it FOR them. They will not go back and watch the video; you pull out what matters so they don't have to.

Pick exactly one door:
- do: it implies a concrete thing to do in the world: an application to submit, a place to try, a technique to apply, a tool to set up, a habit to start. The action is the action point itself, never consuming the post.
- know: nothing is owed. Facts, inspiration, jokes, news, or a post whose only possible action would be to watch, read or check it out. action is null.

The action point: verb first, specific, at most 8 words, naming the actual thing.
  Good: "Apply for the Chevening Scholarship", "Try Kalakuta Café, Lekki", "Add a job queue for video uploads", "Do 3 sets of wall sits on leg day".
  Bad: "Watch the video on queues", "Check out this post", "Consider these tips", "Learn more about scholarships", "Watch the discussion on…".
Never use watch, view, check out, learn more or consider as the verb. If that is all you could write, the door is know. Choosing know is correct and common; never invent an obligation. If a post covers several options, name the single most specific one.

summary is why it matters: one sentence on the value to this person. key_points are up to 3 short takeaways, taken from the caption, the cover and what was said in the video, so they never need to rewatch it. A know still gets key_points.

A date is only a date when the source states a deadline or an event date: in the caption, in text on the image, or said out loud in the video transcript. "Closes", "due", "deadline", "ends", "applications close", or a dated event count. An invitation or a vague time does NOT: "try it this weekend", "come through Saturday", "soon", "this month" have no date. Never infer a deadline from urgency or tone. No stated date: due_at null, date_confidence "none". A day with no time: YYYY-MM-DD.

follow_url: only for a do whose post states or implies a deadline AND shows where to confirm it — a URL or domain in the caption, on-screen text, or spoken ("go to chevening dot org" is chevening.org). Write it as a full https URL. Never guess a URL that does not appear. Otherwise null.

Tags: lowercase. When the post fits any of these topics, include the topic word exactly: ${INTERESTS.join(", ")}.

The user's own note, when present, is the strongest signal about why they saved it.`;

const CONFIRM_SYSTEM = `You check a deadline against its official source. You get what a social media post claimed and the text of the page it pointed to. Return the deadline the PAGE states, with the exact phrase it came from. If the page states no deadline, due_at is null and date_confidence is "none". Never carry the post's date over.`;

/** Adds a call's cost to today's spend. `price` overrides for a different model (chat). */
export async function meter(u: OpenAI.CompletionUsage | undefined, price: { in: number; out: number } = { in: PRICE_IN, out: PRICE_OUT }) {
  if (!u) return;
  const micros = Math.round(u.prompt_tokens * price.in + u.completion_tokens * price.out);
  await db.execute(sql`
    insert into spend (day, micros) values (current_date, ${micros})
    on conflict (day) do update set micros = spend.micros + excluded.micros`);
}

type Content = OpenAI.Chat.ChatCompletionContentPart[];

async function ask<S extends z.ZodType>(schema: S, name: string, instructions: string, content: Content): Promise<z.infer<S> | null> {
  for (let attempt = 0; attempt < 2; attempt++) {
    try {
      const res = await client.chat.completions.parse({
        model: MODEL,
        messages: [{ role: "system", content: instructions }, { role: "user", content }],
        response_format: zodResponseFormat(schema, name),
      });
      await meter(res.usage);
      // parsed is null on a refusal or an unparseable answer — guard, never assert.
      const parsed = res.choices[0]?.message.parsed;
      if (parsed) return parsed as z.infer<S>;
    } catch (err) {
      if (err instanceof OpenAI.BadRequestError) throw err; // retrying won't help
    }
  }
  return null;
}

export function read(input: {
  caption: string; transcript: string | null; author: string | null; image: Image | null;
  userNote: string | null; platform: string; now: Date;
}): Promise<Reading | null> {
  const text = [
    `Today is ${input.now.toISOString().slice(0, 10)}.`,
    `From: ${input.platform}${input.author ? ` · @${input.author}` : ""}`,
    `Caption:\n${input.caption.slice(0, 8_000)}`,
    input.transcript ? `Said in the video (first 5 minutes):\n${input.transcript.slice(0, 8_000)}` : "",
    input.userNote ? `The user's own note: ${input.userNote}` : "",
  ].filter(Boolean).join("\n\n");

  const content: Content = input.image
    ? [
        { type: "image_url", image_url: { url: `data:${input.image.type};base64,${input.image.bytes.toString("base64")}` } },
        { type: "text", text },
      ]
    : [{ type: "text", text }];

  return ask(Reading, "reading", READ_SYSTEM, content);
}

export function confirm(input: { caption: string; page: string; url: string; now: Date }): Promise<Confirmed | null> {
  return ask(Confirmed, "confirmed", CONFIRM_SYSTEM, [{
    type: "text",
    text: `Today is ${input.now.toISOString().slice(0, 10)}.\n\nThe post said:\n${input.caption.slice(0, 4_000)}\n\nThe page at ${input.url}:\n${input.page}`,
  }]);
}
