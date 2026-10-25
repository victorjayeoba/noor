// `pnpm --filter @noor/server check`. Lagos has no DST; London switches on 2026-10-25.
import assert from "node:assert/strict";
import { localDay, addDays, zonedToUtc, reminderTimes } from "./zone.ts";

assert.equal(localDay(new Date("2026-10-07T23:30:00Z"), "Africa/Lagos"), "2026-10-08", "Lagos is UTC+1");
assert.equal(localDay(new Date("2026-10-07T23:30:00Z"), "UTC"), "2026-10-07");
assert.equal(addDays("2026-10-30", 3), "2026-11-02");
assert.equal(addDays("2026-03-01", -1), "2026-02-28");

assert.equal(zonedToUtc("2026-10-08", 9, 0, "Africa/Lagos").toISOString(), "2026-10-08T08:00:00.000Z");
// the DST line: 09:00 London is 08:00Z in BST and 09:00Z in GMT
assert.equal(zonedToUtc("2026-10-24", 9, 0, "Europe/London").toISOString(), "2026-10-24T08:00:00.000Z");
assert.equal(zonedToUtc("2026-10-26", 9, 0, "Europe/London").toISOString(), "2026-10-26T09:00:00.000Z");

const due = zonedToUtc("2026-10-30", 23, 59, "Europe/London");
assert.deepEqual(
  reminderTimes(due, "Europe/London", new Date("2026-10-07T00:00:00Z")).map((d) => d.toISOString()),
  ["2026-10-23T08:00:00.000Z", "2026-10-29T09:00:00.000Z", "2026-10-30T08:00:00.000Z"],
  "T-7 09:00 (BST), T-1 09:00 (GMT), T-0 08:00"
);
assert.equal(
  reminderTimes(due, "Europe/London", new Date("2026-10-29T12:00:00Z")).length, 1,
  "rows already in the past at capture are skipped"
);

console.log("zone: all checks passed");
