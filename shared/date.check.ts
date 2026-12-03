// Self-check for shared/date.ts — run with `pnpm check` from the repo root.
// One of only two things in the product that earns a test (docs/trd.md §14):
// the onboarding countdown is the pitch, so a silent regression here is fatal.

import assert from "node:assert/strict";
import { parseDate, daysUntil, formatDate, statesADate } from "./date.ts";

// rule 9: a deadline's phrase must name a date, or the date was invented
for (const p of ["applications close 3 November", "due 30/09", "closes tomorrow", "closes this Friday", "early bird ends 8 Nov", "November 1st", "Applications close 15 December 2026", "apply by end of March", "submit by Sunday midnight", "registration closes in 2 weeks"])
  assert.equal(statesADate(p), true, `"${p}" names a date`);
for (const p of ["before it closes", "soon", "this month", "apply now", "limited spots", null, "", "come through Saturday", "Try it this weekend!", "this Friday", "see you tomorrow", "applications open in March", "Google Summer of Code 2027", "top 10 tips"])
  assert.equal(statesADate(p), false, `"${p}" does not name a date`);
console.log("  ok  statesADate");

// Fixed "now" so the suite cannot drift: Sunday 5 September 2027.
const NOW = new Date(2027, 8, 5);
const iso = (d: Date) =>
  `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(
    d.getDate()
  ).padStart(2, "0")}`;

const cases: [string, string | null, string?][] = [
  // [input, expected ISO date or null, expected label]
  ["the chevening scholarship, closes september 30", "2027-09-30", "september 30"],
  ["exam on sept 30th", "2027-09-30", "sept 30th"],
  ["due 30 september", "2027-09-30", "30 september"],
  ["rent due on the 30th of september", "2027-09-30", "30th of september"],
  ["closes end of september", "2027-09-30", "end of september"],
  ["starts beginning of october", "2027-10-01", "beginning of october"],
  ["applications close 2027-12-01", "2027-12-01", "2027-12-01"],
  ["visa appointment 30/09", "2027-09-30", "30/09"],
  ["deadline 01/12/2027", "2027-12-01", "01/12/2027"],
  ["submit it tomorrow", "2027-09-06", "tomorrow"],
  ["due today", "2027-09-05", "today"],
  ["meeting next friday", "2027-09-17", "next friday"],
  ["call on friday", "2027-09-10", "friday"],
  ["in 3 weeks", "2027-09-26", "in 3 weeks"],
  ["in 10 days", "2027-09-15", "in 10 days"],
  // a month already past this year rolls to next year
  ["deadline is march 1", "2028-03-01", "march 1"],
  // no date at all
  ["i want to stop losing links", null],
  ["remember what i read", null],
];

let failed = 0;
for (const [input, expected, label] of cases) {
  const got = parseDate(input, NOW);
  try {
    if (expected === null) {
      assert.equal(got, null, `expected no date in: "${input}"`);
    } else {
      assert.ok(got, `expected a date in: "${input}"`);
      assert.equal(iso(got.date), expected, `wrong date for: "${input}"`);
      if (label) assert.equal(got.label, label, `wrong label for: "${input}"`);
    }
    console.log(`  ok  ${input}`);
  } catch (e) {
    failed++;
    console.error(`FAIL  ${input}\n      ${(e as Error).message}`);
  }
}

// daysUntil counts calendar days, so DST cannot shave one off
assert.equal(daysUntil(new Date(2027, 8, 30), NOW), 25);
assert.equal(daysUntil(new Date(2027, 8, 5), NOW), 0);
// across the European DST change (last Sunday of October)
assert.equal(daysUntil(new Date(2027, 10, 1), new Date(2027, 9, 25)), 7);
console.log("  ok  daysUntil, including a DST boundary");

assert.equal(formatDate(new Date(2027, 8, 30)), "30 September");
console.log("  ok  formatDate");

if (failed) {
  console.error(`\n${failed} failed`);
  process.exit(1);
}
console.log("\nall date checks passed");
