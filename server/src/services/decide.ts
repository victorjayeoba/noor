// The trust rules: what a model's reading is allowed to become. Prompts are
// guidance; these are the contract. Pure (no database, no model), so
// decide.check.ts runs without keys.

import type { Reading } from "./read.ts";
import { zonedToUtc } from "../lib/zone.ts";
import { parseDate, statesADate } from "../../../shared/date.ts";

export type Dated = { dueAt: Date | null; dateLabel: string | null; dateConfidence: Reading["date_confidence"] };

const NO_DATE: Dated = { dueAt: null, dateLabel: null, dateConfidence: "none" };

/** A day-only deadline means the END of that day where the user lives, not midnight UTC. */
export function toDue(s: string | null, tz: string): Date | null {
  if (!s) return null;
  const d = /^\d{4}-\d{2}-\d{2}$/.test(s) ? zonedToUtc(s, 23, 59, tz) : new Date(s);
  return Number.isNaN(d.getTime()) ? null : d;
}

/**
 * A date is only a date when the phrase it came from names one. Used for both the
 * post's reading and the official page's. statesADate exists because the model
 * once turned "before it closes" into 2027-01-01.
 */
export function dateFrom(r: Pick<Reading, "due_at" | "date_label" | "date_confidence">, tz: string): Dated {
  const dueAt = r.date_confidence !== "none" && statesADate(r.date_label) ? toDue(r.due_at, tz) : null;
  return dueAt ? { dueAt, dateLabel: r.date_label, dateConfidence: r.date_confidence } : NO_DATE;
}

/** An action exists only when the source implies one: no action → know, nothing owed. Only a do carries a date. */
export function decide(e: Reading, tz: string): Dated & { door: Reading["door"]; action: string | null } {
  let door = e.door;
  const action = door === "know" ? null : e.action?.trim() || null;
  if (!action) door = "know";
  return { door, action, ...(door === "do" ? dateFrom(e, tz) : NO_DATE) };
}

/** After the official page has had its say: a past date is dropped, then the user's own note can date a do. */
export function settleDate(d: Dated, door: Reading["door"], userNote: string | null, now: Date): Dated {
  if (d.dueAt && d.dueAt < now) d = NO_DATE;
  if (!d.dueAt && door === "do" && userNote) {
    const local = parseDate(userNote, now);
    if (local && local.date > now) return { dueAt: local.date, dateLabel: local.label, dateConfidence: "high" };
  }
  return d;
}
