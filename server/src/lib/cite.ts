// Ask noor's pure parts: citation markers and the history budget. No DB, no
// model — so cite.check.ts runs without keys.
//
// The model never sees or writes a uuid. Every save a tool returns gets a
// number n (its position in chats.register + 1) and the model cites [#n]. The
// citation check keeps only numbers the server handed out. docs/memory.md §7.

const MARKER = /\[#(\d{1,4})\]/g;

export const NOTHING = "Nothing you've saved matches that.";

/** Every [#n] in the text, in order of first appearance, deduplicated. */
export function markers(text: string): number[] {
  const seen = new Set<number>();
  for (const m of text.matchAll(MARKER)) seen.add(Number(m[1]));
  return [...seen];
}

/**
 * Keep markers whose n is in `valid`; strip the rest. If the answer cited
 * something and none of it was real, the whole answer is replaced — a
 * confident reply about saves that don't exist is worse than none.
 */
export function checkCitations(text: string, valid: (n: number) => boolean): { content: string; cited: number[] } {
  const all = markers(text);
  const cited = all.filter(valid);
  if (all.length && !cited.length) return { content: NOTHING, cited: [] };
  const content = text
    .replace(MARKER, (m, n) => (valid(Number(n)) ? m : ""))
    .replace(/[ \t]+([.,;:!?])/g, "$1") // "it  ." left behind by a stripped marker
    .replace(/[ \t]{2,}/g, " ")
    .trim();
  return { content, cited };
}

/**
 * The newest messages that fit in `budgetChars` (≈ tokens × 4), oldest first.
 * Always keeps the last message, even if it alone is over budget.
 */
export function fitHistory<T extends { content: string }>(newestLast: T[], budgetChars: number): T[] {
  const kept: T[] = [];
  let used = 0;
  for (let i = newestLast.length - 1; i >= 0; i--) {
    used += newestLast[i].content.length;
    if (kept.length && used > budgetChars) break;
    kept.unshift(newestLast[i]);
  }
  return kept;
}
