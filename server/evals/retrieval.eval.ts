// The retrieval eval: load a fixed library of saves for a throwaway user, run
// every query through Ask noor's real search_saves tool, and score whether the
// right saves come back in the top 5. No model calls, no cost: it measures the
// search the model is handed, which is the ceiling on what chat can answer.
//
//   pnpm eval:retrieval
//
// Writes evals/results/retrieval.md. The eval user is deleted at the end
// (every item, chat and token cascades with it).

import { randomBytes } from "node:crypto";
import { writeFileSync, mkdirSync } from "node:fs";
import { eq } from "drizzle-orm";
import { db } from "../src/models/index.ts";
import { items, users } from "../src/models/schema.ts";
import { runTool } from "../src/services/chat-tools.ts";
import { sha256 } from "../src/lib/session.ts";
import { QUERIES, SAVES, type Query } from "./retrieval.data.ts";

const K = 5;
const TZ = "Africa/Lagos";

const [user] = await db.insert(users).values({
  email: `eval-retrieval-${Date.now()}@noor.test`,
  timezone: TZ,
  captureTokenHash: sha256(randomBytes(32).toString("base64url")),
}).returning({ id: users.id });

type Result = { query: Query; got: string[]; recall: number; rr: number };

try {
  const inserted = await db.insert(items).values(SAVES.map((s) => ({
    userId: user.id,
    kind: "note",
    source: "note",
    status: "ready",
    door: s.door,
    title: s.title,
    action: s.action ?? null,
    caption: s.caption,
    transcript: s.transcript ?? null,
    userNote: s.note ?? null,
    summary: s.summary,
    tags: s.tags,
  }))).returning({ id: items.id });
  const keyOf = new Map(inserted.map((row, i) => [row.id, SAVES[i].key]));

  const results: Result[] = [];
  for (const query of QUERIES) {
    // A fresh chat per query: the register numbers start at 1, as in a new chat.
    const ctx = { userId: user.id, tz: TZ, register: [] as string[] };
    const out = JSON.parse(await runTool(ctx, "search_saves", JSON.stringify({ query: query.q, state: "any", limit: K })));
    if (out.error) throw new Error(`search_saves failed for "${query.q}": ${out.error}`);
    const got: string[] = out.saves.map((s: { n: number }) => keyOf.get(ctx.register[s.n - 1]) ?? "?");
    const found = query.gold.filter((g) => got.includes(g));
    const first = got.findIndex((g) => query.gold.includes(g));
    results.push({ query, got, recall: found.length / query.gold.length, rr: first < 0 ? 0 : 1 / (first + 1) });
  }

  const avg = (xs: number[]) => (xs.length ? xs.reduce((a, b) => a + b, 0) / xs.length : 0);
  const pct = (x: number) => `${Math.round(100 * x)}%`;
  const kinds = ["exact", "spoken", "synonym", "typo"] as const;
  const rowFor = (label: string, rs: Result[]) =>
    `| ${label} | ${rs.length} | ${pct(avg(rs.map((r) => r.recall)))} | ${avg(rs.map((r) => r.rr)).toFixed(2)} |`;

  const misses = results.filter((r) => r.recall < 1);
  const md = [
    "# Retrieval eval",
    "",
    `Ask noor's \`search_saves\` tool (Postgres full-text search, \`ts_rank_cd\`) · ${SAVES.length} saves · ${QUERIES.length} queries · top ${K} · run ${new Date().toISOString().slice(0, 10)}`,
    "",
    `| Query kind | Queries | Recall@${K} | MRR |`,
    "|---|---|---|---|",
    ...kinds.map((k) => rowFor(k, results.filter((r) => r.query.kind === k))),
    rowFor("**All**", results),
    "",
    "Recall@5: the share of the right saves that came back in the top 5. MRR: 1 divided by the rank of the first right save, averaged (1.00 means it was always first).",
    "",
    "## Misses",
    "",
    misses.length ? "| Query | Kind | Should find | Top 5 returned |" : "None.",
    misses.length ? "|---|---|---|---|" : "",
    ...misses.map((r) => `| \`${r.query.q}\` | ${r.query.kind} | ${r.query.gold.join(", ")} | ${r.got.join(", ") || "nothing"} |`),
    "",
  ].join("\n");

  mkdirSync(new URL("./results/", import.meta.url), { recursive: true });
  writeFileSync(new URL("./results/retrieval.md", import.meta.url), md);
  console.log(md);
} finally {
  await db.delete(users).where(eq(users.id, user.id));
}
process.exit(0);
