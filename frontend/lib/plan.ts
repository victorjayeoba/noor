// Today, grouped as a plan. The server sends the ranked open action points;
// this decides which group each one goes in. Two groups, nothing else:
//
//   DEADLINES    every dated to-do, soonest first — the ones you can miss.
//                Today shows the first FOLD; the rest open with "show more".
//   QUICK WINS   undated, under 15 minutes — easy momentum (up to 3)
//
// Everything else waits in Saves. (Grouping by goals was tried and dropped,
// 2026-10-25: too much on one screen.)

import type { ItemDTO } from "@shared/types";

export type PlanGroup = { key: string; label: string; rows: ItemDTO[] };

/** How many of a group show before "show more": the soonest deadlines are the point. */
export const FOLD = 3;

export function plan(items: ItemDTO[]): PlanGroup[] {
  // the server already ranks dated first, soonest first — kept as given
  const groups: PlanGroup[] = [
    { key: "deadlines", label: "DEADLINES", rows: items.filter((r) => r.dueAt) },
    { key: "quick", label: "QUICK WINS · UNDER 15 MIN", rows: items.filter((r) => !r.dueAt && r.effort === "quick").slice(0, 3) },
  ];
  return groups.filter((g) => g.rows.length > 0);
}
