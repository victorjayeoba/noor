<div align="center">

# Noor

### You save things and never look at them again. Noor turns each save into one thing to do.

Share a post from Instagram, TikTok or X, or type a note. Noor reads it, including **what the video actually says**, decides whether you owe it anything, finds the official page and **confirms the deadline there**, then reminds you before it closes. Ask it what's due and it answers from your saves, with the saves attached.

A PWA with real accounts, built solo: Next.js, Express, Postgres, Gemini and Groq.

[![License: MIT](https://img.shields.io/badge/license-MIT-0B0B0B?style=flat-square)](./LICENSE)
[![Next.js](https://img.shields.io/badge/next.js-16.3-0B0B0B?style=flat-square)](https://nextjs.org/)
[![Express](https://img.shields.io/badge/express-5-0B0B0B?style=flat-square)](https://expressjs.com/)
[![Postgres](https://img.shields.io/badge/postgres-18-0B0B0B?style=flat-square)](https://www.postgresql.org/)
[![Drizzle](https://img.shields.io/badge/drizzle--orm-0.45-0B0B0B?style=flat-square)](https://orm.drizzle.team/)
[![Gemini](https://img.shields.io/badge/gemini-2.5%20flash--lite-0B0B0B?style=flat-square)](https://ai.google.dev/)
[![Groq](https://img.shields.io/badge/groq-whisper%20%C2%B7%20gpt--oss--120b-0B0B0B?style=flat-square)](https://console.groq.com/)
[![Status](https://img.shields.io/badge/status-v1%20runs%20end%20to%20end%20locally-E8674A?style=flat-square)](#status)

</div>

---

## See it

<table>
<tr>
<td width="33%" valign="top">
<img src="docs/screenshots/up-next.jpg" alt="Up next: a Deadlines group with the Lloyds Bank apprenticeship (Dec 15, in 14 days) and Renew passport (Jan 20), then Quick wins under 15 minutes with two undated to-dos" /><br/>
<sub><b>Up next</b> · deadlines first, soonest first, then up to three quick wins under 15 minutes. Each card has the owl (ask about this save) and "not for me".</sub>
</td>
<td width="33%" valign="top">
<img src="docs/screenshots/item.jpg" alt="An item page: 'what you need' links the official Lloyds application page found by search, lists four requirements, and a deadline card reads 'closes 15 December', quoting 'Applications close 15 December 2026', confirmed at lloydsbankinggrouptalent.com" /><br/>
<sub><b>One save, read for you</b> · from an Instagram reel. Noor found the official page by web search, pulled the requirements off it, and <b>confirmed the deadline there</b>, quoting the exact phrase.</sub>
</td>
<td width="33%" valign="top">
<img src="docs/screenshots/chat.jpg" alt="Ask noor: the question 'what do I need to do before Christmas?', an answer naming the Lloyds deadline, a labelled SUGGESTION paragraph, and the save attached as a card" /><br/>
<sub><b>Ask noor</b> · it answers from your saves only, quotes the deadline, keeps advice in a labelled <i>Suggestion</i>, and hands the save back as a card.</sub>
</td>
</tr>
<tr>
<td width="33%" valign="top">
<img src="docs/screenshots/saves.jpg" alt="Bookmarks: a search box, filters (all, deadlines, to do, saved) and four saves" /><br/>
<sub><b>Bookmarks</b> · everything saved, searchable by what was said in a video, with filters for deadlines, to-dos and things just worth keeping.</sub>
</td>
<td width="33%" valign="top">
<img src="docs/screenshots/welcome.jpg" alt="Welcome screen: the noor wordmark, 'Save anything. Miss nothing.', Instagram, TikTok, YouTube and X icons feeding into an owl, and a Get started button" /><br/>
<sub><b>Welcome</b> · black and white only. Four platforms in, one owl out.</sub>
</td>
<td width="33%" valign="top">
</td>
</tr>
</table>

<sub>Creator thumbnails are blurred in these screenshots.</sub>

---

## The problem

Everyone has hundreds of saved posts: a scholarship deadline, a café to try, a 12-minute tutorial. Saving feels like doing. It isn't. The bookmark folder is where intentions go to die.

Noor's answer isn't a better folder. **Each save becomes exactly one thing to do, or explicitly nothing**, and the hard part is making that trustworthy.

## Two doors

The model puts every save through one of two doors. Code has the final say.

| Door | Meaning | What you see |
|---|---|---|
| **do** | something is owed | an action ("Apply for…"), an effort size, a deadline only if the source states one, reminders |
| **know** | nothing is owed | key points and a summary. Searchable forever, never nags |

- **Up next** shows open to-dos in two groups: **deadlines** (soonest first) and **quick wins** under 15 minutes. Everything else waits in Bookmarks.
- A to-do untouched for **14 days drains to know**, so the list empties instead of rotting.
- **The streak** counts days you finished something. "Not for me" never breaks it; ignoring the list does. No confetti, no flame.

---

## How it works

```mermaid
flowchart LR
    S(["iOS Shortcut<br/><sub>POST /v1/capture · bearer token</sub>"]) --> A
    W(["In-app +<br/><sub>POST /v1/items · session</sub>"]) --> A
    A["API<br/><sub>writes the row first<br/>status = pending</sub>"] --> DB[("Postgres<br/><sub>items = the queue</sub>")]
    DB -->|"FOR UPDATE<br/>SKIP LOCKED"| K["Worker"]
    K --> O["oEmbed<br/><sub>caption · author · cover</sub>"]
    K --> T["yt-dlp → Groq Whisper<br/><sub>first 5 min of audio</sub>"]
    O --> G["Gemini<br/><sub>structured output</sub>"]
    T --> G
    G --> D{"decide.ts<br/><sub>the trust rules</sub>"}
    D -->|"a do with no link"| WS["Tavily search<br/><sub>pick the official page</sub>"]
    WS --> CF["Confirm on the page<br/><sub>through the SSRF guard</sub>"]
    D --> R
    CF --> R["ready + reminders<br/><sub>T−7 · T−1 · the day</sub>"]
    R --> DB
    C(["Clock<br/><sub>every 15 min</sub>"]) -->|web-push| PH(["Phone"])
    Q(["Ask noor"]) --> TL["5 SQL tools<br/><sub>scoped to you</sub>"] --> DB

    classDef ink fill:#0b0b0b,stroke:#f5f5f5,color:#f5f5f5
    classDef chalk fill:#f5f5f5,stroke:#0b0b0b,color:#0b0b0b
    class A,K,G,C,TL ink
    class DB,D chalk
```

Four processes, one Postgres: the **API** ([`api.ts`](server/src/api.ts)), the **worker** ([`worker.ts`](server/src/worker.ts)), the **clock** ([`clock.ts`](server/src/clock.ts)) and the **Next.js app**. No Redis, no queue library, no vector database.

**One measured run** (October 2026, before web search was added) on a real 40-second Instagram reel: oEmbed 0.4s → transcript 5.6s → Gemini 1.7s. About 8 seconds from share to `ready`, for **$0.0001–0.0014 of model spend** depending on whether the cover image is sent. Transcription runs on Groq's free tier.

---

## 1 · Postgres is the queue

A save must never be lost, so the API does one thing before anything can fail: [`capture.ts`](server/src/services/capture.ts) **inserts the row** with `status = pending` and answers. Everything slow happens later, in the worker.

```sql
-- worker.ts: claim one save. SKIP LOCKED means two workers can never take the same row.
update items set status = 'reading', updated_at = now()
where id = (
  select id from items
  where status = 'pending' and (next_attempt_at is null or next_attempt_at <= now())
  order by created_at
  for update skip locked
  limit 1
)
returning id;
```

| Concern | How it's handled |
|---|---|
| **Retries** | A failed read goes back to `pending` with a backoff of 1 → 5 → 30 → 120 → 720 minutes, then dead-letters as `failed`. A provider rate limit takes the same path instead of degrading the save. |
| **Crashed worker** | The clock puts any row stuck in `reading` for 10+ minutes back to `pending`. |
| **Duplicates** | A unique index on `(user_id, url)` makes the same post one save. Share links are normalised first, so `?igsh=…` tracking codes can't split it ([`canonicalUrl`](server/src/services/oembed.ts)). |
| **Cost** | Every model call and web search is metered into a `spend` table. Past `DAILY_SPEND_CAP_USD`, the worker and chat pause and saves wait. Nothing is dropped. |
| **Reminders** | `reminders` rows at T−7 days 09:00, T−1 09:00 and the day itself 08:00, **in the user's time zone** (DST-safe, no date library). The clock writes `sent_at` *before* sending: a crash costs one missed push, never a duplicate. |

---

## 2 · Reading a save: the model parses, code decides

A list dies the first time it lies to you. One invented deadline and you stop trusting all of them. So the model only proposes, and [`decide.ts`](server/src/services/decide.ts) decides.

```mermaid
sequenceDiagram
    participant Wk as Worker
    participant Src as Instagram / TikTok / X
    participant Gq as Groq Whisper
    participant AI as Gemini
    participant Web as Tavily + official page

    Wk->>Src: oEmbed (caption, author, cover)
    Wk->>Gq: yt-dlp audio, first 5 min (alongside the cover download)
    Gq-->>Wk: transcript (the audio file is deleted)
    Wk->>AI: caption + transcript + cover image
    AI-->>Wk: {door, action, due_at, date_label, follow_url, search_query…}
    Note over Wk: decide.ts: no action means know, no stated date means no date,<br/>a know never carries a date
    opt a do that points somewhere, or needs an official page
        Wk->>Web: search, then a second model call picks the OFFICIAL result
        Wk->>Web: fetch that page (SSRF-guarded)
        Wk->>AI: what deadline does the PAGE state?
        Note over Wk: the page's date beats the caption's
    end
    Note over Wk: settleDate — a past date is dropped · your own note can date a do
    Wk->>Wk: UPDATE ready · schedule reminders
```

**The trust rules**, each covered by [`decide.check.ts`](server/src/services/decide.check.ts):

| Rule | Why |
|---|---|
| No action → the save is a **know** | The model must be allowed to say "nothing is owed". A padded list is a lying list. |
| A date counts only if the phrase it came from **names a date** ([`statesADate`](shared/date.ts)) | The model once turned "before it closes" into 2027-01-01. |
| Only a **do** carries a date | A know must never push. |
| A day-only deadline means **23:59 in the user's zone** | Not midnight UTC, which is the day before for half the world. |
| The **official page's** date replaces the post's, and is shown with its exact phrase and source | The caption says "closes soon", the page says "15 December 2026". |
| A date in the past is dropped | A stale reminder is worse than none. |
| Your own note can date a to-do ("deadline is March 1") | You are a source too. |

**Where the text comes from:**
- **oEmbed** ([`oembed.ts`](server/src/services/oembed.ts)): the public endpoints Instagram, TikTok and X use for embeds. No account, no API key, no scraping vendor.
- **What was said** ([`media.ts`](server/src/services/media.ts)): `yt-dlp` pulls *only audio*, *only the first five minutes*, then Groq's `whisper-large-v3-turbo` transcribes it and the file is deleted. Arguments are passed as an array with `--` before the URL, so a URL can never become a flag.
- **Every other fetch** goes through [`safe-fetch.ts`](server/src/lib/safe-fetch.ts): the IP check runs **at connect time, for every DNS answer and every redirect hop**, blocking private, loopback and link-local ranges (including `169.254.169.254` and `::ffff:127.0.0.1`). It allows at most 3 redirects, 10 seconds and 5 MB, and sends no cookies.
- **A degraded read beats a missing one.** If the model fails outright, the save still lands as a searchable know.

---

## 3 · Ask noor: retrieval with tools, not vectors

Most questions about your own saves are **structured**: *what's due this month? what's still waiting? what did I finish last week?* A vector search can't answer "due in the next 30 days". A SQL query can, exactly. So the chat model gets **five tools** ([`chat-tools.ts`](server/src/services/chat-tools.ts)) and decides which to call, up to four rounds, then must answer.

| Tool | What it runs |
|---|---|
| `search_saves` | Postgres full-text search over title, action, caption, **the video transcript**, tags and your note, ranked with `ts_rank_cd` |
| `list_deadlines` | Open to-dos due between now and *N* days |
| `list_open` | Everything still waiting on you, ranked like Up next |
| `list_done` | What you finished between two dates, in your time zone |
| `get_save` | One save in full: requirements, where the deadline was confirmed, the transcript, your note |

```mermaid
sequenceDiagram
    participant U as You
    participant API
    participant M as gpt-oss-120b (Groq)
    participant T as Tools (SQL)

    U->>API: "what's closing this month?"
    API->>API: save the question first · per-user limits · spend cap
    API->>M: rules + today in your zone + saves already in this chat
    M->>T: list_deadlines(within_days: 30)
    T-->>M: [{n: 1, title, due, due_phrase, effort}]  one-liners, never ids
    M->>T: get_save(n: 1)   (only if it needs detail)
    M-->>API: answer that quotes the due_phrase and cites save 1
    API->>API: citation check: keep only numbers the tools handed out
    API-->>U: answer + the cited saves as cards
```

- **Two tiers.** Tools return compact one-liners (the *index tier*); the model calls `get_save` only for what it needs. Cheap on tokens, and choosing 2 of 20 one-liners *is* the reranking.
- **The model never sees an id.** Each save gets a number `n` in a per-chat **register**. The answer may cite only numbers the server handed out ([`cite.ts`](server/src/lib/cite.ts)). An answer citing nothing real is replaced, never shown.
- **Facts and advice are kept apart.** The system prompt requires facts first, then any recommendation in a paragraph starting `Suggestion:`, which the app styles differently. Deadlines must be quoted, never computed.
- **Scoped twice.** Every tool query is filtered by the user id from the session; the model cannot ask for anyone else's data.
- **Swappable provider.** Chat runs on any OpenAI-compatible endpoint (`CHAT_BASE_URL`). It's Groq here because Flash-Lite answered emptily after tool calls in testing. Unset, it falls back to Gemini.

**Next step for retrieval:** full-text search misses meaning ("job stuff" won't find "apprenticeship") and typos. The [retrieval eval](#evals) puts numbers on it: 15% recall on synonyms and 17% on typos. The plan is hybrid search, adding trigram matching for typos and pgvector for meaning, fused with Reciprocal Rank Fusion (`Σ 1/(60 + rank)`), and shipped only if it beats that baseline. The design is in [`docs/memory.md`](docs/memory.md).

---

## Evals

Two evals measure the two promises Noor makes: *it reads a save correctly* and *it can find it again*. Both live in [`server/evals/`](server/evals) and write their results to [`server/evals/results/`](server/evals/results), so every change to a prompt, model or search is compared against the last run.

**Retrieval** ([`retrieval.eval.ts`](server/evals/retrieval.eval.ts)): 40 saves loaded for a throwaway user, 30 queries run through Ask noor's real `search_saves` tool, scored on whether the right saves come back in the top 5. No model calls, so it is free and deterministic.

| Query kind | Example | Recall@5 | MRR |
|---|---|---|---|
| Exact words | `chevening`, `docker compose` | 100% | 1.00 |
| Only said in the video | `anchor high` (from a transcript) | 100% | 1.00 |
| Synonym | `restaurant` → a brunch café | 15% | 0.25 |
| Typo | `chevning`, `jolof` | 17% | 0.17 |
| **All 30** | | **61%** | **0.63** |

Full-text search is exact about words, including words spoken in a video, and blind to meaning and spelling. That baseline is the bar hybrid search has to clear.

**Reading** ([`reading.eval.ts`](server/evals/reading.eval.ts)): 30 hand-labelled posts and notes ([`reading.cases.ts`](server/evals/reading.cases.ts)) run through the real model and [`decide.ts`](server/src/services/decide.ts), with "today" fixed so dates are stable. It reports door accuracy, whether stated deadlines land on the right day, and the number that matters most: **deadlines invented where the source stated none**, both what the model proposed and what survived the trust rules. The cases include the hard ones: a deadline said only out loud, a misleading caption, "try it this weekend", "before it closes", "applications open in March", and a deadline already past. It is cached per case, so a run cut short by a free-tier quota resumes where it stopped.

```bash
pnpm eval:retrieval   # free, about 2 seconds
pnpm eval:read        # about 30 model calls; a free Gemini key allows 20 a day
```

---

## Security and cost

| | |
|---|---|
| **Isolation** | `user_id` comes from the session, never the request. Every item and chat query carries it. Checked with two real accounts: B gets **404** on every route for A's data. |
| **Secrets at rest** | Session and capture tokens are random 32-byte values stored only as SHA-256. Passwords are argon2id. Login compares against a dummy hash when the account doesn't exist, so timing doesn't reveal it. |
| **Rate limits** | Login: 30/min per IP and 10/min per IP + email. Password reset: 10/hour per IP and 3/hour per email. Sign-up: 5/min per IP. Capture: 20/min per token and 60/min per IP. Chat: 20/min and 100/day per user. Saves: 200/day per user. |
| **Sign-out** | Turns off push on that device first, so a shared laptop stops showing your deadlines. |
| **Spend** | A daily cap across every model call and web search, enforced before each job and each chat message. |
| **Privacy** | Original audio is never stored. Logs record *why* a chat answer failed, never the question or the answer. |

---

## Tech stack

| Layer | Technology |
|---|---|
| Frontend | Next.js 16.3 (App Router), React 19.2, Tailwind v4, Base UI, Motion, NumberFlow. A PWA with web push |
| API | Express 5, Zod 4, `cookie-parser`, `cors` |
| Database | Postgres 18 + Drizzle ORM 0.45 (`pg`). Full-text search via a generated, weighted `tsvector` with a GIN index |
| Worker / clock | Plain Node with `--experimental-strip-types`: no build step, no queue library |
| Reading | Gemini `2.5-flash-lite` through its OpenAI-compatible endpoint (`openai` SDK, `zodResponseFormat` structured output) |
| Transcription | `yt-dlp` (audio only) → Groq `whisper-large-v3-turbo` |
| Web search | Tavily, results confirmed by a second model call and fetched through the SSRF guard (`undici`) |
| Chat | Groq `openai/gpt-oss-120b` with tool calling (any OpenAI-compatible provider) |
| Auth | Email + password (argon2id via `@node-rs/argon2`), session tokens in Postgres |
| Push / email | `web-push` (VAPID) · Resend for password resets |
| Checks | Plain `node:assert` scripts (`*.check.ts`): time zones across DST, the streak, SSRF ranges, oEmbed and URL normalising, date parsing, citations, the trust rules |

---

## Project structure

```
noor/
├── frontend/                      # Next.js PWA. Talks to the API only, never the database
│   ├── app/
│   │   ├── page.tsx               # Welcome
│   │   ├── join/  reset/          # sign up, sign in, password reset
│   │   ├── welcome/               # onboarding: interests, then the first save
│   │   └── app/                   # Up next · chat · bookmarks · items/[id] · settings
│   ├── components/noor/           # item-card, today-save (+), chat-message, streak…
│   └── lib/                       # api.ts, db.ts (client cache + polling), plan.ts, push.ts
├── server/src/
│   ├── api.ts                     # entry: Express, every route under /v1
│   ├── worker.ts                  # entry: the claim loop + spend breaker
│   ├── clock.ts                   # entry: rescue, 14-day drain, deadline pushes
│   ├── controllers/               # auth · me · items · chats (thin)
│   ├── services/
│   │   ├── capture.ts             # write the row first
│   │   ├── pipeline.ts            # ★ acquire → transcribe → read → decide → confirm → reminders
│   │   ├── decide.ts              # ★ the trust rules (pure, checked)
│   │   ├── read.ts                # the Gemini calls + the spend meter
│   │   ├── chat.ts                # context layers + the tool loop
│   │   ├── chat-tools.ts          # the five retrieval tools
│   │   ├── media.ts  oembed.ts    # what was said · what was posted
│   │   └── websearch.ts  streak.ts
│   ├── models/                    # Drizzle schema + one connection
│   └── lib/                       # session, rate-limit, zone (DST-safe), safe-fetch (SSRF), cite
├── server/evals/                  # ★ reading + retrieval evals, their data, and results/
├── shared/                        # types + date parsing, used by both sides
└── docs/                          # product, PRD, TRD, design system, plans and specs
```

---

## Getting started

**Prerequisites:** Node 22+, pnpm 10, Postgres 18, and `yt-dlp` + `ffmpeg` on your PATH (transcription only). On macOS:

```bash
brew install node pnpm postgresql@18 yt-dlp ffmpeg
```

**1. Database.** Noor expects Postgres on port **5433**, so it can't clash with another install. Either Homebrew:

```bash
sed -i '' 's/^#\{0,1\}port = .*/port = 5433/' /opt/homebrew/var/postgresql@18/postgresql.conf
brew services start postgresql@18
psql -p 5433 -d postgres -c "create role noor login password '<pick-one>'" -c "create database noor owner noor"
```

or Docker:

```bash
docker run -d --name noor-pg -e POSTGRES_USER=noor -e POSTGRES_PASSWORD=<pick-one> \
  -e POSTGRES_DB=noor -p 5433:5432 -v noor-pg:/var/lib/postgresql postgres:18
```

**2. Install and configure.**

```bash
pnpm install
cp server/.env.example server/.env
cp frontend/.env.example frontend/.env.local
```

`server/.env`, the minimum to run:

```env
DATABASE_URL=postgres://noor:<pick-one>@localhost:5433/noor
APP_ORIGIN=http://localhost:3000
GEMINI_API_KEY=                 # aistudio.google.com. Use a paid key in production
GEMINI_MODEL=gemini-2.5-flash-lite
GEMINI_PRICE_IN_PER_MTOK=0.10   # $ per million tokens, from Google's pricing page; the spend cap depends on it
GEMINI_PRICE_OUT_PER_MTOK=0.40
DAILY_SPEND_CAP_USD=5
GROQ_API_KEY=                   # console.groq.com. Empty = caption and cover only, no transcript
```

Optional: `TAVILY_API_KEY` (official-page search), `CHAT_BASE_URL` / `CHAT_API_KEY` / `CHAT_MODEL` and its prices (chat on Groq), `RESEND_API_KEY` (reset emails), and the `VAPID_*` keys for push (`pnpm --filter @noor/server exec web-push generate-vapid-keys`). `VAPID_SUBJECT` must start with `mailto:`.

**3. Create the tables**, then the two things Drizzle can't model:

```bash
pnpm db:push
psql postgres://noor:<pick-one>@localhost:5433/noor
```

```sql
alter table items add column search tsvector generated always as (
  setweight(to_tsvector('english', coalesce(title, '')),      'A') ||
  setweight(to_tsvector('english', coalesce(user_note, '')),  'A') ||
  setweight(to_tsvector('english', coalesce(action, '')),     'A') ||
  setweight(to_tsvector('english', coalesce(caption, '')),    'B') ||
  setweight(to_tsvector('english', coalesce(transcript, '')), 'C') ||
  setweight(to_tsvector('english', coalesce(summary, '')),    'B') ||
  setweight(array_to_tsvector(coalesce(tags, '{}')),          'B')
) stored;
create index items_search_idx on items using gin (search);
create table thumbs (
  item_id uuid primary key references items on delete cascade,
  type    text  not null,
  bytes   bytea not null
);
```

**4. Run**, one terminal each:

```bash
pnpm api       # http://localhost:3001/v1, restarts on change
pnpm worker    # reads saves
pnpm dev       # http://localhost:3000
pnpm clock     # one tick: rescue, drain, reminders. Production runs it on a timer
```

Sign up, pick a few interests, then tap **+** on Up next and paste a reel link. On a laptop, onboarding skips the iOS Shortcut steps.

**Checks:** `pnpm check` runs every `*.check.ts`. No database or API keys needed. The [evals](#evals) need the database (and a model key for reading).

---

## Status

**v1 runs end to end locally:** capture, transcription, reading, official-page confirmation, Up next, reminders and Ask noor, on real posts.

**Next**
- [ ] Deploy to one VPS (Next.js, API, worker, clock timer and Postgres behind a proxy at `/v1`), and check `yt-dlp` can reach Instagram from a datacenter IP
- [ ] Publish the iOS Shortcut for saving from the share sheet. Until then, save with **+** in the app
- [ ] Hybrid retrieval for Ask noor (trigram + pgvector + RRF), shipped only if it beats the [retrieval eval](#evals) baseline
- [ ] Publish the reading eval's numbers from a full run (a free Gemini key's 20 requests a day can't finish all 30 cases at once)

**Known limits**
- A post with an empty caption fails, even when its transcript has content.
- Carousels: only the first image reaches the model.
- A free Gemini key allows only 20 reads a day. Production needs a paid key, which also keeps saves out of Google's training data.

---

## The rules

The product's hard rules live in [`CLAUDE.md`](CLAUDE.md), and [`docs/product.md`](docs/product.md) is the authority on what Noor is. The ones that shape the code most:

1. **Never lose an input.** The row exists before anything can fail.
2. **A date is only a date when the source says so.**
3. **An action exists only when the source implies one.** The model must be allowed to say `know`.
4. **Noor pushes for deadlines, never for recommendations.**
5. **`user_id` comes from the session, never the client.**
6. **Black and white only.** One primary action per screen. Motion carries meaning or doesn't exist.

---

## License

MIT, see [`LICENSE`](./LICENSE).

<div align="center">
<br/>
<sub>Built by <a href="https://www.victorjayeoba.me">Victor Jayeoba</a> · 2026</sub>
</div>
