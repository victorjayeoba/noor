# Noor — project rules

**You save things on social media and never look at them again. Noor turns each
save into one thing to do, and asks you tomorrow whether you did it.**

You share a post from Instagram, TikTok or X. Noor reads it, decides what you
owe it, and puts it in front of you on Today. When the source states a
deadline, Noor reminds you before it closes.

**Public product, real accounts. PWA plus an iOS Shortcut. No teams.**

`docs/product.md` is the authority on what Noor is. When this file and that one
disagree, product.md wins, and this file gets fixed.

---

## The two doors

Every save lands in exactly one. The AI decides, per save. Every feature must
serve the loop; if it serves none, it does not ship.

| Door | Meaning | The tick |
|---|---|---|
| **do** | there is an action point: something to do in the world | `◯ done` |
| **know** | nothing is owed | none — it never nags |

**There is no "watch" (retired 2026-10-25).** Noor watches the video *for* you:
the read extracts the action point, **why it matters** (`summary`) and up to
3 **key points** (`key_points`), so nobody needs to go back and rewatch. If the
only possible action is "watch it", the save is a `know`, with its key points.
`docs/superpowers/specs/2026-10-25-action-points-design.md`.

**A deadline is a property of a `do`, not a door.** Today is **the plan**:
action points only, dated `do`s first in date order, then undated ones by your
interests × how long they have sat. A `do` untouched for 14 days drains to
`know`, so the list empties instead of rotting. Every Up next card has a noor
**owl** that opens a chat about that save.

**Up next** (was "Today") groups the plan into **DEADLINES** (every dated `do`,
soonest first; the first 3 show, the rest behind "Show N more") and **QUICK
WINS** (undated, `effort = quick`, up to 3). Everything else waits in Saves.
`frontend/lib/plan.ts`. Cards have **no tick** (removed 2026-10-25, owner's
call): tap a card to open it, and mark it **done** on the item page. Cards keep
**"not for me"** and the owl. The streak counts days with ≥1 done. Dismissing
everything, or having nothing to do, holds the streak; ignoring the list
breaks it.

Tabs: **Up next · Chat · Settings** ("Up next" was "Today": it holds every deadline and the quick wins, not just today's). Bookmarks is not a tab; it opens from
Settings ("Your saves"). Chat ("Ask noor", also in the Today **+** menu) is
retrieval over your own saves, phase 2 (`docs/memory.md`). The tab and screen
exist; the RAG behind them is the next spec.

---

## Hard rules

These override instinct, defaults, and anything that "looks normal."

1. **Build from the kit, never hand-roll.** Components come from
   `docs/components.md`. If a component exists there, using anything else —
   including writing it yourself — is wrong.
2. **Motion carries meaning or does not exist.** Every animation maps to exactly
   one meaning in `docs/motion.md`. No decorative motion. Ever.
3. **Black and white only. No yellow, no brand hue.** The accent is `chalk`
   (`#FFFFFF`) on ink, or ink on a chalk fill. Greys do the hierarchy. The
   only colour in the product is `alert`, for failure and destructive actions.
4. **Shrikhand is display only.** Single weight, no italic, breaks below ~32px.
   Wordmark, screen titles, big numbers. Inter does every other pixel.
5. **Do not decorate auth.** Motion on a login form reads as slow and
   untrustworthy. Restraint there is what makes onboarding land.
6. **Noor speaks in first person during onboarding only.** Once the user is
   inside the app, the interface goes quiet and neutral. A tool that keeps
   talking about itself is exhausting by week two.
7. **One primary action per screen.** Secondary actions are text links. On
   Up next, the primary action is opening a card; on the item page, it is
   **done**.
8. **Never lose an input.** Every capture writes a row before anything else runs.
9. **A date is only a date when the source says so.** No inferred deadlines.
   One hallucinated reminder and the user stops trusting all of them.
10. **An action exists only when the source implies one.** The AI must be
    allowed to return `know`. "Watch this video" at the top of a daily list
    poisons it within a week.
11. **Noor pushes for deadlines, never for recommendations.** The second kind
    trains people to mute the first.
12. **`user_id` comes from the session, never the client.** Every item query is
    scoped to it. This is the single most dangerous thing to get wrong.
13. **Do not reach for training-data defaults.** No gradient hero, no
    shadcn-dashboard grid, no glassmorphism, no feature-card carousel — and on
    the streak, no confetti, no badges, no flame, no progress ring. If a layout
    feels familiar, that is the signal to throw it out.

---

## Stack

| Layer | Choice |
|---|---|
| Frontend | Next.js 16 (App Router, TypeScript) on the **same VPS** as the API — **frontend only, no DB access**. Never add `frontend/app/api/` |
| Layout | `frontend/` (Next app), `server/` (VPS), `shared/` (types + date maths, imported as `@shared/*` and `../../shared/*.ts`) |
| Styling | Tailwind v4, tokens in `frontend/app/globals.css` |
| Fonts | Shrikhand (display) + Inter (everything else) |
| API | Express 5 on the VPS, every route under `/v1`. One origin: `noor.victorjayeoba.me`, the proxy sends `/v1/*` to :3001 and the rest to Next on :3000 |
| DB | **Self-hosted Postgres on the VPS, localhost only** + Drizzle ORM |
| Worker | Node on the same box, claims from the `items` table |
| Clock | systemd timer every 15 min — the 14-day drain and deadline pushes |
| Acquisition | **Unauthenticated oEmbed** — Instagram, TikTok, X. No account, no key, no vendor |
| Transcription | yt-dlp pulls the first 5 min of **audio only** → Groq `whisper-large-v3-turbo` (free tier) → temp deleted. No key or a block → caption + cover only |
| Capture | iOS Shortcut → `POST /v1/capture` with a per-user bearer token |
| AI | **Gemini** via its OpenAI-compatible endpoint (`openai` SDK, Chat Completions) — structured outputs via `zodResponseFormat`, vision over the cover frame. Model set by `GEMINI_MODEL`. **Paid tier in production** (free tier may train on user notes) |
| Auth | **In Express** — email + password (argon2id). Google sign-in is "coming soon": removed for v1, button disabled. Session tokens in Postgres. Not Auth.js |
| Push | `web-push` (VAPID). iOS needs the PWA on the home screen |
| Email | Resend — password reset only |
| Files | Thumbnails in Postgres `bytea`; R2 once that passes a few GB. Originals never stored |

**No queue library; one worker.** It polls `items` with `FOR UPDATE SKIP
LOCKED`; `attempts`, `next_attempt_at` and `last_error` are the retry and
dead-letter path. Postgres is on localhost and never exposed; only `:443` is
open. **Every server-side fetch of a URL goes through the SSRF guard.** See
`docs/infrastructure.md`.

---

## Docs

| File | What is in it |
|---|---|
| `docs/product.md` | **what Noor is** — the doors, the loop, streak, notifications, schema, v1 scope. *Start here.* |
| `docs/plans/2026-10-07-v1-the-loop.md` | **the active plan.** v1, task by task. |
| `docs/infrastructure.md` | where everything runs — the VPS, the split with Vercel, acquisition, ops |
| `docs/design-system.md` | palette, type, spacing, the contrast rules |
| `docs/motion.md` | the motion language — which animation means what |
| `docs/components.md` | the component kit, props, install commands |
| `docs/screens.md` | every screen — layout, states, components, primary action |
| `docs/copy.md` | every word in the product |
| `docs/memory.md` | retrieval and chat. **Phase 2.** |
| `docs/backend.md`, `docs/trd.md` | ⚠️ **pre-pivot.** Useful for reasoning (extraction post-conditions, DST, idempotency); the plan supersedes their schema, routes and auth |
| `docs/prd.md` | ⚠️ **superseded** by `docs/product.md`. History only. |

---

## Status

**v1 runs end to end locally (2026-10-25).** Postgres 18 in Docker (`noor-pg`,
port 5433), schema pushed plus plan Task 2 Step 7 SQL. A real Instagram reel
goes share → `ready` with transcript, door, action and stored cover, on Gemini +
Groq. The isolation check passes (B gets 404 on every route for A's item).
Self-checks pass; both sides typecheck.

**Known issues from real runs:** actions come back generic (Flash-Lite, so
tighten the prompt first); a post with an empty caption fails even when its
transcript has content. Invented deadlines (rule 9) are closed in code since
2026-12-03: `statesADate` needs a calendar day, or a relative day with a
deadline word, so "come through Saturday" and "open in March" carry no date.

Next: fix those three → Task 15 (deploy everything to the VPS under one origin,
the Shortcut, the 9-step ship gate on an iPhone).
