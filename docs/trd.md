# Noor — technical requirements

> ⚠️ **Pre-pivot (2026-09-30).** Describes the single-user calendar product on Vercel + Neon with Auth.js. Its schema, routes, auth and cron are superseded; §6 (URL fetching), §9 (idempotency) and §12 (security) still hold in spirit. `docs/product.md` is the
> authority on what Noor is; `docs/plans/2026-10-07-v1-the-loop.md` on how v1 is built.

**v1 · 2026-09-05**

This document owns everything technical: schema, routes, pipelines, integrations,
security. `docs/prd.md` owns *what* and *why* and links here for *how*.
Where the two overlap, **this file wins**.

---

## 1 · System

```
Phone / Laptop  (installed PWA)
   |  paste · share target · iOS shortcut · screenshot
   v
Next.js 15 App Router on Vercel  (Node runtime)
   |
   |-- Server Actions ......... auth, onboarding, item edits
   |-- /api/items ............. capture; responds fast, ingests in after()
   |-- /api/upload ............ screenshot -> Vercel Blob
   |-- /api/voice/token ....... mint short-lived Cartesia access token
   |-- /api/ask ............... full-text retrieve + Claude answer
   |-- /api/cron/daily ........ reminders due today + stuck-item sweep
   |
   |-- Neon Postgres (Drizzle)
   |-- Anthropic SDK (Opus 5, structured output + vision)
   |-- Cartesia (TTS + STT, WebSocket, browser-direct)
   |-- Vercel Blob (screenshots)
   |-- Resend (email)
   |-- web-push (VAPID)
```

**No queue, no worker.** Ingestion runs in `after()` so capture returns
immediately. The daily cron is a safety net, not the primary path.

Everything runs on the **Node runtime**, not Edge — argon2, `web-push`, and the
Anthropic SDK all need it.

---

## 2 · Environments

| Var | Where | Notes |
|---|---|---|
| `DATABASE_URL` | server | Neon pooled connection |
| `AUTH_SECRET` | server | Auth.js JWT signing |
| `AUTH_GOOGLE_ID` / `AUTH_GOOGLE_SECRET` | server | Google OAuth |
| `ANTHROPIC_API_KEY` | server | never reaches the browser |
| `CARTESIA_API_KEY` | server | **never reaches the browser** — see §8 |
| `BLOB_READ_WRITE_TOKEN` | server | Vercel Blob |
| `RESEND_API_KEY` | server | email |
| `VAPID_PUBLIC_KEY` / `VAPID_PRIVATE_KEY` / `VAPID_SUBJECT` | server | push |
| `NEXT_PUBLIC_VAPID_PUBLIC_KEY` | client | subscription only |
| `CRON_SECRET` | server | guards `/api/cron/*` |
| `CAPTURE_TOKEN` | server | iOS Shortcut auth |
| `NEXT_PUBLIC_APP_URL` | both | absolute links in email |

---

## 3 · Data

Drizzle, Postgres. Timestamps are `timestamptz`. Arrays are native `text[]`.

```ts
users
  id              uuid pk default gen_random_uuid()
  email           text unique not null
  password_hash   text                    -- null when Google-only
  name            text
  timezone        text not null default 'Africa/Lagos'
  voice_enabled   boolean not null default true
  purpose         text[] not null default '{}'
  focus_areas     text[] not null default '{}'
  profile_text    text                    -- generated from the two arrays
  created_at      timestamptz not null default now()

accounts          -- Auth.js OAuth link table (provider, providerAccountId, ...)

items
  id              uuid pk
  user_id         uuid fk -> users on delete cascade
  kind            text not null           -- link | note | screenshot
  source          text not null           -- youtube | web | image | note | ...
  url             text
  image_url       text                    -- Blob URL for screenshots
  status          text not null default 'pending'   -- pending|reading|ready|failed
  type            text
  destination     text                    -- calendar | list | memory
  title           text
  author          text
  thumbnail       text
  text            text                    -- transcript / body / vision read
  user_note       text
  summary         text
  key_points      text[]
  due_at          timestamptz
  date_confidence text                    -- high | medium | low | none
  date_label      text                    -- exact source phrase the date came from
  next_action     text
  tags            text[]
  requirements    text[]
  app_status      text                    -- saved|in progress|submitted|closed
  confidence      real
  error           text
  search          tsvector generated
  created_at      timestamptz not null default now()
  updated_at      timestamptz not null default now()

reminders
  id              uuid pk
  item_id         uuid fk -> items on delete cascade
  fire_at         timestamptz not null
  channel         text not null           -- push | email
  sent_at         timestamptz
  unique (item_id, fire_at, channel)      -- idempotency at the schema level

push_subs         id, user_id, endpoint unique, keys jsonb, created_at
threads           id, user_id, title, created_at
messages          id, thread_id, role, content, cited_item_ids uuid[], created_at
```

### Indexes

```sql
create index items_search_idx  on items using gin (search);
create index items_user_recent on items (user_id, created_at desc);
create index items_due         on items (user_id, due_at) where due_at is not null;
create index items_pending     on items (status, created_at) where status in ('pending','reading');
create index reminders_due     on reminders (fire_at) where sent_at is null;
```

### The search column

```sql
search tsvector generated always as (
  setweight(to_tsvector('english', coalesce(title,'')),     'A') ||
  setweight(to_tsvector('english', coalesce(user_note,'')), 'A') ||
  setweight(to_tsvector('english', coalesce(summary,'')),   'B') ||
  setweight(to_tsvector('english', array_to_string(tags,' ')), 'B') ||
  setweight(to_tsvector('english', coalesce(text,'')),      'D')
) stored
```

`user_note` is weighted `A` alongside the title — it is the user's own words about
why the thing mattered, so it is the best retrieval signal in the row.

---

## 4 · Auth

Auth.js v5, **JWT session strategy** (required — the Credentials provider cannot
use database sessions), cookie-based, 30-day rolling.

| Flow | Detail |
|---|---|
| Sign up | email + password → argon2id hash via `@node-rs/argon2` → insert user |
| Sign in | constant-time verify; identical error copy for "no such user" and "wrong password" so the form is not a user-enumeration oracle |
| Google | standard OAuth; links to an existing row on matching verified email |
| Password rules | 8 characters minimum. No composition rules — they push people toward `Passw0rd!` |
| Protection | middleware guards `/app/*`; Server Actions re-check the session themselves — middleware alone is not authorisation |

Single-user product, but **never trust `user_id` from the client**. Every query
derives it from the session.

---

## 5 · API surface

All routes are Node runtime. All return `application/json`.

### `POST /api/items` — capture

```ts
// request
{ url?: string, text?: string, imageUrl?: string, note?: string }
// response 201, in under 300ms
{ id: string, status: 'pending' }
```

1. Validate (zod). At least one of `url` / `text` / `imageUrl`.
2. **Insert the row first.** Before fetching, before extraction, before anything.
3. Return.
4. `after()` runs `ingest(id)` — fetch, extract, update, schedule reminders.

If step 4 dies, the row survives as `pending` and the daily sweep retries it.
This is the mechanism behind "never lose an input"; it is not optional.

### `POST /api/upload` — screenshot

Multipart. Max **10 MB**. Accepts `image/png|jpeg|webp|heic` — **sniffed from
magic bytes, not the declared Content-Type**. Returns `{ imageUrl }`.

### `POST /api/voice/token` — Cartesia access token

Session required. Returns a short-lived `access_token` (§8). Rate limited.

### `POST /api/ask`

```ts
{ threadId?: string, question: string }
→ { threadId, answer: string, citedItemIds: string[] }
```

Full-text search (`ts_rank_cd`, top 12) → Claude with those items as context →
persist both messages.

### `POST /api/capture` — iOS Shortcut

`Authorization: Bearer $CAPTURE_TOKEN`. Same body and semantics as `/api/items`.
Separate from the session so a Shortcut can post without a cookie.

### `GET /api/cron/daily`

Guarded by `Authorization: Bearer $CRON_SECRET`. See §9.

---

## 6 · Ingest

One interface. Adding a source means adding one function, nothing else.

```ts
type Fetched = {
  kind: 'link' | 'note' | 'screenshot'
  source: 'youtube'|'tiktok'|'instagram'|'x'|'pdf'|'web'|'image'|'note'
  url?: string; title?: string; author?: string; thumbnail?: string
  text: string; imageUrl?: string; publishedAt?: string; raw?: unknown
}

type Provider = (input: CaptureInput) => Promise<Fetched>
```

Routing is by MIME first, then hostname, then fallback to `web`.

| Source | v1 | Fallback |
|---|---|---|
| screenshot | Claude vision | none needed |
| web | fetch + `@mozilla/readability` + `linkedom` | manual paste |
| youtube | transcript API | manual paste |
| pdf | `unpdf` text extract | none |
| note | passthrough | none |
| tiktok / instagram | **deferred past v1** | manual paste |

### URL fetching is a trust boundary

The user pastes arbitrary URLs and the server fetches them. Without guards this
is a straightforward SSRF into Vercel's metadata and any reachable internal host.

**Required, before every outbound fetch:**

1. Scheme must be `http` or `https`.
2. Resolve DNS, then **reject if any resolved address is private** — `10/8`,
   `172.16/12`, `192.168/16`, `127/8`, `169.254/16` (metadata), `::1`, `fc00::/7`.
3. Re-check **after every redirect**, max 3 hops. A public host may redirect to
   `169.254.169.254`; checking only the first URL is the classic bypass.
4. 10s timeout, 5 MB response cap.
5. Fixed User-Agent. No cookies, no auth headers, ever.

This does not get simplified away.

---

## 7 · Extraction

One call per item. Everything sits behind one function so the M0 stub and the
real thing are interchangeable:

```ts
export async function extract(input: {
  fetched: Fetched
  userNote?: string
  profileText?: string
}): Promise<Extraction>
```

- **Model:** Claude Opus 5, structured output enforced by the schema in
  `docs/prd.md` §9. Screenshots go in as an image block; there is no OCR step.
- **Input budget:** cap `text` at ~12k tokens as **head 8k + tail 4k**. Deadlines
  cluster at the end of documents, so tail-truncation loses exactly the thing we
  are looking for. Set `truncated: true` on the item when it applies.
- **Retry:** once on malformed JSON or a 5xx. Then store the raw text as `ready`
  with an empty summary so the item is still searchable, and set `error`.
- **Never** let an extraction failure lose the row.

### Intent detection

Whether a message is something to keep or something to look up is decided by
`classify()` in `lib/chat.ts`.

**M0** uses heuristics — a link, a question word, an action verb, a date, or a
sentence of four or more words. When none of those fire it returns
`confident: false` and the UI asks the user which they meant.

**M1 removes the asking.** Intent becomes part of the Claude call: the model has
the actual content in front of it, which is exactly what the heuristics lack, so
it can tell a note from a search without a prompt. `confident` then carries the
model's own certainty. Everything downstream already branches on that field, so
this is a one-function swap.

The ask is scaffolding for a missing model, not a feature. If it still appears
after M1, the extraction prompt is wrong — do not restore the heuristics.

### Post-conditions, enforced in code not in the prompt

A model returning contradictory fields must not produce a bad reminder:

```ts
if (!due_at) destination = next_action ? 'list' : 'memory'
if (due_at && date_confidence === 'none') due_at = null
if (due_at && due_at < now) { due_at = null; destination = 'memory' }
schedule_reminders = due_at != null && ['high','medium'].includes(date_confidence)
```

Prompts are guidance. These four lines are the guarantee.

---

## 8 · Voice — Cartesia

Verified against the Cartesia docs, API version `2026-08-14`.

### Token minting

`CARTESIA_API_KEY` **never reaches the browser.** `/api/voice/token` exchanges it
for a short-lived `access_token`, which the client passes as a query parameter.
The browser opens both sockets directly — audio never proxies through Vercel,
which would double latency and burn function time on an open connection.

### TTS out

```
wss://api.cartesia.ai/tts/websocket?cartesia_version=2026-08-14&access_token=…
```

```jsonc
{
  "model_id": "sonic-3.6",
  "transcript": "hi. i'm noor. i'm where things stop getting lost.",
  "voice": { "id": "<chosen voice>" },
  "language": "en",
  "output_format": { "container": "raw", "encoding": "pcm_f32le", "sample_rate": 44100 },
  "context_id": "<uuid per utterance>",
  "add_timestamps": true,
  "continue": false
}
```

Server streams `chunk` (base64 audio), `timestamps`, `done`, `error`.

**`add_timestamps: true` is the whole trick.** It returns word-level `words[]`,
`start[]`, `end[]`. The typewriter advances on those word boundaries against
`AudioContext.currentTime` — so the text lands *with* the voice instead of
approximating it with a fixed `speed`. `docs/motion.md` requires this; without it
the onboarding reads as a canned cutscene with audio bolted on.

### STT in

```
wss://api.cartesia.ai/stt/websocket
  ?model=ink-whisper&encoding=pcm_s16le&sample_rate=16000
  &cartesia_version=2026-08-14&access_token=…
```

Mic → `AudioWorklet` → downsample to 16 kHz mono `pcm_s16le` → binary frames.
Server returns `{ type: 'transcript', is_final, text, words? }`. Concatenate
finals; render partials into the input as grey text so the user sees it hearing
them. `finalize` on release, `close` when leaving the screen.

### Degradation

Token mint fails, socket drops, or mic is denied → **the screen keeps working in
text.** Typewriter falls back to `speed: 45`. Voice is never a hard dependency of
a flow the user cannot otherwise complete.

---

## 9 · Reminders

Schedule per dated item, in the **user's timezone**:
T−7d 09:00 · T−1d 09:00 · T−0 08:00. Rows in the past at creation are skipped.

**DST is not optional arithmetic.** Compute the local wall-clock time first, then
convert to UTC (`Intl.DateTimeFormat` with the user's zone, or `date-fns-tz`).
Never `dueAt - 7*24*60*60*1000` — across a DST boundary that reminder arrives an
hour off, which is exactly when a "9am" reminder stops feeling trustworthy.

### The cron constraint, and the way around it

**Vercel Hobby allows one cron run per day, with ±59 min precision.** Per-minute
scheduling requires Pro. Confirmed 2026-09-05.

That rules out the 5-minute ingest sweep and 15-minute reminder sweep from the
v1 PRD. It does **not** rule out the product, because every reminder Noor sends
is a morning send:

> **One cron, `0 6 * * *`.** It sends every reminder whose `fire_at` falls today
> and is unsent, and re-queues any item stuck in `pending`/`reading` for over an
> hour. Runs 06:00–06:59, so a 08:00/09:00 target still lands early enough.

Ingestion is unaffected — `after()` does the real work within seconds of capture.
The sweep is only a safety net.

### The clock does not have to be Vercel's

Same-day precision — "your meeting is at 2pm, it's 1:45" — needs a heartbeat,
not a model. `/api/cron/daily` is an HTTP endpoint guarded by a bearer token
(§12); **nothing in this design requires Vercel to be the caller.** A free
external scheduler (cron-job.org, a GitHub Actions schedule) holding
`CRON_SECRET` and hitting `/api/cron/tick` every five minutes gives just-in-time
reminders on the Hobby plan for $0.

Split the two jobs when that is switched on:

| Route | Cadence | Does |
|---|---|---|
| `/api/cron/daily` | Vercel, `0 6 * * *` | the morning briefing, the stuck-item sweep |
| `/api/cron/tick` | external, every 5 min | sends every reminder now due |

The tick route contains no model call and never will — it is one indexed select
over `reminders` where `fire_at <= now()` and `sent_at is null`. A model in this
path would be a slot machine where a cron should be.

Upgrade to Pro for native per-minute cron if the external pinger ever becomes a
dependency worth paying to remove — not before.

### Idempotency

`sent_at` is written **before** the send is attempted. A crash mid-send costs one
missed reminder; the alternative costs duplicates, and duplicates are what teach
people to ignore notifications. The `unique (item_id, fire_at, channel)`
constraint makes double-scheduling impossible at the schema level.

Email always. Push additionally, when subscribed. A `410 Gone` from the push
endpoint deletes the subscription row.

---

## 10 · PWA

Serwist. Manifest with `display: standalone`, dark theme colour `#0B0B0B`,
maskable icons.

- **Share target** (`POST` multipart) accepts `title`, `text`, `url`, and `files`
  — that last one is what makes sharing a screenshot from the Android gallery work.
- **Offline capture** queues in IndexedDB and flushes on reconnect. The copy in
  `docs/copy.md` promises this, so it ships with capture, not after.
- Service worker handles push `notificationclick` → open the item.
- Precache the shell and the two fonts. **Preload Shrikhand** — it renders the
  wordmark on the first screen and a swap-in is very visible at that size.

---

## 11 · Frontend

```
app/
  (marketing)/page.tsx        Welcome
  join/page.tsx               Auth
  hello/page.tsx              Voice consent
  hello/talk/page.tsx         Conversation
  (app)/app/…                 Home · Item · Upcoming · Ask
components/
  fancy/                      registry components, unmodified
  ui/                         our primitives (Button, Field, Chip, Card)
  noor/                       composed, product-specific
lib/
  auth.ts  db.ts  extract.ts  voice.ts  ingest/  reminders.ts  date.ts
```

Server Components by default. `"use client"` only where motion, input, or audio
requires it — every fancycomponents element is a client leaf, so keep them at the
edges rather than making whole pages client.

### The M0 seam

M0 is frontend-only. Each of these has a local implementation now and a real one
later, and **the swap must touch exactly one file**:

| Module | M0 | M1+ |
|---|---|---|
| `lib/auth.ts` | any credentials pass, session in `localStorage` | Auth.js |
| `lib/extract.ts` | regex date parse + canned summary | Claude |
| `lib/voice.ts` | silent, fixed-speed typewriter | Cartesia |
| `lib/db.ts` | `localStorage` array | Drizzle |

`lib/date.ts` is **real from day one** — it parses `september 30`, `30/09`,
`end of september`, `next friday`, `tomorrow`. The onboarding countdown is the
product's whole pitch; it should be genuinely true on the very first build even
when nothing else is. It ships with a self-check (§14).

---

## 12 · Security

| Boundary | Control |
|---|---|
| User-supplied URLs | SSRF guard, §6 |
| Uploads | 10 MB cap, magic-byte sniff, no SVG (script vector) |
| Cartesia key | server-only; browser gets a short-lived token |
| Cron routes | `CRON_SECRET` bearer |
| Shortcut capture | `CAPTURE_TOKEN` bearer, rate limited |
| Passwords | argon2id, generic auth errors |
| Rendering | never `dangerouslySetInnerHTML` on fetched content |
| Blob URLs | unguessable; screenshots may contain anything |
| Logs | never log full item text or transcripts |

---

## 13 · Budgets

| Thing | Target |
|---|---|
| `POST /api/items` response | < 300 ms |
| Capture → summary visible | < 60 s, p90 |
| Welcome LCP, 4G phone | < 1.5 s |
| Welcome JS | < 180 kB gzipped |
| First TTS audio chunk | < 500 ms after the question renders |
| Extraction cost | < $0.05 per item, p90 |

The marquee runs on `requestAnimationFrame` with transforms only. If Welcome
drops frames on a mid-range Android, cut `repeat` before cutting the idea.

---

## 14 · Tests

Deliberately thin. Two things earn a test:

1. **The extraction fixture set** — 25 real captures (5 links, 5 videos,
   10 screenshots, 5 notes) with expected `destination`, `due_at`, and title.
   Run on every prompt change. This is the one test that protects the product.
2. **`lib/date.ts`** — an assert-based self-check covering each supported phrase,
   plus a DST boundary case for reminder scheduling.

No component tests, no snapshots, no coverage target.

---

## 15 · Open technical decisions

1. **Cartesia voice id**, and whether Noor has an accent. Product decision with a
   config consequence. M0.
2. **Vercel Pro?** Only needed when reminders require same-day precision. Not for v1.
3. **YouTube transcripts** — public captions vs a paid vendor. M3.
4. **Screenshot retention** — keep the image forever, or drop it post-extraction?
   Leaning keep; it is often the only record of a story that expired.
5. **Rate limiting store** — in-memory is enough for one user; Upstash if the
   capture endpoint is ever exposed more widely.
