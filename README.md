<div align="center">

# Noor

### You save things and never look at them again. Noor turns each save into one thing to do.

Share a post from Instagram, TikTok or X. Noor reads it, including **what the video actually says**, decides what you owe it, and puts it in front of you on **Today**. If the source states a deadline, Noor reminds you before it closes, and asks tomorrow whether you did it.

A public PWA plus an iOS Shortcut. Real accounts, no teams.

[![Next.js](https://img.shields.io/badge/next.js-16.3-0B0B0B?style=flat-square)](https://nextjs.org/)
[![Express](https://img.shields.io/badge/express-5-0B0B0B?style=flat-square)](https://expressjs.com/)
[![Postgres](https://img.shields.io/badge/postgres-18-0B0B0B?style=flat-square)](https://www.postgresql.org/)
[![Drizzle](https://img.shields.io/badge/drizzle--orm-0.45-0B0B0B?style=flat-square)](https://orm.drizzle.team/)
[![Gemini](https://img.shields.io/badge/gemini-2.5%20flash--lite-0B0B0B?style=flat-square)](https://ai.google.dev/)
[![Groq Whisper](https://img.shields.io/badge/groq-whisper%20v3%20turbo-0B0B0B?style=flat-square)](https://console.groq.com/)
[![Status](https://img.shields.io/badge/status-v1%20running%20locally-E8674A?style=flat-square)](#status)

</div>

---

## See it

<table>
<tr>
<td width="33%" valign="top">
<img src="docs/screenshots/today.png" alt="Today screen: a dated 'Pay rent' to-do closing in 7 days above a video to watch, each with a tick and 'not for me'" /><br/>
<sub><b>Today</b> · the dated <code>do</code> comes first ("closes in 7 days"), then a video to watch. Every card has one tick and a "not for me". The streak is at the top right.</sub>
</td>
<td width="33%" valign="top">
<img src="docs/screenshots/item.png" alt="Item screen for 'Pay rent' showing the action, the deadline card 'closes 1 November' with its source phrase, and the 'did it' button" /><br/>
<sub><b>An item</b> · the action is editable, and the deadline shows <b>the exact phrase it came from</b> ("November 1st"). One primary action: <i>did it</i>.</sub>
</td>
<td width="33%" valign="top">
<img src="docs/screenshots/bookmarks.png" alt="Bookmarks screen with search, filters (all, deadlines, to do, to watch, saved) and three saves" /><br/>
<sub><b>Bookmarks</b> · everything saved, with search and door filters. The thumbnails are stored cover frames.</sub>
</td>
</tr>
<tr>
<td width="33%" valign="top">
<img src="docs/screenshots/welcome.png" alt="Welcome screen: the noor wordmark, 'Stop forgetting what you save.', a fading grid of saved-post icons, and a Get Started button" /><br/>
<sub><b>Welcome</b> · black and white only. The grid is the pile of saves you never went back to.</sub>
</td>
<td width="33%" valign="top">
<img src="docs/screenshots/item-transcript.png" alt="Item screen scrolled to the caption and an expanded 'what's said in the video' transcript" /><br/>
<sub><b>What's said in the video</b> · the Whisper transcript of an Instagram reel, under the caption. It's searchable, and it's what the AI read.</sub>
</td>
<td width="33%" valign="top">
</td>
</tr>
</table>

---

## The problem

Everyone has hundreds of saved posts: a scholarship deadline, a café to try, a 12-minute tutorial. Saving feels like doing. It isn't. The bookmark folder is where intentions go to die.

Noor's answer isn't a better folder. **Each save becomes exactly one obligation**, or explicitly none, and the app asks whether you met it.

## Three doors

The AI puts every save through exactly one door.

| Door | Meaning | The tick |
|---|---|---|
| **watch** | you need to consume this | `▢ watched it` |
| **do** | you need to act on this | `▢ did it` |
| **know** | nothing is owed | none. It never nags |

- **A deadline is a property of a `do`, not a fourth door.** Dated `do`s lead Today in date order. Undated ones rank by your interests × how long they've sat.
- **Today shows 3 things** (up to 7 when the backlog is deep).
- A `watch` or `do` untouched for **14 days drains to `know`**, so the list empties instead of rotting.
- **The streak** counts days with at least one done. Dismissing everything holds it; ignoring the list breaks it. No confetti, no flame, no badges.

---

## How a save works

```mermaid
flowchart LR
    S(["iOS Shortcut<br/><sub>POST /v1/capture</sub>"]) --> A
    W(["In-app save box<br/><sub>POST /v1/items</sub>"]) --> A
    A["API<br/><sub>writes the row first<br/>status = pending</sub>"] --> DB[("Postgres<br/><sub>items = the queue</sub>")]
    DB -->|"FOR UPDATE<br/>SKIP LOCKED"| K["Worker"]
    K --> O["oEmbed<br/><sub>caption · author · cover</sub>"]
    K --> T["yt-dlp → Groq Whisper<br/><sub>first 5 min of audio</sub>"]
    O --> G["Gemini<br/><sub>structured output</sub>"]
    T --> G
    G --> P{"Post-conditions<br/><sub>code decides</sub>"}
    P -->|ready| DB
    P -->|stated deadline| R["reminders<br/><sub>T-7 · T-1 · day of, 09:00 local</sub>"]
    C(["Clock · every 15 min"]) --> R
    R -->|web-push| PH(["Phone"])

    classDef ink fill:#0b0b0b,stroke:#f5f5f5,color:#f5f5f5
    classDef chalk fill:#f5f5f5,stroke:#0b0b0b,color:#0b0b0b
    class A,K,G,C ink
    class DB,P chalk
```

**One measured run, on a real 40-second Instagram reel:** oEmbed 0.4s → transcript 5.6s → Gemini 1.7s. That's about 8 seconds from share to `ready`, for **$0.0001–0.0014 of model spend** depending on whether the cover image is sent. Transcription runs on Groq's free tier.

---

## The hard part: an AI you can trust with your list

A daily list dies the first time it lies to you. One hallucinated deadline, one *"Watch this video"* padding out the top three, and the user stops trusting all of it. So in Noor, **the model parses and code decides.**

```mermaid
sequenceDiagram
    participant Ph as Phone
    participant API
    participant DB as Postgres
    participant Wk as Worker
    participant AI as Gemini

    Ph->>API: share a link
    API->>DB: INSERT item (pending)
    API-->>Ph: saved ✓  (ms, before anything can fail)
    Wk->>DB: claim one row, SKIP LOCKED
    Wk->>AI: caption + transcript + cover frame
    AI-->>Wk: {door, action, due_at, date_label, follow_url…}
    Note over Wk: no action → know<br/>no stated date → no date<br/>date in the past → dropped<br/>date only ever on a do
    opt the post points to an official page
        Wk->>AI: confirm the deadline against that page (through the SSRF guard)
        Note over Wk: the page wins over the caption
    end
    Wk->>DB: UPDATE ready, schedule reminders
```

- **Never lose an input.** [`capture.ts`](server/src/services/capture.ts) writes the row before anything else runs. The same reel shared twice is one row (a unique index on `user_id, url`).
- **The queue is the table.** [`worker.ts`](server/src/worker.ts) claims with `FOR UPDATE SKIP LOCKED`, so a second worker can never double-read. Failures back off 1 → 5 → 30 → 120 → 720 minutes, then dead-letter as `failed`. No queue library.
- **Post-conditions are the contract.** In [`pipeline.ts`](server/src/services/pipeline.ts): an action exists only when the source implies one, and a date exists only when the source states one, in the caption, on the cover image, or **said out loud** in the video.
- **Deadlines are confirmed at the source.** If a post names an official URL (typed, or spoken as "chevening dot org"), a second call reads that page and its date replaces the caption's.
- **A degraded read beats a missing one.** If the model refuses or fails, the save still lands as `know`, still searchable on its caption.
- **A spend brake.** Every call is metered into `spend`. Past `DAILY_SPEND_CAP_USD`, reads pause and saves wait; nothing is dropped.

### Isolation, verified

`user_id` comes from the session, never the client, and every item query is scoped to it. Checked against a real database with two accounts: account B reading, ticking, deleting or fetching the thumbnail of A's item gets **404** on every route, and no cookie gets **401**.

Every server-side URL fetch goes through an SSRF guard ([`safe-fetch.ts`](server/src/lib/safe-fetch.ts)) that refuses private and link-local addresses, including `::ffff:127.0.0.1`. Capture tokens and session tokens are stored only as SHA-256 hashes, and passwords as argon2id.

---

## Tech stack

| Layer | Technology |
|---|---|
| Frontend | Next.js 16.3 (App Router, Turbopack), React 19.2, Tailwind v4, Base UI, Motion |
| API | Express 5, `cookie-parser`, `cors`, Zod 4 |
| Database | Postgres 18 + Drizzle ORM 0.45 (`pg` driver). Full-text search via a generated `tsvector` |
| Worker / clock | Plain Node 22 with `--experimental-strip-types`. No build step, no queue library |
| Acquisition | Unauthenticated oEmbed for Instagram, TikTok and X. No key, no vendor |
| Transcription | `yt-dlp` (audio only, first 5 min) → Groq `whisper-large-v3-turbo` |
| AI read | Gemini `2.5-flash-lite` via its OpenAI-compatible endpoint (`openai` SDK, `zodResponseFormat`) |
| Auth | Email + password (argon2id via `@node-rs/argon2`), session tokens in Postgres. Google sign-in: coming soon |
| Push | `web-push` (VAPID). iOS needs the PWA on the home screen |
| Email | Resend (password reset only) |
| Hosting | One VPS: Next.js, API, worker, clock timer and Postgres, behind a proxy at `/v1` |

---

## Project structure

```
noor/
├── frontend/                  # Next.js PWA: screens, components, API client. No DB access.
│   ├── app/
│   │   ├── page.tsx           # Welcome
│   │   ├── join/  reset/      # auth
│   │   ├── welcome/           # onboarding: interests, then first save (the Shortcut)
│   │   └── app/               # Today · Bookmarks · items/[id] · Settings
│   ├── components/noor/       # item-card, streak, filter-row, today-save…
│   └── lib/                   # api.ts (fetch wrapper), db.ts (client store), auth.ts, push.ts
├── server/                    # runs on the VPS
│   └── src/
│       ├── api.ts             # entry: Express, every route under /v1
│       ├── worker.ts          # entry: the claim loop + spend breaker
│       ├── clock.ts           # entry: 15-min tick. Rescue, 14-day drain, deadline pushes
│       ├── controllers/       # auth · me · items (routes; thin)
│       ├── services/
│       │   ├── capture.ts     # write the row first
│       │   ├── pipeline.ts    # ★ acquire → transcribe → read → post-conditions → reminders
│       │   ├── read.ts        # ★ the two Gemini calls + the spend meter
│       │   ├── media.ts       # yt-dlp audio → Groq Whisper → delete
│       │   ├── oembed.ts      # caption, author, cover per platform
│       │   └── streak.ts      # the streak's three outcomes
│       ├── models/            # Drizzle schema + the one db connection
│       └── lib/               # session, rate-limit, zone (DST-safe time), safe-fetch (SSRF)
├── shared/                    # types + date parsing imported by both sides
└── docs/                      # product, plan, design system, memory (phase 2)
```

Checks are plain `node:assert` scripts named `*.check.ts`: time zones across a DST change, the streak, the SSRF ranges, oEmbed parsing and date parsing. `pnpm check` runs them all.

---

## Getting started

**Prerequisites:** Node 22+, pnpm 10, Docker, plus `yt-dlp` and `ffmpeg` on your PATH (only needed for transcription).

```bash
pnpm install

# Postgres for Noor, on 5433 so it can't clash with a local install
docker run -d --name noor-pg --restart unless-stopped \
  -e POSTGRES_USER=noor -e POSTGRES_PASSWORD=<pick-one> -e POSTGRES_DB=noor \
  -p 5433:5432 -v noor-pg:/var/lib/postgresql postgres:18

cp server/.env.example server/.env
cp frontend/.env.example frontend/.env.local
```

`server/.env`, the minimum to run:

```env
DATABASE_URL=postgres://noor:<pick-one>@localhost:5433/noor
APP_ORIGIN=http://localhost:3000
GEMINI_API_KEY=            # aistudio.google.com. Use a PAID key in production (free tier may train on user notes)
GEMINI_MODEL=gemini-2.5-flash-lite
GEMINI_PRICE_IN_PER_MTOK=0.10
GEMINI_PRICE_OUT_PER_MTOK=0.40
DAILY_SPEND_CAP_USD=5
GROQ_API_KEY=              # console.groq.com. Empty means caption + cover only
```

Create the tables, then the two things Drizzle can't model (the search column and `thumbs`, from plan Task 2 Step 7):

```bash
pnpm db:push
docker exec -it noor-pg psql -U noor -d noor   # paste the Step 7 SQL
```

Run it, one terminal each:

```bash
pnpm api       # http://localhost:3001/v1
pnpm worker    # reads saves
pnpm dev       # http://localhost:3000
pnpm clock     # optional: run the drain + reminders once
```

Sign up with email, pick 3–5 interests, and paste a reel link into the box on Today.

---

## Status

**v1 runs end to end locally.** A real Instagram reel goes in and comes out `ready` with a transcript, a door, an action and a stored cover, on a real Postgres. The isolation check passes and all self-checks pass.

**Before v1 ships**

- [ ] Deploy to the VPS (Next.js, API, worker, clock timer, Postgres) at `noor.victorjayeoba.com`, API under `/v1`
- [ ] Check yt-dlp can reach Instagram from a datacenter IP
- [ ] Build and share the iOS Shortcut, then run the 9-step ship gate on a real iPhone with two accounts
- [ ] Verify a domain on Resend so reset emails reach everyone

**Known issues, found in real runs**

- **Actions come back generic** ("Watch the video on queues…"). Flash-Lite follows the prompt loosely. Next step: tighten the prompt with good and bad examples, then try `gemini-2.5-flash`.
- **"Try it this weekend" became a deadline.** That's a suggestion, not a closing date, and it breaks rule 9. The prompt needs to tell an invitation apart from a deadline.
- **A post with no caption fails**, even when the transcript has content, because oEmbed validation runs first.
- Carousels: only the first image reaches the model.

---

## Where it's going: phase 2, chat over your saves

Chat is built **second, on purpose**. Chat over four bookmarks is worthless; it earns its keep at a few hundred, which is months of real use. The loop has to fill the database first. The full design is in [`docs/memory.md`](docs/memory.md).

**What it is:** not a Q&A box, but a second way into the same loop. *"Got a video that helps with squats?"* returns **the save itself, as a card with its action and its tick**, the same component as Today, counting toward the same streak. A paragraph describing your own bookmark is worse than the bookmark.

```mermaid
flowchart LR
    Q(["question"]) --> F["FTS<br/><sub>exact names: 'Chevening'</sub>"]
    Q --> TR["trigram<br/><sub>typos: 'chevning'</sub>"]
    Q --> V["vector · pgvector<br/><sub>meaning: 'leg day' → 'quad burnout'</sub>"]
    F --> RRF["RRF fusion<br/><sub>Σ 1 / (60 + rank)</sub>"]
    TR --> RRF
    V --> RRF
    RRF --> IX["index tier<br/><sub>top 20 one-liners · ~30 tokens each</sub>"]
    IX --> M["model picks 2–3"]
    M --> CC{"citation check<br/><sub>only ids the tools returned</sub>"}
    CC --> CARDS(["cards with a tick"])

    classDef ink fill:#0b0b0b,stroke:#f5f5f5,color:#f5f5f5
    class RRF,M,CC ink
```

- **Two tiers, not one.** The model reads a cheap index (id, date, one line, action) and drills into only the rows it needs. Over 300 saves that's **~11k tokens and ~$0.06 per question, against ~450k tokens and ~$2.25** for handing over everything. The model choosing 2 of 20 one-liners *is* the reranker.
- **Three legs, one fusion.** Full-text, trigram and vector search each fail differently. Reciprocal Rank Fusion merges them by rank, with no score normalisation.
- **A citation check.** The answer may only cite item ids that the retrieval tools actually returned. A model can invent a perfectly formed uuid; checking is a guarantee, asking is a hope.
- **Scoped like everything else.** Every retrieval query carries `user_id` from the session.
- **Measured, not guessed.** Twenty real questions with known answers, scored by recall@20 on every prompt, model or retrieval change. Embeddings get turned on only if switching the vector leg off actually costs recall.
- **The transcripts pay off here.** You'll find a reel by what was *said* in it.

**Deliberately not building:** a `memories` table or nightly consolidation (merging three café reels into one memory merges three obligations into one), a vector database (pgvector on the Postgres already running), LangChain, a separate reranker, or a graph.

**After that:** saving by Telegram, a leaderboard once there's a crowd (and a privacy model for it), searching the web for a deadline's official source when a post only says "link in bio", every slide of a carousel, and Google sign-in.

---

## The rules

The product's hard rules live in [`CLAUDE.md`](CLAUDE.md); [`docs/product.md`](docs/product.md) is the authority on what Noor is. The ones that shape the code most:

1. **Never lose an input.** The row exists before anything can fail.
2. **A date is only a date when the source says so.** One hallucinated reminder and the user stops trusting all of them.
3. **An action exists only when the source implies one.** The model must be allowed to say `know`.
4. **Noor pushes for deadlines, never for recommendations.**
5. **`user_id` comes from the session, never the client.**
6. **Black and white only.** One primary action per screen. Motion carries meaning or doesn't exist.

<div align="center">
<br/>
<sub>Built by <a href="https://www.victorjayeoba.me">Victor Jayeoba</a> · 2026</sub>
</div>
