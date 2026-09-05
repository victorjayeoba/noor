// What Noor says, and how it decides what you meant.
//
// M0: local rules. M1: `answer()` becomes the /api/ask call and `opener()` keeps
// its shape. The classification stays local either way — deciding whether you
// pasted a link or asked a question should never cost a round trip.

import { daysUntil, formatDate } from "./date";
import type { Item } from "./db";

export type Suggestion = { label: string; fill: string; photo?: boolean };

export type Msg = {
  id: string;
  role: "noor" | "you";
  text: string;
  /** cards handed over inside the message */
  itemIds?: string[];
  suggestions?: Suggestion[];
  /**
   * Set when Noor could not tell a save from a search. It asks instead of
   * picking — cheaper than saving junk and offering an undo afterwards.
   */
  choose?: { text: string };
  at: string;
};

export function msg(m: Omit<Msg, "id" | "at">): Msg {
  return { ...m, id: crypto.randomUUID(), at: new Date().toISOString() };
}

function partOfDay(d = new Date()): string {
  const h = d.getHours();
  return h < 12 ? "Morning" : h < 18 ? "Afternoon" : "Evening";
}

/**
 * The one message Noor opens with. Rule 6 says the interface goes quiet inside
 * the app — this is the deliberate exception, and it pays for itself by leading
 * with the fact rather than a greeting. It speaks once, then stops.
 */
export function opener(items: Item[], name?: string): Msg {
  const who = name ? `${partOfDay()}, ${name}.` : `${partOfDay()}.`;
  const ready = items.filter((i) => i.status === "ready");

  // Nothing at all — this is the moment that teaches the product.
  if (ready.length === 0) {
    return msg({
      role: "noor",
      text: `${who} Nothing saved yet.\n\nSend me anything you don't want to lose — a link, a screenshot, or something with a date on it.`,
      suggestions: [
        { label: "Try a link", fill: "https://www.chevening.org/scholarships/" },
        {
          label: "Try a deadline",
          fill: "Chevening scholarship closes 30 September",
        },
        { label: "Add a screenshot", fill: "", photo: true },
      ],
    });
  }

  const dated = ready
    .filter((i) => i.dueAt)
    .sort((a, b) => (a.dueAt ?? "").localeCompare(b.dueAt ?? ""));
  const next = dated[0];

  if (next) {
    const days = daysUntil(new Date(next.dueAt!));
    const when =
      days === 0 ? "today" : days === 1 ? "tomorrow" : `in ${days} days`;
    const tail = next.userNote
      ? `\n\nYour note: "${next.userNote}"`
      : next.nextAction
        ? `\n\nStill to do: ${next.nextAction}`
        : "";

    // Inside a week it leads. Beyond that it is context, not a warning.
    const lead =
      days <= 7
        ? `${who} ${next.title} closes ${when}.`
        : `${who} Nothing due this week. Next is ${next.title}, ${formatDate(new Date(next.dueAt!))}.`;

    return msg({ role: "noor", text: lead + tail, itemIds: [next.id] });
  }

  const listed = ready.filter((i) => i.door === "list").length;
  return msg({
    role: "noor",
    text:
      `${who} Nothing has a date on it.\n\n` +
      `${ready.length} saved` +
      (listed ? `, ${listed} still waiting on you.` : " and filed away."),
    suggestions: [
      { label: "What did I save?", fill: "What did I save this week?" },
    ],
  });
}

const QUESTION =
  /^(what|where|when|which|who|why|how|did|do|does|is|are|can|show|find|remind|tell)|\?\s*$/i;

const ACTIONISH =
  /(apply|apply to|submit|send|email|call|book|buy|renew|register|pay|finish|read|watch|remember|remind|deadline|due|closes|interview|exam|appointment|meeting)/i;

export type Intent = "query" | "capture";

export type Read = {
  intent: Intent;
  /**
   * False when the text genuinely reads both ways — a bare noun with no verb,
   * no date and no link ("theology") is as likely a search as a note.
   */
  confident: boolean;
};

/**
 * Work out what the user meant.
 *
 * M0: heuristics, and honest about their limits — `confident: false` means
 * Noor should ASK rather than pick. M1: this becomes part of the Claude call,
 * which reads intent properly, and `confident` carries the model's own
 * certainty. Everything downstream already branches on that field, so the swap
 * changes this function and nothing else.
 */
export function classify(text: string): Read {
  const t = text.trim();

  // A link is never a question.
  if (/https?:\/\/\S+/i.test(t)) return { intent: "capture", confident: true };
  if (QUESTION.test(t)) return { intent: "query", confident: true };

  // A verb or a date means they are telling Noor about something to keep.
  if (ACTIONISH.test(t)) return { intent: "capture", confident: true };
  if (/\d{1,2}[/.-]\d{1,2}|(jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)/i.test(t))
    return { intent: "capture", confident: true };

  // A real sentence is a thought worth keeping; a bare fragment is anyone's guess.
  const words = t.split(/\s+/).filter(Boolean).length;
  if (words >= 4) return { intent: "capture", confident: true };

  return { intent: "capture", confident: false };
}

/**
 * Pull the link out of a message so the rest becomes the note. "<url> — want to
 * apply" is one thought, and splitting it is what makes the note field
 * unnecessary here.
 */
export function splitCapture(text: string): { url?: string; note: string } {
  const m = text.match(/https?:\/\/\S+/i);
  if (!m) return { note: text.trim() };
  return {
    url: m[0],
    note: text.replace(m[0], "").replace(/^[\s—–-]+|[\s—–-]+$/g, "").trim(),
  };
}

const STOP = new Set([
  "what","where","when","which","who","why","how","did","do","does","is","are",
  "can","show","find","remind","tell","me","my","i","the","a","an","about",
  "saved","save","this","that","of","on","in","for","to","and","week","anything",
]);

/** M0 retrieval: keyword overlap. M1: Postgres full-text via /api/ask. */
export function answer(question: string, items: Item[]): Msg {
  const terms = question
    .toLowerCase()
    .replace(/[^\w\s]/g, " ")
    .split(/\s+/)
    .filter((w) => w.length > 2 && !STOP.has(w));

  const ready = items.filter((i) => i.status === "ready");
  const scored = ready
    .map((i) => {
      const hay = [i.title, i.summary, i.userNote, i.nextAction]
        .filter(Boolean)
        .join(" ")
        .toLowerCase();
      return { i, score: terms.filter((t) => hay.includes(t)).length };
    })
    .filter((s) => s.score > 0)
    .sort((a, b) => b.score - a.score)
    .slice(0, 4);

  if (terms.length === 0) {
    const recent = ready.slice(0, 3);
    return msg({
      role: "noor",
      text: `You have ${ready.length} things saved. Here are the latest.`,
      itemIds: recent.map((i) => i.id),
    });
  }

  if (scored.length === 0) {
    return msg({
      role: "noor",
      text: "Nothing here matches that. It might be worth saving.",
    });
  }

  const open = scored.filter(({ i }) => i.dueAt).length;
  return msg({
    role: "noor",
    text:
      `${scored.length} ${scored.length === 1 ? "thing" : "things"}.` +
      (open ? ` ${open} still ${open === 1 ? "has" : "have"} a date on it.` : ""),
    itemIds: scored.map(({ i }) => i.id),
  });
}

/**
 * ponytail: M0 scaffolding — asking the user is a stand-in for understanding.
 * Remove at M1. Claude reads the actual content and detects intent properly, so
 * `classify` will return confident on effectively everything and this branch
 * stops firing. If it is still appearing after M1, the extraction prompt is
 * wrong, not the user.
 *
 * Asked only when `classify` was not confident — never as a routine step.
 */
export function askIntent(text: string): Msg {
  return msg({
    role: "noor",
    text: `Save "${text}", or search for it?`,
    choose: { text },
  });
}

/** What Noor says when something finishes being read. */
export function filed(item: Item): Msg {
  if (item.status === "failed")
    return msg({
      role: "noor",
      text: "Couldn't read that one. Paste the text yourself and I'll take it.",
      itemIds: [item.id],
    });

  if (item.dueAt) {
    const days = daysUntil(new Date(item.dueAt));
    return msg({
      role: "noor",
      text: `${formatDate(new Date(item.dueAt))} — ${days} ${days === 1 ? "day" : "days"}. It's on the calendar and I'll remind you.`,
      itemIds: [item.id],
    });
  }
  if (item.door === "list")
    return msg({
      role: "noor",
      text: "No date on that one, so it's on your list. Tell me when it gets one.",
      itemIds: [item.id],
    });

  return msg({
    role: "noor",
    text: "Filed. Ask me about it whenever.",
    itemIds: [item.id],
  });
}
