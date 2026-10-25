# Noor — infrastructure

**v1 · 2026-09-30**

Where everything runs and why. Supersedes the "No queue, no worker" line in
`docs/trd.md` §1 and the Vercel-only assumption in `docs/backend.md` §11.

Researched 2026-09-30 across three parallel investigations: content acquisition,
video→text pipelines, and hosting. Prices below carry their source; anything
unverified is flagged as such.

---

## 1 · The shape

```
   VERCEL                              YOUR VPS
   ──────                              ────────
   noor.app                            api.noor.app
   Next.js — frontend only     ──────► Express API     :443 (Caddy, auto-TLS)
   no database access                    │
                                         ├─ Postgres   localhost:5432
                                         │  + pgvector (when phase 2 lands)
                                         │
                                         ├─ worker     polls items, same box
                                         │  ├─ yt-dlp
                                         │  └─ ffmpeg → /tmp → deleted
                                         │
                                         └──────► Groq      transcribe (free tier)
                                                  Gemini    read screen text
                                                  R2        thumbnails only
```

**One rule that explains every choice here: the database and the code that
queries it live on the same machine.** Postgres is never exposed to the
internet, only `:443` is open, and every query is a localhost round trip.

The rejected shape is Vercel functions querying a self-hosted Postgres across
the public internet — that means exposing `:5432`, owning connection pooling,
and firewalling against a platform that has **no static egress IPs on Hobby**,
so there is nothing narrower than "the world" to allow.

---

## 2 · What runs where

| Component | Where | Cost | Why there |
|---|---|---|---|
| Next.js frontend | Vercel Hobby | $0 | CDN, preview deploys, free TLS, zero ops |
| API (Express 5) | VPS, systemd | $0 marginal | next to the database |
| Postgres + pgvector | VPS, localhost | $0 marginal | no quota ceiling, no autosuspend, extensions are yours |
| Worker (yt-dlp, ffmpeg) | VPS, systemd | $0 marginal | binary deps, non-AWS IP, long-running |
| Transcription | Groq API | **$0** | free tier is 28,800 audio-sec **per day**; you need 13,500 **per month** |
| Screen-text reading | Gemini | ~$0.25–1.90/mo | see §5 |
| Thumbnails | Cloudflare R2 | $0 | free tier, and **zero egress fees** — the reason to pick it over S3 |
| Caption + thumbnail | oEmbed, all three platforms | **$0** | no key, no account, no dependency — §4 |

**Realistic total: $0–2/month**, because the box is already paid for. The only
recurring charge in the entire design is the AI read step, measured in cents.

⚠️ R2's current free-tier storage and operation limits were not re-verified for
this document. Zero egress is the durable, well-established property; check the
storage cap before relying on it. At thumbnails only, you are nowhere near it.

---

## 3 · The two things B actually costs you

Everything else about running your own box is fine. These two are real.

### 3.1 Backups — the only genuine risk in this document

Neon gives point-in-time restore for free. You are giving that up. Replace it
deliberately, not eventually:

```bash
# /etc/cron.daily/noor-backup
set -euo pipefail
pg_dump -U noor noor | gzip > /tmp/noor-$(date +%F).sql.gz
rclone copy /tmp/noor-$(date +%F).sql.gz r2:noor-backups/
find /tmp -name 'noor-*.sql.gz' -mtime +2 -delete
```

Same R2 bucket you are already using for thumbnails, so no new service.

> **A backup you have never restored is a rumour.** Once, before you have real
> data worth losing: pull the newest dump, `createdb noor_restoretest`, restore
> into it, run one query, drop it. Fifteen minutes. Put a reminder in Noor
> itself — it is exactly the kind of thing this product exists to catch.

### 3.2 Cross-origin auth — the thing that will break first

The frontend is on `noor.app`, the API on `api.noor.app`. Different *origins*,
same *site*. That distinction is the whole trick:

- **Cookie:** `Domain=.noor.app; SameSite=Lax; Secure; HttpOnly; Path=/`.
  Because both hosts share a registrable domain, Lax works and you do **not**
  need `SameSite=None`.
- **CORS on the API:** `Access-Control-Allow-Origin: https://noor.app`
  (the literal origin, never `*`) plus
  `Access-Control-Allow-Credentials: true`. A wildcard origin with credentials
  is rejected by every browser.
- **Every browser fetch needs `credentials: 'include'`.** Omitting it is the
  single most common symptom: the request succeeds, the cookie never goes, and
  the API returns 401 with no useful error.

If you host the API on a *different* apex domain, none of the above works and
you need `SameSite=None` plus all its third-party-cookie fragility. **Use a
subdomain of the same domain.** This is free and it is not worth being clever about.

---

## 4 · Acquisition — all three platforms, free, no account

**Every platform has an unauthenticated oEmbed endpoint that returns the full
caption.** No key, no cookie, no signup, no dependency. This is the entire
acquisition layer for the common case.

Live-tested 2026-09-30 from a datacenter IP — the same network class as the VPS,
which is where most alternatives break.

| Platform | Endpoint | Caption |
|---|---|---|
| **Instagram** | `https://www.instagram.com/api/v1/oembed/?url=…` | `title` — full caption, newlines and hashtags intact |
| **TikTok** | `https://www.tiktok.com/oembed?url=…` | `title` — same |
| **X** | `https://publish.x.com/oembed?url=…` | **no `title` field** — strip tags from the `html` blockquote's `<p>` |

```ts
const r = await fetch(
  `https://www.instagram.com/api/v1/oembed/?url=${encodeURIComponent(url)}`
);
if (!r.ok) throw new Error(`ig oembed ${r.status}`);   // 404 = No Media Match
const { title: caption, author_name, thumbnail_url, media_id } = await r.json();
```

Verified on Instagram: works for `/p/` **and** `/reel/`; works for personal
accounts, not just business ones; 20/20 successes in a rapid burst with no rate
limit reached (you need ~10/day); and it **fails loudly** — a bad shortcode
returns HTTP 404 with `No Media Match`.

What it does **not** return: the video file, or a full-res image. You get
`thumbnail_url` at 640px. For a photo post that is effectively the image; for a
Reel it is the cover frame — which for short-form content usually carries the
hook text, and is often enough on its own.

> ⚠️ This is the undocumented internal endpoint that `embed.js` uses, not the
> documented oEmbed Meta deprecated in 2020. It could change without notice.
> Mitigating: it powers every Instagram embed on the public web, so killing it
> would break a lot of publishers.

### The trap: `/p/<shortcode>/embed/captioned/`

Widely recommended online. **It is dead, and it dies silently.** Verified:

```
real shortcode      → HTTP 200, 635,992 bytes
invented shortcode  → HTTP 200, 635,989 bytes
```

Three bytes apart. Zero occurrences of the username, zero media URLs, zero
`contextJSON`. It is an empty JavaScript shell. Build on it and you write empty
captions into the database for months while every request returns 200.

This is the concrete instance of the §4 rule below, and it is why that rule is
not paranoia.

### Do not self-host cobalt

The obvious candidate, and it fails twice over. Its Instagram extractor returns
only `{urls, picker, thumb, filename}` — **no caption field exists anywhere in
the source.** And its cookieless Instagram paths return 401/403 today; its own
example config expects a logged-in `sessionid`. `main` has been stale since
2026-04-06 with 274 open issues. You would run a Docker container to get
strictly less than a `fetch()` call.

### When the caption is not enough

| Need | Tool | Notes |
|---|---|---|
| Full-res image / carousel | **instaloader** (`pip`, MIT) | Works anonymously for public posts — 5/5 distinct posts, 10 sequential in 21s. Built-in rate controller. Add only when 640px is genuinely insufficient |
| The video file | **yt-dlp** | Anonymous, returns the caption in `description`. **Video posts only** — photo/carousel posts error with "There is no video in this post" |

Both fail loudly. Neither needs an account for public posts.

**gallery-dl requires login cookies** for Instagram and is disqualified on that
basis, despite being the healthiest-maintained of the lot.

### The legal line, since it now costs nothing to stay on the right side

Both scraping cases that reached judgment — *Meta v. Bright Data* and
*X Corp v. Bright Data*, both 2024, both dismissed — turned on the defendant
**not being logged in**. Public data scraped logged-out was fine.

Every tool recommended above works logged-out. There is no longer any reason to
put a session cookie anywhere near this product. Not legal advice; the practical
downside of the other path is losing the account.

**No genuinely open hosted API exists** for this. Everything advertised as free
is either a free *tier* behind registration, a browser-only web tool with no
API, or the official Graph API with its Meta app review and Business account
requirement.

### The rule that matters more than the vendor choice

> **Validate content, not status codes.**

Every silent failure documented in the research returns HTTP 200. Instagram's
GraphQL came back from a June 2026 outage serving `null` view counts and
scrapers kept happily writing rows. Generic HTML scrapers benchmarked at 48%
success on Instagram — while returning 200s.

Assert a non-empty caption string and a media URL with a plausible
content-length. Anything else is `status: 'failed'` with `last_error` set.

---

## 5 · The pipeline

```
url ─► acquire ─► caption + video url + subtitles?
                       │
                       ├─ subtitles present ──────────────► use them. $0.
                       │
                       ├─ speech, no subtitles ─► ffmpeg -vn ─► Groq ─► transcript
                       │                          (105 KB opus)  (free)
                       │
                       └─ always ─► ffmpeg -skip_frame nokey ─► Gemini ─► screen text
                                    (~6 keyframes, 0.32s)
                                              │
                                              ▼
                                    one Claude call → title, summary, tags
                                              │
                                    thumbnail → R2, video file → deleted
```

### Why keyframes are not optional

**76% of TikTok posts carry text on screen; only 42% carry the poster's voice**
(2023 academic study — older data, directionally stable). A transcript-only
pipeline produces summaries that read fluently and are hollow on most clips.

Measured numbers from the research, on a 45s 1080×1920 clip with ffmpeg at 2
threads:

| Step | Command | Time | Peak RSS |
|---|---|---|---|
| Audio → 16 kHz mono opus | `-vn -ac 1 -ar 16000 -c:a libopus -b:a 16k` | 0.53s | 26 MB → **105 KB file** |
| Keyframes | `-skip_frame nokey -vf scale=432:-2` | **0.32s** | ~70 MB |
| Scene detection | `select='gt(scene,0.3)'` | 3.21s | 74 MB |

**Keyframe extraction is ~10× faster than scene detection and returns
essentially the same frames**, because encoders place IDR frames at cuts. Use
keyframes. Fall back to scene detection only when the keyframe count is
implausible — under 2 or over 20.

Total compute: **~4s CPU and under 100 MB RAM per video, ~20 minutes of CPU per
month** at 300 videos. Whatever else your VPS is doing, it will not notice this.

### Do not self-host Whisper

Groq's free tier covers this workload 64× over. Paid, it is $0.15/month at
$0.04/hour for `whisper-large-v3-turbo`, at 216× real-time. Self-hosting
breaks even somewhere around **10,000 videos/month** — and until then you are
running a smaller, worse model, slower, on CPU you are paying for.

The same logic kills local OCR: PaddleOCR at ~5s/frame × 6 frames × 300 videos
is 2.5 hours of monthly CPU to save $0.28 of Gemini tokens.

### The simpler variant, if the two-step feels fiddly

Skip ffmpeg entirely: upload the MP4 to the Gemini Files API and make **one**
multimodal call. Gemini ingests audio and frames together, so speech and
on-screen text arrive in a single pass. ~$1.50–1.90/month at 300 videos, and it
deletes ffmpeg, Groq, and the keyframe logic from the design.

**Build this first.** Drop to the split pipeline only if the cost or the
fidelity turns out to matter — at under $2/month it very likely will not.

---

## 6 · Repository layout

A pnpm workspace with two packages, `frontend` and `server`, plus `shared/`
which both import directly (no package, no build step).

```
noor/
├─ frontend/                    Next.js — Vercel Root Directory = frontend
│  ├─ app/ components/ lib/
│  └─ lib/api.ts                fetch wrapper, credentials: 'include'
├─ shared/
│  ├─ types.ts                  the API contract: DTOs + the INTERESTS list
│  └─ date.ts                   date parsing both sides need (+ date.check.ts)
├─ server/                      the VPS package
│  ├─ src/
│  │  ├─ api.ts                 entry: middleware, mounts controllers, error handler
│  │  ├─ worker.ts              entry: the poll loop
│  │  ├─ clock.ts               entry: the 15-minute tick (drain, pushes)
│  │  ├─ models/
│  │  │  ├─ schema.ts           Drizzle — single source of truth
│  │  │  └─ index.ts            the pg pool, localhost
│  │  ├─ controllers/           Express routers — request in, response out
│  │  │  ├─ auth.ts             /auth: password, Google, reset
│  │  │  ├─ me.ts               /me: account, capture token, push
│  │  │  └─ items.ts            /capture, /today, /items
│  │  ├─ services/              the logic controllers and the worker call
│  │  │  ├─ pipeline.ts         acquire → read → post-conditions → reminders
│  │  │  ├─ read.ts             Gemini, structured output
│  │  │  ├─ oembed.ts           caption + thumbnail, all three platforms
│  │  │  ├─ capture.ts          rule 8: write the row first
│  │  │  ├─ streak.ts           streak rules + load/save
│  │  │  └─ mail.ts             Resend
│  │  └─ lib/                   plumbing
│  │     ├─ session.ts          cookie sessions, requireUser
│  │     ├─ safe-fetch.ts       the SSRF guard
│  │     ├─ rate-limit.ts       in-process counters
│  │     └─ zone.ts             timezone maths
│  ├─ drizzle.config.ts
│  ├─ noor-api.service  noor-worker.service
│  └─ noor-clock.service  noor-clock.timer
└─ pnpm-workspace.yaml          packages: ['frontend', 'server']
```

Self-checks (`*.check.ts`) sit next to the file they test; `pnpm check` runs them.

**`shared/` has no build step.** Types erase at compile and `date.ts` is plain TS, so there
is no bundling question and no `transpilePackages` — both sides just
import it and `tsc` catches drift on both.

The Drizzle schema stays server-side. The frontend never sees it because the
frontend never touches the database.

---

## 7 · The queue is the `items` table

300 jobs a month is ten a day. Adding Redis and BullMQ to move ten messages a
day is infrastructure for its own sake.

```sql
alter table items add column attempts        int not null default 0;
alter table items add column next_attempt_at timestamptz;
alter table items add column last_error      text;
```

- **Enqueue** = the INSERT you already do (Law 1, `docs/backend.md` §2).
- **Claim** = `... where status='pending' and next_attempt_at <= now()
  order by created_at for update skip locked limit 1`.
- **Retry** = on failure, `attempts + 1`, `next_attempt_at = now() + backoff`.
- **Dead letter** = `attempts > 5` → `status = 'failed'`. A `WHERE` clause.

`FOR UPDATE SKIP LOCKED` is what makes this correct rather than a race — and
with exactly one worker process it is barely even needed. About thirty lines.

**Reach for pg-boss** the day you have a second job type. It is a one-evening
migration and gives you dead-letter queues with redrive, backoff, and cron. Not
before. (Note that it polls — fine on your own Postgres, and exactly what would
have broken the Neon free tier.)

---

## 8 · Ops, in full

Everything below is free and takes about an hour total.

| Need | Tool | Setup |
|---|---|---|
| TLS | **Caddy** | `api.noor.app { reverse_proxy :3001 }` — certs are automatic |
| Process supervision | **systemd** | `Restart=always`, boot persistence, log capture. Not pm2 — that is a supervisor under a supervisor. Not Docker yet — it makes yt-dlp's frequent updates *harder*, because a pinned binary in an immutable image means a rebuild every time a platform changes something |
| Logs | `journalctl -u noor-worker -f` | `console.log` goes straight in, rotation included |
| Errors | **Sentry** free tier | 5,000 errors/month. You will not come close |
| Liveness | **healthchecks.io** free | 20 checks. Ping from a systemd timer; silence → email |
| Deploys | GitHub Action on `paths: ['server/**']` | SSH, `git pull`, `pnpm i --filter server`, `systemctl restart`. Frontend-only commits never touch the box |
| yt-dlp updates | `/etc/cron.daily/` → `yt-dlp -U --update-to nightly` | Track **nightly, not stable** — maintainers answer breakage reports with "update to nightly" |

Two operational notes worth internalising:

**Pin nothing on yt-dlp.** Breakage is always fixed by updating forward, never
by holding back. Before assuming a failure is an IP block, run `yt-dlp -U` and
retry once — it fixes most failures for free, so build that into the retry path.

**Write `last_error` back to the item row.** The failure then shows up in the
app, on the item, on a screen you already open. That is better observability
than any dashboard you would build.

---

## 9 · IP reputation — plan for it, not around it

Ranked worst to least-bad for social platforms:

1. **AWS / GCP / Azure** — and therefore Vercel, Fly, Railway, Render. Blocked
   first and hardest. This is the single strongest argument for your own box.
2. **Hetzner, OVH, Contabo** — heavily used for scraping, well represented on
   blocklists.
3. **DigitalOcean, Linode, Vultr** — marginally better, still datacenter space.
4. **Residential** — the only reliably unblocked option.

There is no clean VPS answer, and no authoritative provider-specific block data
exists — anyone claiming "Hetzner is blocked but Vultr isn't" is guessing.

**So budget for the failure rather than trying to prevent it:** on a block,
`status: 'failed'` with `last_error` visible in the UI, and fall through to
ScrapeCreators. Residential proxies run $1–3/GB at the low end; at 300 videos ×
~10 MB that is only ~3 GB/month, but it is still a worse deal than the vendor
fallback you already have.

The screenshot path remains the most reliable input of all — no vendor, no
scraper, nothing to block.

---

## 10 · Delta to the other docs

| Doc | Change |
|---|---|
| `CLAUDE.md` stack table | DB is self-hosted Postgres on the VPS, not Neon. API is Express 5 on the VPS, not Next.js route handlers |
| `docs/trd.md` §1 | "No queue, no worker" → "no queue *library*; one worker, one box, claiming from `items`" |
| `docs/trd.md` §9 | The 5-minute reminder tick is now a systemd timer on the box. The Neon CU-hour constraint that shaped it no longer applies |
| `docs/backend.md` §11 | `app/api/*` becomes `server/src/controllers/`. Everything else — Law 1, the three doors, the computed door, extraction post-conditions — survives unchanged |
| `docs/memory.md` | Still phase 2, but pgvector is now a `CREATE EXTENSION` away instead of a quota decision |
| `docs/plans/2026-10-07-v1-the-loop.md` | The active plan. Builds everything here plus accounts, the clock and push. The v0 plan is archived |

---

## 11 · Open

1. **What is already on that VPS.** Postgres and a reverse proxy already
   running turns §3 and §8 into an afternoon; a bare box makes it a day.
2. **Domain and subdomain.** §3.2 assumes `noor.app` + `api.noor.app` on one
   registrable domain. If the API ends up on a different apex domain, the auth
   design changes and gets worse.
3. **R2 free-tier storage cap** — not verified here.
4. **Gemini one-call vs the split pipeline** (§5) — build the one-call version
   first and only split it if cost or fidelity actually demands it.
5. **Instagram's oEmbed endpoint is undocumented.** It works today and has every
   commercial reason to keep working, but it is the one external dependency with
   no contract behind it. The screenshot path remains the fallback that cannot
   break — no vendor, no endpoint, nothing to deprecate.

---

## 12 · Ship order, given all of the above

The research collapsed three of the four hard problems. What is left is small.

| | | Needs the VPS? |
|---|---|---|
| 1 | Three oEmbed calls → caption, author, thumbnail | **no** |
| 2 | Postgres + schema + the API | yes |
| 3 | Claude reads caption + thumbnail → title, summary, tags | **no** |
| 4 | iOS Shortcut → share sheet → capture | **no** |
| — | *ship* | |
| 5 | yt-dlp + ffmpeg → full video read | yes |

**Steps 1–4 are the product.** Caption plus the cover frame — which for
short-form content usually carries the hook text — is enough to make a saved
reel findable, which is the entire point. Step 5 upgrades fidelity and can wait
until you have used the thing for a fortnight and can say what it is missing.
