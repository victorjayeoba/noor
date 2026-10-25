// acquire → read → post-conditions → update → reminders.
// Prompts are guidance; the post-conditions below are the contract.

import { and, eq, isNull, sql } from "drizzle-orm";
import { db } from "../models/index.ts";
import { items, users, reminders } from "../models/schema.ts";
import { acquire } from "./oembed.ts";
import { transcribe } from "./media.ts";
import { read, confirm, pick } from "./read.ts";
import { webSearch } from "./websearch.ts";
import { fetchPage, fetchImage, type Image } from "../lib/safe-fetch.ts";
import { reminderTimes, zonedToUtc } from "../lib/zone.ts";
import { parseDate, statesADate } from "../../../shared/date.ts";

const BACKOFF_MIN = [1, 5, 30, 120, 720]; // then dead-letter as 'failed'

/** A day-only deadline means the END of that day where the user lives, not midnight UTC. */
function toDue(s: string | null, tz: string): Date | null {
  if (!s) return null;
  const d = /^\d{4}-\d{2}-\d{2}$/.test(s) ? zonedToUtc(s, 23, 59, tz) : new Date(s);
  return Number.isNaN(d.getTime()) ? null : d;
}

/** Replace unsent reminders. Used on capture and when the user edits a date. */
export async function reschedule(itemId: string, dueAt: Date | null, tz: string, now = new Date()) {
  await db.delete(reminders).where(and(eq(reminders.itemId, itemId), isNull(reminders.sentAt)));
  if (!dueAt) return;
  const rows = reminderTimes(dueAt, tz, now).map((fireAt) => ({ itemId, fireAt }));
  if (rows.length) await db.insert(reminders).values(rows).onConflictDoNothing();
}

export async function run(id: string): Promise<void> {
  const [row] = await db.select().from(items).where(eq(items.id, id));
  if (!row) return;
  const [{ tz }] = await db.select({ tz: users.timezone }).from(users).where(eq(users.id, row.userId));

  try {
    const now = new Date();
    const social = row.url && row.source !== "web";
    const a = social ? await acquire(row.url!, row.source) : null;
    const caption = a?.caption ?? (row.url ? await fetchPage(row.url) : row.caption);
    if (!caption?.trim()) throw new Error("nothing to read");

    // The image goes to the model as bytes — the CDN may not serve the provider's fetcher.
    // The audio runs alongside it; a photo post just comes back null.
    const [image, transcript]: [Image | null, string | null] = await Promise.all([
      a?.thumbnail ? fetchImage(a.thumbnail).catch(() => null) : null,
      social ? transcribe(row.url!) : null,
    ]);
    if (image) {
      await db.execute(sql`
        insert into thumbs (item_id, type, bytes) values (${id}, ${image.type}, ${image.bytes})
        on conflict (item_id) do update set type = excluded.type, bytes = excluded.bytes`);
    }
    const base = {
      caption,
      transcript,
      author: a?.author ?? null,
      mediaType: a?.mediaType ?? (row.url ? "text" : null),
      thumbnail: image ? `/items/${id}/thumb` : null,
      updatedAt: now,
    };

    const e = await read({ caption, transcript, author: base.author, image, userNote: row.userNote, platform: row.source, now });
    if (!e) {
      // Rule 8: a degraded row beats a missing one. Still searchable on its caption.
      // Everything an EARLIER reading set is cleared, and its reminders go: a
      // know must never keep a deadline that pushes (rule 9, rule 11).
      await db.update(items).set({
        ...base, status: "ready", door: "know", title: row.title || caption.slice(0, 80), lastError: "read failed",
        action: null, actionAi: null, dueAt: null, dateLabel: null, dateConfidence: "none",
        sourceUrl: null, requirements: null, links: null, effort: null,
      }).where(eq(items.id, id));
      await reschedule(id, null, tz, now);
      return;
    }

    // --- post-conditions -----------------------------------------------------
    // An action exists only when the source implies one. No action → nothing owed.
    let door = e.door;
    const action = door === "know" ? null : e.action?.trim() || null;
    if (!action) door = "know";

    // A date is only a date when the source says so — and only a `do` carries one.
    // statesADate: the phrase it came from must actually name a date, or the
    // model invented it ("before it closes" → 2027-01-01, seen 2026-10-25).
    let dueAt = door === "do" && e.date_confidence !== "none" && statesADate(e.date_label) ? toDue(e.due_at, tz) : null;
    let dateLabel = dueAt ? e.date_label : null;
    let dateConfidence = dueAt ? e.date_confidence : "none";
    let sourceUrl: string | null = null;
    let requirements: string[] | null = null;
    let links: { label: string; url: string; foundBy: "post" | "search" }[] | null = null;

    // The page where the action is done: the one the post gives, else the
    // official one found by web search. A search result is only used if the
    // picker calls it official AND it loads through the SSRF guard — a wrong
    // "apply here" is as bad as a made-up deadline.
    let target: { url: string; foundBy: "post" | "search" } | null = null;
    if (door === "do" && action) {
      if (e.follow_url && /^https:\/\//i.test(e.follow_url)) target = { url: e.follow_url, foundBy: "post" };
      else if (e.search_query) {
        const results = await webSearch(e.search_query);
        const i = await pick(action, results);
        if (i !== null) target = { url: results[i].url, foundBy: "search" };
      }
    }

    // Confirm at the source. The page wins over the caption whenever the page states a date.
    if (target) {
      const label = e.link_label?.trim() || new URL(target.url).hostname.replace(/^www\./, "");
      // a link the post gave is kept even if it won't load; a searched one must load
      if (target.foundBy === "post") links = [{ label, url: target.url, foundBy: "post" }];
      try {
        const page = await fetchPage(target.url);
        if (target.foundBy === "search") links = [{ label, url: target.url, foundBy: "search" }];
        const c = await confirm({ caption: transcript ? `${caption}\n\n${transcript}` : caption, page, url: target.url, now });
        const d = c && c.date_confidence !== "none" && statesADate(c.date_label) ? toDue(c.due_at, tz) : null;
        if (c && d) {
          dueAt = d;
          dateLabel = c.date_label;
          dateConfidence = c.date_confidence;
          sourceUrl = target.url;
        }
        if (c?.requirements.length) requirements = c.requirements.slice(0, 5);
      } catch (err) {
        console.warn("follow failed", id, String(err).slice(0, 200)); // the caption's reading stands
      }
    }

    if (dueAt && dueAt < now) { dueAt = null; dateLabel = null; dateConfidence = "none"; }

    // Your own words are a source too.
    if (!dueAt && door === "do" && row.userNote) {
      const local = parseDate(row.userNote, now);
      if (local && local.date > now) { dueAt = local.date; dateLabel = local.label; dateConfidence = "high"; }
    }

    await db.update(items).set({
      ...base,
      status: "ready",
      title: e.title || caption.slice(0, 80),
      summary: e.summary,
      keyPoints: e.key_points.slice(0, 3),
      tags: e.tags.slice(0, 6),
      door,
      action,
      actionAi: action,
      dueAt, dateLabel, dateConfidence, sourceUrl, requirements, links,
      effort: door === "do" ? e.effort : null,
      lastError: null,
    }).where(eq(items.id, id));

    await reschedule(id, dueAt, tz, now);
  } catch (err) {
    const attempts = row.attempts + 1;
    const backoff = BACKOFF_MIN[attempts - 1];
    await db.update(items).set({
      status: backoff ? "pending" : "failed",
      attempts,
      nextAttemptAt: backoff ? new Date(Date.now() + backoff * 60_000) : null,
      lastError: err instanceof Error ? err.message.slice(0, 500) : "unknown",
      updatedAt: new Date(),
    }).where(eq(items.id, id));
  }
}
