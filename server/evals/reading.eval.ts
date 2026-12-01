// The reading eval: run every case through the real model and the trust rules,
// then score the three things Noor promises. Costs a few cents of model spend
// (metered into `spend` like any other read). Needs server/.env.
//
//   pnpm eval:read
//
// Writes evals/results/reading.md. One run is one sample: models are not
// deterministic, so compare runs by their rates, not by single cases.

import { createHash } from "node:crypto";
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { read, MODEL } from "../src/services/read.ts";
import { decide, settleDate, toDue } from "../src/services/decide.ts";
import { localDay } from "../src/lib/zone.ts";
import { CASES, NOW, TZ, type Case } from "./reading.cases.ts";

type Row = {
  c: Case;
  door: string | null;
  action: string | null;
  rawDue: string;    // the model's own date, before the rules
  finalDue: string;  // after decide() and settleDate()
  label: string | null;
  doorOk: boolean;
  dueOk: boolean;
};

const day = (d: Date | null) => (d ? localDay(d, TZ) : "none");

async function run(c: Case): Promise<Row> {
  const e = await read({
    caption: c.caption, transcript: c.transcript ?? null, author: null, image: null,
    userNote: c.note ?? null, platform: c.platform, now: NOW,
  });
  if (!e) return { c, door: null, action: null, rawDue: "none", finalDue: "none", label: null, doorOk: false, dueOk: false };
  const d = decide(e, TZ);
  const final = settleDate(d, d.door, c.note ?? null, NOW);
  const finalDue = day(final.dueAt);
  return {
    c, door: d.door, action: d.action, rawDue: day(toDue(e.due_at, TZ)), finalDue, label: final.dateLabel,
    doorOk: !c.door || d.door === c.door,
    dueOk: c.due.includes(finalDue),
  };
}

const pct = (n: number, of: number) => (of ? `${Math.round((100 * n) / of)}%` : "n/a");

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));
// Gemini's free tier allows 10 requests a minute: pace under it, and wait out a 429 if one lands anyway.
const PACE_MS = 6_500;

// Each finished case is cached by model and case content, so a run cut short by a
// daily quota resumes where it stopped. `--fresh` ignores the cache.
type Cached = Omit<Row, "c" | "doorOk" | "dueOk">;
const CACHE = new URL("./results/.reading-cache.json", import.meta.url);
const cache: Record<string, Cached> = process.argv.includes("--fresh") || !existsSync(CACHE) ? {} : JSON.parse(readFileSync(CACHE, "utf8"));
const keyFor = (c: Case) => `${MODEL}:${createHash("sha256").update(JSON.stringify(c)).digest("hex").slice(0, 16)}`;
const score = (c: Case, r: Cached): Row => ({ c, ...r, doorOk: !!r.door && (!c.door || r.door === c.door), dueOk: !!r.door && c.due.includes(r.finalDue) });

/** null when the provider's quota is spent: retrying for hours is not an eval. */
async function runPaced(c: Case): Promise<Row | null> {
  for (let attempt = 1; ; attempt++) {
    try {
      return await run(c);
    } catch (err) {
      const e = err as { status?: number; message?: string; error?: unknown };
      if (e.status !== 429) throw err;
      if (/per ?day/i.test(`${e.message} ${JSON.stringify(e.error ?? "")}`) || attempt === 3) return null;
      await sleep(40_000);
    }
  }
}

const rows: Row[] = [];
let stoppedAt: string | null = null;
mkdirSync(new URL("./results/", import.meta.url), { recursive: true });
for (const c of CASES) {
  const hit = cache[keyFor(c)];
  if (hit) { rows.push(score(c, hit)); continue; }
  const row = await runPaced(c);
  if (!row) { stoppedAt = c.id; break; }
  const { c: _c, doorOk: _d, dueOk: _u, ...keep } = row;
  cache[keyFor(c)] = keep;
  writeFileSync(CACHE, JSON.stringify(cache, null, 1));
  rows.push(row);
  process.stdout.write(".");
  await sleep(PACE_MS);
}
console.log();

const withDoor = rows.filter((r) => r.c.door);
const stated = rows.filter((r) => !r.c.due.includes("none"));
const undated = rows.filter((r) => r.c.due.length === 1 && r.c.due[0] === "none");
const invented = undated.filter((r) => r.finalDue !== "none");
const rawInvented = undated.filter((r) => r.rawDue !== "none");
const failedReads = rows.filter((r) => r.door === null);
const passed = rows.filter((r) => r.doorOk && r.dueOk);

const metrics: [string, string, string][] = [
  ["Cases passed (door and date both right)", `${passed.length}/${rows.length}`, pct(passed.length, rows.length)],
  ["Door accuracy (cases with one right door)", `${withDoor.filter((r) => r.doorOk).length}/${withDoor.length}`, pct(withDoor.filter((r) => r.doorOk).length, withDoor.length)],
  ["Stated deadlines found, right day", `${stated.filter((r) => r.dueOk).length}/${stated.length}`, pct(stated.filter((r) => r.dueOk).length, stated.length)],
  ["**Invented deadlines** (after the trust rules)", `${invented.length}/${undated.length}`, pct(invented.length, undated.length)],
  ["Dates the model proposed where none was stated (before the rules)", `${rawInvented.length}/${undated.length}`, pct(rawInvented.length, undated.length)],
  ["Failed reads", `${failedReads.length}/${rows.length}`, pct(failedReads.length, rows.length)],
];

const misses = rows.filter((r) => !(r.doorOk && r.dueOk));
const md = [
  "# Reading eval",
  "",
  `Model \`${MODEL}\` · ${rows.length} of ${CASES.length} cases · run ${new Date().toISOString().slice(0, 10)} · "today" fixed at ${NOW.toISOString().slice(0, 10)} in ${TZ}`,
  "",
  stoppedAt ? `> **Partial run.** The provider's daily quota ran out at \`${stoppedAt}\`. Run again later: finished cases are cached and skipped.\n` : "",
  "| Metric | Count | Rate |",
  "|---|---|---|",
  ...metrics.map(([m, n, p]) => `| ${m} | ${n} | ${p} |`),
  "",
  "## Misses",
  "",
  misses.length ? "| Case | Expected | Got | Model's raw date | Action |" : "None.",
  misses.length ? "|---|---|---|---|---|" : "",
  ...misses.map((r) =>
    `| \`${r.c.id}\` | ${r.c.door ?? "either"} · ${r.c.due.join(" or ")} | ${r.door ?? "read failed"} · ${r.finalDue} | ${r.rawDue} | ${r.action ?? ""} |`),
  "",
].join("\n");

writeFileSync(new URL("./results/reading.md", import.meta.url), md);
console.log(md);
process.exit(0); // the db pool (spend metering) would keep the process alive
