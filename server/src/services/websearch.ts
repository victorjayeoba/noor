// Web search for the official page a to-do needs ("Apply for Chevening" →
// chevening.org), when the post doesn't give one. Tavily: 1,000 free searches a
// month, no card. It only ever calls Tavily's fixed host; the result PAGES are
// fetched later through the SSRF guard (lib/safe-fetch.ts), never here.
// docs/superpowers/specs/2026-10-25-action-points-design.md

import { sql } from "drizzle-orm";
import { db } from "../models/index.ts";

export type WebResult = { title: string; url: string; snippet: string };

const MICROS_PER_SEARCH = 8_000; // $0.008 — Tavily pay-as-you-go, metered even on the free tier

/** Up to 5 results, or [] when there is no key or anything fails — the save still reads fine without it. */
export async function webSearch(query: string): Promise<WebResult[]> {
  const key = process.env.TAVILY_API_KEY;
  if (!key) return [];
  try {
    const res = await fetch("https://api.tavily.com/search", {
      method: "POST",
      headers: { authorization: `Bearer ${key}`, "content-type": "application/json" },
      body: JSON.stringify({ query: query.slice(0, 300), max_results: 5, search_depth: "basic" }),
      signal: AbortSignal.timeout(15_000),
    });
    if (!res.ok) throw new Error(`tavily ${res.status}`);
    const j = (await res.json()) as { results?: { title?: string; url?: string; content?: string }[] };
    await db.execute(sql`
      insert into spend (day, micros) values (current_date, ${MICROS_PER_SEARCH})
      on conflict (day) do update set micros = spend.micros + excluded.micros`);
    return (j.results ?? [])
      .filter((r) => typeof r.url === "string" && r.url.startsWith("https://"))
      .map((r) => ({ title: (r.title ?? "").slice(0, 200), url: r.url!, snippet: (r.content ?? "").slice(0, 400) }));
  } catch (err) {
    console.warn("websearch failed:", String(err).slice(0, 200));
    return [];
  }
}
