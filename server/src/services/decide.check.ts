import assert from "node:assert/strict";
import { decide, settleDate } from "./decide.ts";
import type { Reading } from "./read.ts";

const TZ = "Africa/Lagos"; // UTC+1, no DST
const now = new Date("2026-12-01T12:00:00Z");

const reading = (r: Partial<Reading>): Reading => ({
  title: "t", summary: "s", key_points: [], tags: [], door: "do", action: "Apply for it",
  due_at: null, date_confidence: "none", date_label: null, follow_url: null, follow_why: null,
  effort: "quick", search_query: null, link_label: null, ...r,
});
const dated = { due_at: "2026-12-15", date_confidence: "high" as const, date_label: "Applications close 15 December 2026" };

// A know owes nothing: no action and no date, whatever the model wrote.
let d = decide(reading({ door: "know", action: "Watch it", ...dated }), TZ);
assert.deepEqual([d.door, d.action, d.dueAt], ["know", null, null]);

// A do with no real action is demoted to know, and loses its date.
d = decide(reading({ action: "   ", ...dated }), TZ);
assert.deepEqual([d.door, d.action, d.dueAt], ["know", null, null]);

// A date the source never named is dropped ("before it closes" was once read as 2027-01-01).
d = decide(reading({ due_at: "2027-01-01", date_confidence: "medium", date_label: "before it closes" }), TZ);
assert.equal(d.dueAt, null);
assert.equal(d.dateConfidence, "none");

// A day-only deadline is the END of that day where the user lives: 23:59 Lagos = 22:59 UTC.
d = decide(reading(dated), TZ);
assert.equal(d.dueAt?.toISOString(), "2026-12-15T22:59:00.000Z");
assert.equal(d.dateLabel, "Applications close 15 December 2026");

// A deadline already past is dropped, so it never pushes.
const past = { dueAt: new Date("2026-11-20T22:59:00Z"), dateLabel: "closes 20 November", dateConfidence: "high" as const };
assert.equal(settleDate(past, "do", null, now).dueAt, null);

// The user's own note dates a do with no source date...
const fromNote = settleDate({ dueAt: null, dateLabel: null, dateConfidence: "none" }, "do", "deadline is march 1", now);
assert.ok(fromNote.dueAt && fromNote.dueAt > now, "note date is in the future");
assert.equal(fromNote.dateConfidence, "high");

// ...but never a know, and never over a date the source stated.
assert.equal(settleDate({ dueAt: null, dateLabel: null, dateConfidence: "none" }, "know", "deadline is march 1", now).dueAt, null);
assert.equal(settleDate(d, "do", "deadline is march 1", now).dueAt, d.dueAt);

console.log("decide: all checks passed");
