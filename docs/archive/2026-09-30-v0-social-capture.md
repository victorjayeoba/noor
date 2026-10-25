# Noor v0 — Social Capture Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Share a post from the iOS share sheet — Instagram, TikTok or X, photo or video — and find it again months later by searching words instead of scrolling thumbnails.

**Architecture:** Next.js stays on Vercel as the frontend only. Everything else runs on the user's existing VPS: an Express API, Postgres on localhost, and a worker, all behind Caddy. Acquisition is three unauthenticated oEmbed calls — no account, no vendor, no API key. The read step is one Claude call over the caption plus the post's image. No video download in v0.

**Tech Stack:** TypeScript throughout. **Express 5**, Drizzle ORM, node-postgres, Zod, `@anthropic-ai/sdk`, Caddy, systemd. Checks are `node:assert` scripts, no test framework.

> **Express 5, not 4.** In v5 a rejected promise from an async handler is
> forwarded to the error middleware automatically. In v4 it is silently
> swallowed and the request hangs — which is exactly the failure you would spend
> an afternoon on. Pin `express@^5`.

---

## Context for the implementer

You have zero context for this codebase. Read these first, in order:

1. `docs/infrastructure.md` — **the authority for this plan.** Where everything runs, §4 acquisition, §7 the queue, §12 the ship order.
2. `CLAUDE.md` — ten hard rules. Rule 8 ("never lose an input") drives Task 6.
3. `docs/backend.md` — §2's three laws and §5.4's post-conditions still hold. Its file layout (§11) is superseded by this plan.
4. `lib/db.ts` — the localStorage store you replace in Task 9. Its exported signatures are a contract.

**Deliberately out of scope for v0.** Do not build, do not scaffold:
video download (yt-dlp), ffmpeg, transcription, reminders, the clock, cron,
push, email, voice, Google OAuth, Auth.js, the agent tool loop, embeddings,
`docs/memory.md` entirely, PWA manifest or service worker.

Task 10 exists for video and is explicitly **after ship**.

**Testing convention.** This repo has no test framework and wants none
(`docs/trd.md` §14). Checks are `node:assert` scripts named `*.check.ts` run via
a `pnpm` script, following `lib/date.check.ts`. Test pure functions. Verify HTTP
with `curl` against the stated expected output.

**Two rules that override convenience:**

- **Validate content, not status codes.** Every silent failure documented in
  `docs/infrastructure.md` §4 returns HTTP 200. A non-2xx must throw; an empty
  caption must fail loudly, never be stored.
- **Never shell out with a template string.** `execFile` with an args array
  only. The URL is user input.

**Commit after every task. Never use `--no-verify`.**

---

## File Structure

| File | Responsibility |
|---|---|
| `server/package.json` | **Create.** The VPS workspace package. |
| `server/src/db/schema.ts` | **Create.** Drizzle table. Single source of truth for columns. |
| `server/src/db/index.ts` | **Create.** The Drizzle client. Nothing else. |
| `server/src/session.ts` | **Create.** Cookie mint + verify + the Hono guard. |
| `server/src/session.check.ts` | **Create.** Assert check for the above. |
| `server/src/oembed.ts` | **Create.** URL → caption, author, image. All three platforms. |
| `server/src/oembed.check.ts` | **Create.** Assert check — pure parsing only, no network. |
| `server/src/read.ts` | **Create.** The one Claude call. |
| `server/src/pipeline.ts` | **Create.** Orchestration: acquire → read → update. |
| `server/src/api.ts` | **Create.** Express routes + CORS. |
| `server/src/worker.ts` | **Create.** The claim loop. |
| `server/Caddyfile` | **Create.** TLS + reverse proxy. |
| `server/*.service` | **Create.** Two systemd units. |
| `shared/types.ts` | **Create.** DTOs only. Pure types, no runtime, no build step. |
| `lib/api.ts` | **Create.** Frontend fetch wrapper. `credentials: 'include'`. |
| `lib/db.ts` | **Modify.** Same exports, backed by the API. |
| `drizzle.config.ts` | **Create.** Points at the server schema. |

The UI (`app/**`, `components/**`) is **not modified by any task.** If a task
tempts you to edit a component, stop and re-read Task 9.

---

## Task 1: The box — Postgres, Node, Caddy

**Files:** none (server provisioning)

- [ ] **Step 1: Check what is already there**

```bash
ssh <your-vps>
psql --version; node --version; caddy version; systemctl --version
```

Record which exist. Skip the corresponding step below for anything already
installed and working.

- [ ] **Step 2: Install what is missing**

```bash
sudo apt update
sudo apt install -y postgresql caddy
curl -fsSL https://deb.nodesource.com/setup_24.x | sudo -E bash -
sudo apt install -y nodejs
sudo npm i -g pnpm
```

- [ ] **Step 3: Create the database and a non-superuser role**

```bash
sudo -u postgres psql <<'SQL'
create user noor with password 'CHANGE_ME_LONG_RANDOM';
create database noor owner noor;
SQL
```

Postgres listens on localhost only by default. **Leave it that way.** Confirm:

```bash
sudo -u postgres psql -c "show listen_addresses;"
```
Expected: `localhost`. If it says `*`, edit `postgresql.conf` and restart —
nothing outside the box should ever reach 5432.

- [ ] **Step 4: Point a subdomain at the box**

Create an A record for `api.<your-domain>` → the VPS IP.

This must be a **subdomain of the same domain the frontend uses.** If the
frontend is at `noor.app`, the API must be `api.noor.app`. A different apex
domain breaks the cookie design in Task 4 and there is no good workaround.

- [ ] **Step 5: Caddy**

Create `/etc/caddy/Caddyfile`:

```
api.<your-domain> {
	reverse_proxy localhost:3001
}
```

```bash
sudo systemctl reload caddy
curl -sI https://api.<your-domain> | head -1
```
Expected: a response over HTTPS (502 is correct — nothing is listening yet).
Caddy provisions the certificate automatically.

- [ ] **Step 6: Verify and record**

Write the connection string down for Task 2's `.env`:
`postgresql://noor:CHANGE_ME_LONG_RANDOM@localhost:5432/noor`

No commit — nothing in the repo changed.

---

## Task 2: Schema

**Files:**
- Create: `server/package.json`, `server/tsconfig.json`
- Create: `server/src/db/schema.ts`, `server/src/db/index.ts`
- Create: `drizzle.config.ts`
- Modify: `pnpm-workspace.yaml`, `package.json`

- [ ] **Step 1: Create the workspace package**

Create `server/package.json`:

```json
{
  "name": "@noor/server",
  "private": true,
  "type": "module",
  "scripts": {
    "dev": "node --watch --experimental-strip-types src/api.ts",
    "api": "node --experimental-strip-types src/api.ts",
    "worker": "node --experimental-strip-types src/worker.ts",
    "check:session": "node --experimental-strip-types src/session.check.ts",
    "check:oembed": "node --experimental-strip-types src/oembed.check.ts"
  }
}
```

In `pnpm-workspace.yaml`, add:

```yaml
packages:
  - '.'
  - 'server'
```

- [ ] **Step 2: Install**

```bash
cd noor
pnpm --filter @noor/server add express@^5 cors cookie-parser drizzle-orm pg zod @anthropic-ai/sdk
pnpm --filter @noor/server add -D drizzle-kit @types/express @types/cors @types/cookie-parser @types/pg @types/node
```

- [ ] **Step 3: Write the schema**

Create `server/src/db/schema.ts`:

```ts
// The one table. Mirrors docs/backend.md §3.
//
// ponytail: single-tenant — no user_id, no users table. CLAUDE.md says single
// user (Victor). Add user_id and scope every query the day there is a second.

import { pgTable, uuid, text, integer, timestamp, index } from "drizzle-orm/pg-core";

export const items = pgTable(
  "items",
  {
    id: uuid("id").primaryKey().defaultRandom(),

    // what arrived
    kind: text("kind").notNull(),            // link | note | screenshot
    source: text("source").notNull(),        // instagram | tiktok | x | web | note | image
    mediaType: text("media_type"),           // photo | video | text | null until known
    url: text("url"),

    // what we found
    status: text("status").notNull().default("pending"), // pending | reading | ready | failed
    title: text("title").notNull().default(""),
    author: text("author"),
    thumbnail: text("thumbnail"),
    caption: text("caption"),                // the platform's own words
    userNote: text("user_note"),             // yours. the strongest retrieval signal.
    summary: text("summary"),
    keyPoints: text("key_points").array(),
    tags: text("tags").array(),

    // the doors — docs/backend.md §2 Law 3
    dueAt: timestamp("due_at", { withTimezone: true }),
    dateLabel: text("date_label"),
    nextAction: text("next_action"),

    // the queue — docs/infrastructure.md §7
    attempts: integer("attempts").notNull().default(0),
    nextAttemptAt: timestamp("next_attempt_at", { withTimezone: true }).defaultNow(),
    lastError: text("last_error"),

    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    index("items_recent").on(t.createdAt.desc()),
    index("items_claim").on(t.status, t.nextAttemptAt),
  ]
);

export type ItemRow = typeof items.$inferSelect;
```

- [ ] **Step 4: Write the client**

Create `server/src/db/index.ts`:

```ts
import { drizzle } from "drizzle-orm/node-postgres";
import pg from "pg";
import * as schema from "./schema.ts";

// localhost. The API and the database are on the same machine, which is the
// entire reason 5432 is not exposed to the internet. docs/infrastructure.md §1
export const db = drizzle(new pg.Pool({ connectionString: process.env.DATABASE_URL }), {
  schema,
});
```

- [ ] **Step 5: drizzle-kit config**

Create `drizzle.config.ts` at the repo root:

```ts
import type { Config } from "drizzle-kit";

export default {
  schema: "./server/src/db/schema.ts",
  out: "./server/drizzle",
  dialect: "postgresql",
  dbCredentials: { url: process.env.DATABASE_URL! },
} satisfies Config;
```

- [ ] **Step 6: Create `server/.env` on the box**

```
DATABASE_URL=postgresql://noor:...@localhost:5432/noor
NOOR_PASSWORD=<long random>
SESSION_SECRET=<openssl rand -hex 32>
CAPTURE_TOKEN=<openssl rand -hex 32>
ANTHROPIC_API_KEY=sk-ant-...
ALLOWED_ORIGIN=https://<your-domain>
COOKIE_DOMAIN=.<your-domain>
PORT=3001
```

Verify it is ignored: `git check-ignore server/.env` must print the path. If it
does not, add `.env` to `.gitignore` before going further.

- [ ] **Step 7: Push the schema**

```bash
cd noor && pnpm dlx dotenv-cli -e server/.env -- pnpm dlx drizzle-kit push
```
Expected: the CREATE TABLE statement, then `Changes applied`.

- [ ] **Step 8: Add the search column**

Drizzle does not model generated tsvector columns. Run once in `psql`:

```sql
alter table items add column search tsvector generated always as (
  setweight(to_tsvector('english', coalesce(title, '')),     'A') ||
  setweight(to_tsvector('english', coalesce(user_note, '')), 'A') ||
  setweight(to_tsvector('english', coalesce(caption, '')),   'B') ||
  setweight(to_tsvector('english', coalesce(summary, '')),   'B') ||
  setweight(to_tsvector('english', array_to_string(coalesce(tags, '{}'), ' ')), 'B')
) stored;

create index items_search_idx on items using gin (search);
```

`user_note` sits at weight `A` beside the title deliberately — it is your own
words about why the thing mattered, the strongest signal in the row.

- [ ] **Step 9: Verify**

```bash
psql $DATABASE_URL -c "select count(*) from items;"
```
Expected: `0`.

- [ ] **Step 10: Commit**

```bash
cd noor
git add server/package.json server/tsconfig.json server/src/db drizzle.config.ts pnpm-workspace.yaml pnpm-lock.yaml
git commit -m "feat: postgres schema on the vps"
```

---

## Task 3: Shared types

**Files:**
- Create: `shared/types.ts`

- [ ] **Step 1: Write it**

Create `shared/types.ts`:

```ts
// The API contract. TYPES ONLY — no runtime code, so both the Next.js app and
// the server import it with no build step and no transpilePackages.

export type MediaType = "photo" | "video" | "text";
export type Status = "pending" | "reading" | "ready" | "failed";
export type Door = "calendar" | "list" | "memory";

export type ItemDTO = {
  id: string;
  kind: "link" | "note" | "screenshot";
  source: string;
  mediaType: MediaType | null;
  url: string | null;
  status: Status;
  title: string;
  author: string | null;
  thumbnail: string | null;
  caption: string | null;
  userNote: string | null;
  summary: string | null;
  tags: string[] | null;
  dueAt: string | null;
  dateLabel: string | null;
  nextAction: string | null;
  door: Door | null;
  createdAt: string;
};

export type CaptureInput = { text?: string; url?: string; note?: string };
```

- [ ] **Step 2: Typecheck and commit**

```bash
cd noor && npx tsc --noEmit -p tsconfig.json
git add shared/types.ts && git commit -m "feat: shared api types"
```

---

## Task 4: Session cookie

Single user, one password. No Auth.js.

**Files:**
- Create: `server/src/session.ts`, `server/src/session.check.ts`

- [ ] **Step 1: Write the failing check**

Create `server/src/session.check.ts`:

```ts
// Self-check for session.ts — `pnpm --filter @noor/server check:session`.
// A security path, so it earns a test (docs/trd.md §14).

import assert from "node:assert/strict";

process.env.SESSION_SECRET = "test-secret-do-not-use";
process.env.NOOR_PASSWORD = "correct-horse-battery";

const { mintCookie, isValidCookie, isValidPassword } = await import("./session.ts");

const good = mintCookie();
assert.equal(isValidCookie(good), true, "fresh cookie must verify");
assert.equal(isValidCookie(""), false, "empty must fail");
assert.equal(isValidCookie("nonsense"), false, "garbage must fail");
assert.equal(isValidCookie(good + "x"), false, "tampered must fail");
assert.equal(isValidCookie(good.slice(0, -1)), false, "truncated must fail");
assert.doesNotThrow(() => isValidCookie("short"), "length mismatch must not throw");

assert.equal(isValidPassword("correct-horse-battery"), true);
assert.equal(isValidPassword("wrong"), false);
assert.equal(isValidPassword(undefined), false);

console.log("session: all checks passed");
```

- [ ] **Step 2: Run it to verify it fails**

```bash
cd noor && pnpm --filter @noor/server check:session
```
Expected: FAIL — `Cannot find module './session.ts'`.

- [ ] **Step 3: Write the implementation**

Create `server/src/session.ts`:

```ts
// One user, one password, one signed cookie.
//
// ponytail: a shared secret, not per-user credentials. Ceiling is exactly one
// user — replace with Auth.js + argon2id per docs/trd.md §4 when there are two.

import { createHmac, timingSafeEqual } from "node:crypto";
import type { Request, Response, NextFunction } from "express";

export const COOKIE = "noor_session";

export function mintCookie(): string {
  return createHmac("sha256", process.env.SESSION_SECRET!)
    .update("noor-session-v1")
    .digest("hex");
}

function safeEqual(a: string | undefined, b: string): boolean {
  if (!a) return false;
  const x = Buffer.from(a);
  const y = Buffer.from(b);
  // timingSafeEqual throws on unequal lengths, so guard first.
  if (x.length !== y.length) return false;
  return timingSafeEqual(x, y);
}

export const isValidCookie = (v: string | undefined) => safeEqual(v, mintCookie());
export const isValidPassword = (v: string | undefined) =>
  safeEqual(v, process.env.NOOR_PASSWORD!);

/** Express middleware. Every browser-facing route uses this. */
export function requireSession(req: Request, res: Response, next: NextFunction) {
  if (!isValidCookie(req.cookies?.[COOKIE])) {
    res.status(401).send("Unauthorized");
    return;
  }
  next();
}
```

- [ ] **Step 4: Run the check to verify it passes**

```bash
cd noor && pnpm --filter @noor/server check:session
```
Expected: `session: all checks passed`

- [ ] **Step 5: Commit**

```bash
git add server/src/session.ts server/src/session.check.ts
git commit -m "feat: session cookie with checks"
```

---

## Task 5: Acquisition — oEmbed, all three platforms

The heart of v0. Three unauthenticated calls, no account, no vendor.
See `docs/infrastructure.md` §4.

**Files:**
- Create: `server/src/oembed.ts`, `server/src/oembed.check.ts`

- [ ] **Step 1: Verify each endpoint by hand before writing code**

```bash
curl -s "https://www.instagram.com/api/v1/oembed/?url=https://www.instagram.com/p/DAxvKbFtgLA/" | head -c 400
curl -s "https://www.tiktok.com/oembed?url=https://www.tiktok.com/@tiktok/video/6718335390845095173" | head -c 400
curl -s "https://publish.x.com/oembed?url=https://x.com/X/status/1725089460381114780" | head -c 400
```

Expected: Instagram and TikTok return JSON with a `title` holding the caption.
X returns JSON whose `html` contains the tweet text in a `<p>`.

**If any returns HTML, an error, or a `title` that is not the caption**, stop
and record what it actually returned in the commit message. Do not invent a
replacement endpoint — write that platform's function to throw, and let the
other two ship.

- [ ] **Step 2: Write the failing check**

Create `server/src/oembed.check.ts` — pure parsing only, no network, so it
cannot fail because a platform is having a bad day:

```ts
// Self-check for oembed.ts parsing — `pnpm --filter @noor/server check:oembed`.
// No network: we test the pure functions, not the platforms.

import assert from "node:assert/strict";
import { detectPlatform, tweetTextFromHtml } from "./oembed.ts";

const platforms: [string, string][] = [
  ["https://www.instagram.com/p/ABC123/", "instagram"],
  ["https://instagram.com/reel/ABC123/", "instagram"],
  ["https://www.tiktok.com/@x/video/123", "tiktok"],
  ["https://vm.tiktok.com/ZMabc/", "tiktok"],
  ["https://x.com/user/status/1", "x"],
  ["https://twitter.com/user/status/1", "x"],
  ["https://example.com/article", "web"],
];
for (const [url, expected] of platforms) {
  assert.equal(detectPlatform(url), expected, `platform for ${url}`);
}

// X gives no title field — the text lives in the blockquote's <p>.
const html =
  '<blockquote class="twitter-tweet"><p lang="en" dir="ltr">' +
  'hello &amp; welcome <a href="https://t.co/x">pic</a></p>&mdash; X (@X)</blockquote>';
assert.equal(tweetTextFromHtml(html), "hello & welcome");
assert.equal(tweetTextFromHtml("<blockquote></blockquote>"), null, "no <p> → null");
assert.equal(tweetTextFromHtml(""), null, "empty → null");

console.log("oembed: all checks passed");
```

- [ ] **Step 3: Run it to verify it fails**

```bash
cd noor && pnpm --filter @noor/server check:oembed
```
Expected: FAIL — `Cannot find module './oembed.ts'`.

- [ ] **Step 4: Write the implementation**

Create `server/src/oembed.ts`:

```ts
// Caption, author and image for a public post. No account, no key, no vendor.
// Live-verified 2026-09-30 from a datacenter IP. docs/infrastructure.md §4.
//
// Instagram's endpoint is the undocumented internal one that embed.js uses, not
// the 2020-deprecated documented oEmbed. It powers every Instagram embed on the
// public web, which is why it keeps working — but it has no contract.

import type { MediaType } from "../../shared/types.ts";

export type Acquired = {
  platform: string;
  caption: string;
  author: string | null;
  thumbnail: string | null;
  mediaType: MediaType;
};

export function detectPlatform(url: string): string {
  try {
    const h = new URL(url).hostname.replace(/^www\./, "");
    if (/(^|\.)instagram\.com$/.test(h)) return "instagram";
    if (/(^|\.)tiktok\.com$/.test(h)) return "tiktok";
    if (/(^|\.)(x\.com|twitter\.com)$/.test(h)) return "x";
    return "web";
  } catch {
    return "web";
  }
}

/** X returns no `title` — the text is inside the blockquote's first <p>. */
export function tweetTextFromHtml(html: string): string | null {
  const m = html.match(/<p[^>]*>([\s\S]*?)<\/p>/);
  if (!m) return null;
  const text = m[1]
    .replace(/<br\s*\/?>/gi, "\n")
    .replace(/<[^>]+>/g, "")
    .replace(/&amp;/g, "&")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .trim();
  return text || null;
}

async function fetchJson(url: string): Promise<Record<string, unknown>> {
  const res = await fetch(url, {
    signal: AbortSignal.timeout(10_000),
    headers: { "user-agent": "noor/0.1" },
  });
  // Loud, always. A non-2xx must never become an empty caption.
  if (!res.ok) throw new Error(`oembed ${res.status}`);
  return (await res.json()) as Record<string, unknown>;
}

const str = (v: unknown): string | null =>
  typeof v === "string" && v.trim() ? v.trim() : null;

export async function acquire(url: string): Promise<Acquired> {
  const platform = detectPlatform(url);
  const q = encodeURIComponent(url);

  if (platform === "instagram") {
    const j = await fetchJson(`https://www.instagram.com/api/v1/oembed/?url=${q}`);
    const caption = str(j.title);
    if (!caption) throw new Error("instagram: no caption in response");
    return {
      platform,
      caption,
      author: str(j.author_name),
      thumbnail: str(j.thumbnail_url),
      // /reel/ is always video; /p/ is usually a photo or carousel.
      mediaType: /\/reel(s)?\//.test(url) ? "video" : "photo",
    };
  }

  if (platform === "tiktok") {
    const j = await fetchJson(`https://www.tiktok.com/oembed?url=${q}`);
    const caption = str(j.title);
    if (!caption) throw new Error("tiktok: no caption in response");
    return {
      platform,
      caption,
      author: str(j.author_name),
      thumbnail: str(j.thumbnail_url),
      // TikTok photo mode exists, but oEmbed does not distinguish it.
      // Both paths read identically in v0, so this costs nothing.
      mediaType: "video",
    };
  }

  if (platform === "x") {
    const j = await fetchJson(`https://publish.x.com/oembed?url=${q}`);
    const caption = tweetTextFromHtml(String(j.html ?? ""));
    if (!caption) throw new Error("x: no text in blockquote");
    return {
      platform,
      caption,
      author: str(j.author_name),
      thumbnail: null, // X oEmbed returns no thumbnail
      mediaType: "text",
    };
  }

  throw new Error(`no acquisition path for ${platform}`);
}
```

- [ ] **Step 5: Run the check to verify it passes**

```bash
cd noor && pnpm --filter @noor/server check:oembed
```
Expected: `oembed: all checks passed`

- [ ] **Step 6: Verify against the live endpoints once**

```bash
cd noor/server && node --experimental-strip-types -e "
  const { acquire } = await import('./src/oembed.ts');
  for (const u of [
    'https://www.instagram.com/p/DAxvKbFtgLA/',
    'https://www.tiktok.com/@tiktok/video/6718335390845095173',
  ]) console.log(await acquire(u));
"
```
Expected: two objects, each with a non-empty `caption` and a `thumbnail` URL.

- [ ] **Step 7: Commit**

```bash
git add server/src/oembed.ts server/src/oembed.check.ts
git commit -m "feat: oembed acquisition for instagram, tiktok and x"
```

---

## Task 6: The read step

One Claude call over caption + image. `docs/backend.md` §5.

**Files:**
- Create: `server/src/read.ts`

- [ ] **Step 1: Write it**

Create `server/src/read.ts`:

```ts
// The model's one appearance. It parses; code decides what happens next.
// docs/backend.md §2 Law 2.

import Anthropic from "@anthropic-ai/sdk";
import { z } from "zod";
import { zodOutputFormat } from "@anthropic-ai/sdk/helpers/zod";

const client = new Anthropic();

export const Extraction = z.object({
  title: z.string().describe("the thing itself, max 80 chars, not a sentence about it"),
  summary: z.string().describe("two sentences on what this is actually useful for"),
  key_points: z.array(z.string()).max(5),
  tags: z.array(z.string()).max(6).describe("lowercase, single words where possible"),
  due_at: z.string().nullable().describe("ISO 8601 date, or null if the source states none"),
  date_confidence: z.enum(["high", "medium", "low", "none"]),
  date_label: z.string().nullable().describe("the EXACT phrase the date came from"),
  next_action: z.string().nullable().describe("what the user must DO, or null"),
});

export type Extracted = z.infer<typeof Extraction>;

const SYSTEM = `You read things a person saved from social media so they can find them again months later.

Return the thing itself, not a description of it. "Three cafés in Lagos with real wifi", never "A TikTok video about cafés".

You are given the caption and usually one image — for a video that image is the cover frame, which normally carries the hook text. Read the text in the image; on short-form video it often says more than the caption does.

A date is only a date when the source states one. Never infer a deadline from context, urgency or tone. No stated date means due_at is null and date_confidence is "none".

The user's own note, when present, is the strongest signal about why this mattered. Weight it above everything else.`;

export async function read(input: {
  caption: string;
  author: string | null;
  thumbnail: string | null;
  userNote: string | null;
  url: string | null;
  platform: string;
  now: Date;
}): Promise<Extracted | null> {
  const prompt = [
    `Today is ${input.now.toISOString().slice(0, 10)}.`,
    `From: ${input.platform}${input.author ? ` · @${input.author}` : ""}`,
    input.url ? `URL: ${input.url}` : "",
    `Caption:\n${input.caption.slice(0, 8_000)}`,
    input.userNote ? `The user's own note: ${input.userNote}` : "",
  ]
    .filter(Boolean)
    .join("\n\n");

  const content: Anthropic.ContentBlockParam[] = input.thumbnail
    ? [
        { type: "image", source: { type: "url", url: input.thumbnail } },
        { type: "text", text: prompt },
      ]
    : [{ type: "text", text: prompt }];

  for (let attempt = 0; attempt < 2; attempt++) {
    try {
      const res = await client.messages.parse({
        model: "claude-opus-5",
        max_tokens: 2000,
        system: SYSTEM,
        messages: [{ role: "user", content }],
        output_config: { format: zodOutputFormat(Extraction) },
      });
      // parsed_output is null when parsing failed — guard, never assert.
      if (res.parsed_output) return res.parsed_output;
    } catch (err) {
      if (err instanceof Anthropic.BadRequestError) throw err; // retrying won't help
    }
  }
  return null;
}
```

- [ ] **Step 2: Verify against one real post**

```bash
cd noor/server && node --experimental-strip-types -e "
  const { acquire } = await import('./src/oembed.ts');
  const { read } = await import('./src/read.ts');
  const a = await acquire('https://www.tiktok.com/@tiktok/video/6718335390845095173');
  console.log(await read({ ...a, userNote: null, url: null, now: new Date() }));
"
```
Expected: an object with a real `title`, `summary`, and a `tags` array.

- [ ] **Step 3: Commit**

```bash
git add server/src/read.ts && git commit -m "feat: the read step"
```

---

## Task 7: Pipeline and worker

**Files:**
- Create: `server/src/pipeline.ts`, `server/src/worker.ts`

- [ ] **Step 1: Write the pipeline**

Create `server/src/pipeline.ts`:

```ts
// acquire → read → post-conditions → update. No model decides what happens to
// the row; these functions do. docs/backend.md §5.4.

import { eq } from "drizzle-orm";
import { db } from "./db/index.ts";
import { items } from "./db/schema.ts";
import { acquire } from "./oembed.ts";
import { read } from "./read.ts";
import { parseDate } from "../../lib/date.ts";

const BACKOFF_MIN = [1, 5, 30, 120, 720]; // minutes, then dead-letter

export async function process(id: string): Promise<void> {
  const [row] = await db.select().from(items).where(eq(items.id, id));
  if (!row) return;

  try {
    const now = new Date();

    const a = row.url ? await acquire(row.url) : null;
    const caption = a?.caption ?? row.caption ?? row.title;
    if (!caption?.trim()) throw new Error("nothing to read");

    const e = await read({
      caption,
      author: a?.author ?? null,
      thumbnail: a?.thumbnail ?? null,
      userNote: row.userNote,
      url: row.url,
      platform: row.source,
      now,
    });

    if (!e) {
      // Rule 8: a degraded row beats a missing one — still searchable on caption.
      await db
        .update(items)
        .set({
          status: "ready",
          caption,
          author: a?.author,
          thumbnail: a?.thumbnail,
          mediaType: a?.mediaType,
          lastError: "read failed",
          updatedAt: now,
        })
        .where(eq(items.id, id));
      return;
    }

    // --- post-conditions. Prompts are guidance; these lines are the contract.
    let dueAt: Date | null = e.due_at ? new Date(e.due_at) : null;
    if (dueAt && Number.isNaN(dueAt.getTime())) dueAt = null;
    if (dueAt && e.date_confidence === "none") dueAt = null;
    if (dueAt && dueAt.getTime() < new Date(now.toDateString()).getTime()) dueAt = null;

    // lib/date.ts is real and free. If the model found no date but your own
    // words contain one, believe yourself.
    let dateLabel = dueAt ? e.date_label : null;
    if (!dueAt && row.userNote) {
      const local = parseDate(row.userNote, now);
      if (local) {
        dueAt = local.date;
        dateLabel = local.label;
      }
    }

    await db
      .update(items)
      .set({
        status: "ready",
        title: e.title || caption.slice(0, 80),
        caption,
        author: a?.author,
        thumbnail: a?.thumbnail,
        mediaType: a?.mediaType,
        summary: e.summary,
        keyPoints: e.key_points,
        tags: e.tags,
        dueAt,
        dateLabel,
        nextAction: e.next_action,
        lastError: null,
        updatedAt: now,
      })
      .where(eq(items.id, id));
  } catch (err) {
    const attempts = row.attempts + 1;
    const backoff = BACKOFF_MIN[attempts - 1];
    await db
      .update(items)
      .set({
        status: backoff ? "pending" : "failed",
        attempts,
        nextAttemptAt: backoff ? new Date(Date.now() + backoff * 60_000) : null,
        lastError: err instanceof Error ? err.message.slice(0, 500) : "unknown",
        updatedAt: new Date(),
      })
      .where(eq(items.id, id));
  }
}
```

- [ ] **Step 2: Write the worker**

Create `server/src/worker.ts`:

```ts
// The queue is the items table. docs/infrastructure.md §7.
// ponytail: one process, polling every 5s. FOR UPDATE SKIP LOCKED is here so a
// second worker cannot double-claim — add processes, not a queue library.

import { sql } from "drizzle-orm";
import { db } from "./db/index.ts";
import { process as runItem } from "./pipeline.ts";

const IDLE_MS = 5_000;

async function claim(): Promise<string | null> {
  const rows = await db.execute(sql`
    update items set status = 'reading', updated_at = now()
    where id = (
      select id from items
      where status = 'pending' and (next_attempt_at is null or next_attempt_at <= now())
      order by created_at
      for update skip locked
      limit 1
    )
    returning id
  `);
  return (rows.rows[0]?.id as string) ?? null;
}

let running = true;
process.on("SIGTERM", () => {
  running = false;
});

console.log("worker: started");
while (running) {
  try {
    const id = await claim();
    if (!id) {
      await new Promise((r) => setTimeout(r, IDLE_MS));
      continue;
    }
    console.log("worker: processing", id);
    await runItem(id);
  } catch (err) {
    console.error("worker: loop error", err);
    await new Promise((r) => setTimeout(r, IDLE_MS));
  }
}
console.log("worker: stopped");
```

- [ ] **Step 3: Commit**

```bash
git add server/src/pipeline.ts server/src/worker.ts
git commit -m "feat: pipeline and worker claim loop"
```

---

## Task 8: The API

**Files:**
- Create: `server/src/api.ts`

- [ ] **Step 1: Write it**

Create `server/src/api.ts`:

```ts
import express from "express";
import cors from "cors";
import cookieParser from "cookie-parser";
import { desc, eq, sql } from "drizzle-orm";
import { z } from "zod";
import { db } from "./db/index.ts";
import { items } from "./db/schema.ts";
import { COOKIE, mintCookie, isValidPassword, requireSession } from "./session.ts";
import { detectPlatform } from "./oembed.ts";

const app = express();

// The literal origin, never "*" — a wildcard with credentials is rejected by
// every browser. docs/infrastructure.md §3.2
app.use(
  cors({
    origin: process.env.ALLOWED_ORIGIN!,
    credentials: true,
    methods: ["GET", "POST", "PATCH", "DELETE", "OPTIONS"],
  })
);
app.use(express.json({ limit: "1mb" }));
app.use(cookieParser());

app.get("/health", (_req, res) => {
  res.json({ ok: true });
});

app.post("/auth", (req, res) => {
  // One generic message. Never say which half was wrong.
  if (!isValidPassword(req.body?.password)) {
    res.status(401).json({ error: "That didn't work." });
    return;
  }

  res.cookie(COOKIE, mintCookie(), {
    httpOnly: true,
    secure: true,
    sameSite: "lax", // works because api.x.com and x.com are the same SITE
    domain: process.env.COOKIE_DOMAIN!,
    path: "/",
    maxAge: 30 * 24 * 60 * 60 * 1000, // ms in Express, not seconds
  });
  res.json({ ok: true });
});

const Body = z
  .object({
    text: z.string().max(50_000).optional(),
    url: z.string().url().optional(),
    note: z.string().max(2_000).optional(),
  })
  .refine((b) => b.text || b.url, "nothing to save");

/** Rule 8: the row is written before anything else runs. */
async function createItem(input: z.infer<typeof Body>) {
  const raw = (input.url ?? input.text ?? "").trim();
  const match = raw.match(/https?:\/\/\S+/i);
  const url = input.url ?? match?.[0];
  const note =
    input.note?.trim() ||
    (match ? raw.replace(match[0], "").replace(/^[\s—–-]+|[\s—–-]+$/g, "").trim() : "") ||
    null;

  const [row] = await db
    .insert(items)
    .values({
      kind: url ? "link" : "note",
      source: url ? detectPlatform(url) : "note",
      url: url ?? null,
      status: "pending",
      title: url ?? raw.slice(0, 80),
      caption: url ? null : raw,
      userNote: note,
    })
    .returning();

  return row; // the worker picks it up within 5s
}

app.get("/items", requireSession, async (req, res) => {
  const q = typeof req.query.q === "string" ? req.query.q.trim() : "";
  const rows = q
    ? await db
        .select()
        .from(items)
        .where(sql`search @@ websearch_to_tsquery('english', ${q})`)
        .orderBy(sql`ts_rank_cd(search, websearch_to_tsquery('english', ${q})) desc`)
        .limit(50)
    : await db.select().from(items).orderBy(desc(items.createdAt)).limit(200);
  res.json({ items: rows });
});

app.post("/items", requireSession, async (req, res) => {
  const parsed = Body.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: "bad input" });
    return;
  }
  res.status(201).json(await createItem(parsed.data));
});

const Patch = z.object({
  dueAt: z.string().datetime().nullable().optional(),
  dateLabel: z.string().max(200).nullable().optional(),
  userNote: z.string().max(2_000).nullable().optional(),
});

app.patch("/items/:id", requireSession, async (req, res) => {
  const parsed = Patch.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: "bad input" });
    return;
  }

  const { dueAt, ...rest } = parsed.data;
  const [row] = await db
    .update(items)
    .set({
      ...rest,
      ...(dueAt !== undefined ? { dueAt: dueAt ? new Date(dueAt) : null } : {}),
      updatedAt: new Date(),
    })
    .where(eq(items.id, req.params.id))
    .returning();

  if (!row) {
    res.status(404).send("Not found");
    return;
  }
  res.json(row);
});

app.delete("/items/:id", requireSession, async (req, res) => {
  await db.delete(items).where(eq(items.id, req.params.id));
  res.status(204).end();
});

/** Separate from the session so an iOS Shortcut can post without a cookie. */
app.post("/capture", async (req, res) => {
  if (req.get("authorization") !== `Bearer ${process.env.CAPTURE_TOKEN}`) {
    res.status(401).send("Unauthorized");
    return;
  }
  const parsed = Body.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: "bad input" });
    return;
  }
  const row = await createItem(parsed.data);
  res.status(201).json({ id: row.id, status: row.status });
});

// Express 5 forwards rejected promises here automatically. Never leak the
// message to the client — docs/backend.md §9, "never log full item text".
app.use((err: unknown, _req: express.Request, res: express.Response, _next: express.NextFunction) => {
  console.error("api error:", err);
  res.status(500).json({ error: "something broke" });
});

app.listen(Number(process.env.PORT ?? 3001), () =>
  console.log(`api: listening on ${process.env.PORT ?? 3001}`)
);
```

**Three Express-specific things worth not tripping over:**

- **`maxAge` on `res.cookie` is milliseconds**, not seconds like the `Set-Cookie`
  header. Passing `2592000` gives you a 43-minute session instead of 30 days.
- **`sameSite: "lax"` is lowercase** in Express's option. Capitalised works in
  some versions and not others; lowercase always does.
- **An error handler must take four arguments** or Express registers it as
  ordinary middleware and it silently never runs — which is why `_next` is
  present and unused.

- [ ] **Step 2: Run it locally and verify**

```bash
cd noor && pnpm dlx dotenv-cli -e server/.env -- pnpm --filter @noor/server api
```

In another terminal:

```bash
curl -s localhost:3001/health
```
Expected: `{"ok":true}`

```bash
curl -s -i localhost:3001/items | head -1
```
Expected: `HTTP/1.1 401 Unauthorized`

```bash
curl -s -X POST localhost:3001/auth -H 'content-type: application/json' \
  -d "{\"password\":\"$NOOR_PASSWORD\"}" -c /tmp/noor.jar -i | head -1
```
Expected: `HTTP/1.1 200 OK`

```bash
curl -s -X POST localhost:3001/items -b /tmp/noor.jar \
  -H 'content-type: application/json' \
  -d '{"url":"https://www.tiktok.com/@tiktok/video/6718335390845095173","note":"try this"}'
```
Expected: a row with `"status":"pending"` and `"source":"tiktok"`.

Start the worker in a third terminal, wait ten seconds, then re-fetch:

```bash
pnpm dlx dotenv-cli -e server/.env -- pnpm --filter @noor/server worker
curl -s localhost:3001/items -b /tmp/noor.jar | head -c 600
```
Expected: `"status":"ready"` with a real `title`, `summary`, `tags` and `thumbnail`.

- [ ] **Step 3: Commit**

```bash
git add server/src/api.ts && git commit -m "feat: express api"
```

---

## Task 9: Rewire the frontend

The UI must not change. `lib/db.ts` keeps every export and keeps reads
**synchronous**, because three pages call `listItems()` inside
`useSyncExternalStore`.

**Files:**
- Create: `lib/api.ts`
- Modify: `lib/db.ts`

- [ ] **Step 1: Read the current file**

```bash
cd noor && cat lib/db.ts
```

Note the exported signatures — they are a contract: `subscribe`, `listItems`,
`getItem`, `updateItem`, `removeItem`, `addItem`, `stagesFor`, `resolveItem`,
and the types `Item`, `Kind`, `Status`, `Door`, `Stage`.

- [ ] **Step 2: Write the fetch wrapper**

Create `lib/api.ts`:

```ts
// Every call to the API goes through here.
//
// credentials: 'include' is NOT optional. Without it the cookie is never sent,
// the request succeeds, and the API returns 401 with no useful error. This is
// the single most common way this setup breaks. docs/infrastructure.md §3.2

const BASE = process.env.NEXT_PUBLIC_API_URL!;

export async function api<T>(path: string, init?: RequestInit): Promise<T> {
  const res = await fetch(`${BASE}${path}`, {
    ...init,
    credentials: "include",
    headers: { "content-type": "application/json", ...init?.headers },
  });
  if (!res.ok) throw new Error(`${init?.method ?? "GET"} ${path} → ${res.status}`);
  return res.status === 204 ? (undefined as T) : ((await res.json()) as T);
}
```

Add to `.env.local` and to Vercel's environment variables:

```
NEXT_PUBLIC_API_URL=https://api.<your-domain>
```

- [ ] **Step 3: Replace the storage layer in lib/db.ts**

**Keep unchanged:** the `"use client"` directive, the `Door` / `Kind` / `Status`
type aliases, the `Item` type, the `Stage` type, and `stagesFor()`.

**Delete:** `const KEY`, `read()`, `write()`, `detect()`, `sourceDetail()`,
`titleFromUrl()`, and the entire `seed()` block — those six canned demo items
must not survive into a real database.

Then add:

```ts
import { api } from "./api";

// ponytail: the whole list lives in memory and hydrates once on mount. Ceiling
// is roughly two thousand items on a phone; paginate past that.

let cache: Item[] = [];
let hydrated = false;
const listeners = new Set<() => void>();

const emit = () => listeners.forEach((fn) => fn());

function fromRow(r: Record<string, unknown>): Item {
  return {
    id: String(r.id),
    kind: r.kind as Kind,
    source: String(r.source),
    url: (r.url as string) ?? undefined,
    imageUrl: (r.thumbnail as string) ?? undefined,
    status: (r.status === "pending" ? "reading" : r.status) as Status,
    title: String(r.title ?? ""),
    summary: (r.summary as string) ?? undefined,
    door: (r.dueAt ? "calendar" : r.nextAction ? "list" : "memory") as Door,
    dueAt: (r.dueAt as string) ?? undefined,
    dateLabel: (r.dateLabel as string) ?? undefined,
    nextAction: (r.nextAction as string) ?? undefined,
    userNote: (r.userNote as string) ?? undefined,
    createdAt: String(r.createdAt),
  };
}

export function subscribe(fn: () => void) {
  listeners.add(fn);
  if (!hydrated) {
    hydrated = true;
    void refresh();
  }
  return () => listeners.delete(fn);
}

async function refresh() {
  try {
    const { items } = await api<{ items: Record<string, unknown>[] }>("/items");
    cache = items.map(fromRow);
    emit();
  } catch {
    // offline or signed out — render empty rather than crash
  }
}

/** Synchronous by contract: the UI reads this inside useSyncExternalStore. */
export function listItems(): Item[] {
  return [...cache].sort((a, b) => b.createdAt.localeCompare(a.createdAt));
}

export function getItem(id: string): Item | undefined {
  return cache.find((i) => i.id === id);
}

export function updateItem(id: string, patch: Partial<Item>) {
  cache = cache.map((i) => (i.id === id ? { ...i, ...patch } : i)); // optimistic
  emit();
  void api(`/items/${id}`, { method: "PATCH", body: JSON.stringify(patch) }).catch(
    () => void refresh()
  );
}

export function removeItem(id: string) {
  cache = cache.filter((i) => i.id !== id);
  emit();
  void api(`/items/${id}`, { method: "DELETE" }).catch(() => void refresh());
}

/** Rule 8 on the client too: the row appears instantly, then the server's row replaces it. */
export function addItem(input: { text?: string; imageUrl?: string; note?: string }): Item {
  const temp: Item = {
    id: crypto.randomUUID(),
    kind: "note",
    source: "note",
    status: "reading",
    title: (input.text ?? "").trim(),
    userNote: input.note?.trim() || undefined,
    createdAt: new Date().toISOString(),
  };
  cache = [temp, ...cache];
  emit();

  void (async () => {
    try {
      const row = fromRow(
        await api<Record<string, unknown>>("/items", {
          method: "POST",
          body: JSON.stringify({ text: input.text, note: input.note }),
        })
      );
      cache = cache.map((i) => (i.id === temp.id ? row : i));
      emit();
      void poll(row.id);
    } catch {
      cache = cache.map((i) => (i.id === temp.id ? { ...i, status: "failed" as Status } : i));
      emit();
    }
  })();

  return temp;
}

/** The worker runs server-side, so the client polls until the row settles. */
async function poll(id: string, tries = 12) {
  for (let n = 0; n < tries; n++) {
    await new Promise((r) => setTimeout(r, 1500));
    await refresh();
    if (cache.find((i) => i.id === id)?.status !== "reading") return;
  }
}

/**
 * Kept so app/app/page.tsx compiles and the progress UI animates.
 *
 * ponytail: the stage timings are cosmetic now — they no longer track real
 * pipeline steps. Wire them to real progress (SSE, or a per-stage column) when
 * it matters; an honest three-beat animation beats a fake percentage.
 */
export function resolveItem(
  id: string,
  delay = 1900,
  onProgress?: (stages: Stage[], current: number) => void
) {
  const item = getItem(id);
  if (!item || !onProgress) return;
  const stages = stagesFor(item);
  stages.forEach((_, n) =>
    setTimeout(() => onProgress(stages, n), (delay / stages.length) * n)
  );
}
```

- [ ] **Step 4: Typecheck**

```bash
cd noor && npx tsc --noEmit -p tsconfig.json
```
Expected: no output. An error here means an export signature drifted — fix
`lib/db.ts`, never the UI.

- [ ] **Step 5: Verify in the browser**

With the API and worker running and `pnpm dev` on the frontend, open
`http://localhost:3000/app`, paste a TikTok link and send it.

Expected: the card appears immediately as `reading`, fills in with a real title,
summary and thumbnail within ~10 seconds. **Reload the page — it is still
there.** That is the whole point of this task.

- [ ] **Step 6: Commit**

```bash
git add lib/api.ts lib/db.ts
git commit -m "feat: back the client store with the api"
```

---

## Task 10: Deploy and the Shortcut

Not code. This is where it becomes real.

- [ ] **Step 1: systemd units**

Create `server/noor-api.service`:

```ini
[Unit]
Description=noor api
After=network.target postgresql.service

[Service]
WorkingDirectory=/srv/noor/server
ExecStart=/usr/bin/node --experimental-strip-types src/api.ts
EnvironmentFile=/srv/noor/server/.env
Restart=always
RestartSec=5

[Install]
WantedBy=multi-user.target
```

Create `server/noor-worker.service` — identical but
`Description=noor worker` and `ExecStart=/usr/bin/node --experimental-strip-types src/worker.ts`.

- [ ] **Step 2: Deploy to the box**

```bash
ssh <vps> "sudo mkdir -p /srv/noor && sudo chown $USER /srv/noor"
ssh <vps> "git clone <your-repo> /srv/noor && cd /srv/noor && pnpm i --filter @noor/server"
# copy server/.env up, then:
ssh <vps> "sudo cp /srv/noor/server/*.service /etc/systemd/system/ \
  && sudo systemctl daemon-reload \
  && sudo systemctl enable --now noor-api noor-worker"
```

- [ ] **Step 3: Verify production**

```bash
curl -s https://api.<your-domain>/health
```
Expected: `{"ok":true}`

```bash
curl -s -X POST https://api.<your-domain>/capture \
  -H "authorization: Bearer $CAPTURE_TOKEN" \
  -H 'content-type: application/json' \
  -d '{"url":"https://www.tiktok.com/@tiktok/video/6718335390845095173"}'
```
Expected: `{"id":"...","status":"pending"}`

```bash
ssh <vps> "journalctl -u noor-worker -n 20"
```
Expected: `worker: processing <id>`.

- [ ] **Step 4: Deploy the frontend**

```bash
cd noor && npx vercel --prod
```
Add `NEXT_PUBLIC_API_URL=https://api.<your-domain>` in Vercel's environment
variables, then redeploy.

- [ ] **Step 5: Build the iOS Shortcut**

Safari does not support Web Share Target — a PWA cannot appear in the iOS share
sheet ([WebKit bug 194593](https://bugs.webkit.org/show_bug.cgi?id=194593), open
since 2019). A Shortcut can.

In the Shortcuts app:

1. New Shortcut, name it **Save to Noor**.
2. Settings (ⓘ) → **Show in Share Sheet** ON. Accepted types: **URLs** only.
3. Action: **Get Contents of URL**
   - URL: `https://api.<your-domain>/capture`
   - Method: `POST`
   - Headers: `authorization` → `Bearer <CAPTURE_TOKEN>`, `content-type` → `application/json`
   - Request Body: **JSON**, key `url` → *Shortcut Input*
4. Action: **Show Notification**, text `Saved to Noor`.

- [ ] **Step 6: The ship gate**

Open Instagram or TikTok on your phone. Tap Share on any post — **a photo post
and a video post, test both**. Choose **Save to Noor**.

Expected: the notification appears, and within ~10 seconds the item shows at
`https://<your-domain>/app` with a real title, summary and thumbnail.

**If both work, v0 is done.**

- [ ] **Step 7: Update CLAUDE.md**

Replace the `## Status` section body with:

```markdown
v0 shipped. Share a post from iOS — Instagram, TikTok or X, photo or video —
and it is read and stored, findable by searching words.

Running: Next.js on Vercel (frontend only), Hono API + Postgres + worker on the
VPS, acquisition via unauthenticated oEmbed on all three platforms, one Claude
call over caption + image. See `docs/infrastructure.md`.

Not built yet: video download (Task 11 below), reminders and the clock, voice,
push, Google OAuth, the agent tool loop, embeddings (`docs/memory.md` is phase
2), PWA install.

Next: use it for two weeks. The saves that come back hollow tell you whether
Task 11 is worth doing.
```

- [ ] **Step 8: Commit**

```bash
git add server/*.service CLAUDE.md && git commit -m "docs: v0 shipped"
```

---

## Task 11: Video download — AFTER SHIP, and only if needed

**Do not build this in the same pass as Tasks 1–10.** Use the product for two
weeks first. The caption plus the cover frame covers photo posts completely and
most video posts adequately; this task exists for the ones it doesn't.

**Files:**
- Create: `server/src/video.ts`
- Modify: `server/src/pipeline.ts`

- [ ] **Step 1: Install the binaries**

yt-dlp ships a standalone executable with Python bundled — no `pip`, no Python
runtime on the box:

```bash
sudo curl -L https://github.com/yt-dlp/yt-dlp/releases/latest/download/yt-dlp \
  -o /usr/local/bin/yt-dlp && sudo chmod a+rx /usr/local/bin/yt-dlp
sudo apt install -y ffmpeg
yt-dlp --version && ffmpeg -version | head -1
```

Add the update cron — **track nightly, not stable.** Maintainers answer
breakage reports with "update to nightly", and breakage is always fixed by
moving forward, never by pinning back:

```bash
echo '#!/bin/sh
/usr/local/bin/yt-dlp -U --update-to nightly' | sudo tee /etc/cron.daily/yt-dlp-update
sudo chmod +x /etc/cron.daily/yt-dlp-update
```

- [ ] **Step 2: Write the wrapper**

Create `server/src/video.ts`:

```ts
// yt-dlp is a CLI tool, not a library — we shell out to it.
//
// execFile with an ARGS ARRAY, never exec with a template string. The URL is
// user input; exec(`yt-dlp ${url}`) is a command injection. execFile spawns no
// shell, so there is nothing to inject into.

import { execFile } from "node:child_process";
import { promisify } from "node:util";

const run = promisify(execFile);

export type VideoInfo = { description: string | null; duration: number | null };

export async function videoInfo(url: string): Promise<VideoInfo | null> {
  try {
    const { stdout } = await run("yt-dlp", ["-J", "--no-warnings", url], {
      timeout: 60_000,
      maxBuffer: 20 * 1024 * 1024,
    });
    const j = JSON.parse(stdout) as Record<string, unknown>;
    return {
      description: typeof j.description === "string" ? j.description : null,
      duration: typeof j.duration === "number" ? j.duration : null,
    };
  } catch (err) {
    // "There is no video in this post" is the EXPECTED result for photo posts,
    // not a failure. Never let it mark the item failed.
    if (err instanceof Error && /no video in this post/i.test(String(err))) return null;
    throw err;
  }
}
```

- [ ] **Step 3: Wire it into the pipeline**

In `server/src/pipeline.ts`, after `acquire()` and before `read()`:

```ts
let extra: string | null = null;
if (a?.mediaType === "video" && row.url) {
  const v = await videoInfo(row.url); // null for photo posts — expected, not an error
  if (v?.description && v.description !== a.caption) extra = v.description;
}
```

Pass `caption: [caption, extra].filter(Boolean).join("\n\n")` into `read()`.

- [ ] **Step 4: Verify both branches**

```bash
cd noor/server && node --experimental-strip-types -e "
  const { videoInfo } = await import('./src/video.ts');
  console.log('video:', await videoInfo('https://www.tiktok.com/@tiktok/video/6718335390845095173'));
  console.log('photo:', await videoInfo('https://www.instagram.com/p/DAxvKbFtgLA/'));
"
```
Expected: the first returns an object with a `description`; **the second returns
`null` without throwing.** If the photo case throws, Step 2's guard is wrong and
every photo post will be marked failed.

- [ ] **Step 5: Commit**

```bash
git add server/src/video.ts server/src/pipeline.ts
git commit -m "feat: yt-dlp metadata for video posts"
```

---

## Known gaps, deliberately left

| Gap | When it matters | Where it is specified |
|---|---|---|
| Instagram's oEmbed is undocumented | if Meta changes it — it powers every public IG embed, so it has reason to persist | `docs/infrastructure.md` §4 |
| Carousel images past the first | when a saved carousel's later slides carry the content | instaloader, `docs/infrastructure.md` §4 |
| No backups yet | **the first day you have data worth losing** | `docs/infrastructure.md` §3.1 — do this in week one |
| No Sentry, no healthchecks | when the worker dies silently | `docs/infrastructure.md` §8 |
| `/app` pages not themselves gated | a stranger sees an empty shell; the API returns 401 | add when the pages become server components |
| No reminders | the whole assistant half of the product | `docs/backend.md` §6 |
| Speech not transcribed | narrated videos whose caption says little | Groq, free tier — `docs/infrastructure.md` §5 |
| `lib/extract.ts` now unused | it is dead weight once `read()` is trusted | delete it after a week of real use |
