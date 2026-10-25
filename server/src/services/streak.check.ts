import assert from "node:assert/strict";
import { settle, onDone, onDismiss, type Streak } from "./streak.ts";

const zero: Streak = { count: 0, on: null, advanced: false };
const D = "2026-10-07";

assert.deepEqual(onDone(zero, D), { count: 1, on: D, advanced: true }, "first done advances");
assert.deepEqual(onDone(onDone(zero, D), D), { count: 1, on: D, advanced: true }, "idempotent per day — phone + laptop");
assert.deepEqual(onDone(onDismiss(zero, D), D), { count: 1, on: D, advanced: true }, "dismiss then done still advances");
assert.deepEqual(onDismiss(onDone(zero, D), D), { count: 1, on: D, advanced: true }, "done then dismiss changes nothing");
assert.deepEqual(onDismiss({ count: 4, on: "2026-10-06", advanced: true }, D), { count: 4, on: D, advanced: false }, "dismiss-only day holds");

const s: Streak = { count: 5, on: "2026-10-04", advanced: true };
assert.deepEqual(settle(s, D, true), zero, "a gap day with items, ignored → break");
assert.deepEqual(settle(s, D, false), s, "a gap with nothing to do → hold");
assert.deepEqual(settle({ ...s, on: "2026-10-06" }, D, true), { ...s, on: "2026-10-06" }, "yesterday is not a gap");
assert.deepEqual(settle(zero, D, true), zero);

console.log("streak: all checks passed");
