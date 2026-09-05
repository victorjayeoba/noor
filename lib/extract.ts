// The extraction seam — docs/trd.md §7 and §11.
//
// M0: local heuristics, no network. M1: the body of `extract()` becomes one
// Claude call with the JSON schema in docs/prd.md §9. Nothing outside this file
// changes when that happens — that is the entire point of the seam.

import { parseDate, type ParsedDate } from "./date";

export type Destination = "calendar" | "list" | "memory";

export type Extraction = {
  title: string;
  destination: Destination;
  dueAt: Date | null;
  /** exact source phrase the date came from — the highlighter sweeps it */
  dateLabel: string | null;
  nextAction: string | null;
};

const ACTION_WORDS =
  /\b(apply|application|submit|send|renew|book|register|pay|finish|call|email|buy|return|deadline|due|interview|exam|appointment)\b/i;

// Trim leading filler so the title is the thing itself, not the sentence about it.
const LEAD = /^(?:the|my|a|an|i\s+(?:want|need|have)\s+to|remember\s+to|don'?t\s+forget\s+to)\s+/i;

function toTitle(text: string, date: ParsedDate | null): string {
  let t = text.trim();
  if (date) t = t.replace(date.label, ""); // the date is shown separately
  t = t
    .replace(/\b(closes|closing|due|deadline|is|on|by|at|in)\b\s*$/i, "")
    .replace(LEAD, "")
    .replace(/[\s,;.—-]+$/g, "")
    .trim();
  if (!t) return text.trim();
  return t.charAt(0).toUpperCase() + t.slice(1);
}

export function extract(text: string, now = new Date()): Extraction {
  const date = parseDate(text, now);
  const hasAction = ACTION_WORDS.test(text);

  // These four lines are the guarantee, not the prompt — docs/trd.md §7.
  // A model can return contradictory fields; the router still cannot emit a
  // reminder for a date that is absent or already gone.
  let destination: Destination = "memory";
  let dueAt: Date | null = date?.date ?? null;
  if (dueAt && dueAt.getTime() < new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime()) {
    dueAt = null;
  }
  if (dueAt) destination = "calendar";
  else if (hasAction) destination = "list";

  return {
    title: toTitle(text, date),
    destination,
    dueAt,
    dateLabel: dueAt ? (date?.label ?? null) : null,
    nextAction: hasAction && !dueAt ? toTitle(text, null) : null,
  };
}
