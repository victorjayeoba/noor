// `pnpm --filter @noor/server check`
import assert from "node:assert/strict";
import { markers, checkCitations, fitHistory, NOTHING } from "./cite.ts";

assert.deepEqual(markers("A [#2] and B [#12], A again [#2]."), [2, 12]);
assert.deepEqual(markers("no citations here"), []);
assert.deepEqual(markers("adjacent [#1][#3]"), [1, 3]);

const valid = (n: number) => n >= 1 && n <= 3;

// all valid: untouched
assert.deepEqual(checkCitations("Chevening closes 5 Nov [#2].", valid), { content: "Chevening closes 5 Nov [#2].", cited: [2] });

// one invented number among real ones: stripped, punctuation tidied
assert.deepEqual(checkCitations("Rent [#1] and a ghost [#9].", valid), { content: "Rent [#1] and a ghost.", cited: [1] });

// only invented numbers: the answer is replaced
assert.deepEqual(checkCitations("Your visa video [#7] is great.", valid), { content: NOTHING, cited: [] });

// no citations at all (e.g. "nothing matches", or small talk): left alone
assert.deepEqual(checkCitations("Nothing you've saved is about that.", valid), { content: "Nothing you've saved is about that.", cited: [] });

// a marker inside a Suggestion paragraph is checked like any other
assert.deepEqual(
  checkCitations("Two close soon [#1][#2].\n\nSuggestion: start with [#2].", valid),
  { content: "Two close soon [#1][#2].\n\nSuggestion: start with [#2].", cited: [1, 2] },
);

// history budget: newest kept, oldest dropped, order preserved
const msgs = [{ content: "a".repeat(50) }, { content: "b".repeat(50) }, { content: "c".repeat(50) }];
assert.deepEqual(fitHistory(msgs, 120).map((m) => m.content[0]), ["b", "c"]);
assert.deepEqual(fitHistory(msgs, 1000).map((m) => m.content[0]), ["a", "b", "c"]);
// the newest message survives even when it alone is over budget
assert.deepEqual(fitHistory([{ content: "x".repeat(500) }], 10).length, 1);

console.log("cite: all checks passed");
