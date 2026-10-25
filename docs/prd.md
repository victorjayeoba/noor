# Noor — product requirements

> ⚠️ **Pre-pivot (2026-09-30).** Superseded in full by `docs/product.md`. History only. `docs/product.md` is the
> authority on what Noor is; `docs/plans/2026-10-07-v1-the-loop.md` on how v1 is built.

**v2 · 2026-09-05 · Victor Jayeoba**
Supersedes `docs/archive/prd-v1-2026-09-04.md`. Where the two disagree, this wins.

Design lives in `docs/design-system.md`, `docs/motion.md`, `docs/screens.md`,
`docs/copy.md`. This document is product and engineering only.

---

## 1 · One-liner

Noor is a personal second brain. Send it a link, a thought, or a screenshot.
It reads the thing, decides what it is, and puts it where it belongs — then comes
back to you before it matters.

**save anything. miss nothing.**

---

## 2 · Why this exists

- Scrolling costs hours and leaves nothing behind. You want the context of a
  video without watching it.
- Things get saved in ten different places — Instagram saves, TikTok favourites,
  X bookmarks, WhatsApp, screenshots, forty browser tabs — and die there.
- Applications, scholarships, and appointments get missed because the date lived
  in a tab you closed or a screenshot you never opened again.
- **Saved is not the same as remembered.** Every existing tool stops at saved.

---

## 3 · The three doors

The core model. Every capture ends in exactly one of three places, and Noor
decides which. Every feature must serve one of these.

| Door | Trigger | The user gets |
|---|---|---|
| **On the calendar** | the source contains a real date | scheduled + reminded ahead of time |
| **On your list** | an action, no fixed date | a nudge, not a deadline |
| **In your memory** | knowledge only | searchable, returned when asked |

This replaces v1's framing of "a deadline field on an item." The destination is
a first-class output of extraction, not a side effect.

---

## 4 · Principles

1. **One pipe.** Every input runs the same capture → read → route → remind loop.
   Sources differ only in how they are fetched.
2. **Extraction is the product.** Quality lives in the prompt and the router, not
   in the scrapers.
3. **Never lose an input.** A row is written before anything else runs. Always.
4. **Trust is the currency.** One hallucinated deadline and every reminder after
   it gets ignored. Confidence gates are load-bearing, not polish.
5. **Personal first.** One user. No teams, no roles, no signup funnel.
6. **Explainable.** Every part describable in one sentence to another engineer.

---

## 5 · User and scope

- **User:** one person (Victor). Devices: phone as an installed PWA, laptop browser.
- **Auth:** email + password, and Continue with Google. *(Changed from v1's magic
  link — a password flow is what the onboarding screens are designed around.)*
- **v1 scope:** capture (link · note · screenshot), ingest, AI extraction and
  routing, calendar + reminders, conversational onboarding with voice, ask-your-memory.
- **Not in v1:** folder tree, calendar sync, multi-user, native apps, in-house
  scrapers, vector search, sharing, light theme.

---

## 6 · Inputs

Three kinds, all through the same drop bar.

| Kind | How it arrives | Read by |
|---|---|---|
| **link** | paste, Android share target, iOS Shortcut | provider fetch (§8) |
| **note** | typed directly | passthrough |
| **screenshot** | paste, drag-drop, paperclip, share target | Claude vision |

**Screenshots are first-class and land early.** They need no vendor, no scraper,
and no fallback path — the image goes straight to a vision model. It is the most
reliable input in the product and the most natural mobile gesture: the flyer, the
WhatsApp message with a date, the story that expires in 24 hours.

**The optional note.** Every capture can carry one line of user context —
`why are you saving this?`. It is the single strongest signal available to the
extractor, since it states intent that the source itself never contains. One
optional field, large accuracy gain. It is passed into the extraction prompt.

---

## 7 · Features

### P0 — v1

**F1 · Capture.** Drop bar on Home accepting link, text, or image. Android Web
Share Target. iOS Shortcut POSTing to a capture endpoint with a personal token.
Optimistic UI — the card appears instantly showing `reading…`, then fills in.

**F2 · Ingest.** Source detection by hostname or MIME. Fetch through a provider
interface (§8). Normalise to one Item shape. Status machine
`pending → reading → ready | failed`. Failed items keep the URL and offer manual paste.

**F3 · Extraction and routing.** One model call per item, strict JSON out (§9).
Produces the destination, the date, the summary, and the exact phrase the date
came from.

**F4 · Calendar and reminders.** Any item routed to the calendar gets reminders
at T−7d, T−1d, and the morning of. Web push when subscribed, email always.
Upcoming screen grouped by week. Application status
`saved → in progress → submitted → closed`; submitting silences reminders.

**F5 · Conversational onboarding.** Four questions — **name, purpose, focus,
the one thing** — each answerable three ways: typed, spoken, or by tapping a
suggestion chip that writes its text into the input. Noor speaks back. The
user's fourth answer becomes their first real item, live, in front of them.
See `docs/screens.md` §4 and the chip lists in `docs/copy.md`.

The chips are shortcuts past typing, **not** multiple choice. A tapped answer and
a typed answer produce identical data, because the text field remains the source
of truth in both cases. This is what makes the flow fast on a phone without
flattening the answers into our categories.

**F6 · Memory.** Postgres full-text search over title, summary, text, tags.
Answers cite items; tapping a citation opens it.

**F7 · Correction.** `not a date` removes a wrong extraction in one tap and
cancels its reminders. Cheap to build; it is what preserves trust after the first
mistake.

### P1

Daily digest · manual tags and pinning · folder tree (when the flat list stops
being scannable) · watch-later queue · search filters.

### P2

Google Calendar sync · native app (Expo) with a real iOS share extension ·
embeddings when full-text search feels weak · sharing an item by link.

---

## 8 · What Noor can read

| Source | v1 | If it fails |
|---|---|---|
| screenshot / image | yes — Claude vision | nothing to fail; the image is the record |
| web page | yes | manual paste |
| typed note | yes | n/a |
| PDF | yes | n/a |
| YouTube | yes | manual paste |
| X / Threads | public post text | manual paste |
| TikTok / Instagram | **deferred past v1** | manual paste of the caption |

TikTok and Instagram are a vendor bet. Make it *after* the loop is proven, not
while building it — screenshots cover most of the same ground and cannot break.

Provider interface, fetch rules, and the SSRF guard on user-supplied URLs:
**`docs/trd.md` §6.**

---

## 9 · Extraction contract

**Model:** Claude Opus 5 via the Anthropic TypeScript SDK, structured output
enforced with a JSON schema, vision enabled for screenshots.

**Input:** the `Fetched` record + the user's optional note + the user's profile
paragraph from onboarding.

```json
{
  "kind": "link | note | screenshot",
  "type": "video | post | article | application | event | flyer | message | note | other",
  "title": "string",
  "summary": "2-3 sentences, plain language",
  "key_points": ["string"],
  "destination": "calendar | list | memory",
  "due_at": "ISO 8601 datetime or null",
  "date_confidence": "high | medium | low | none",
  "date_label": "the exact phrase in the source the date came from, or null",
  "next_action": "string or null",
  "tags": ["string"],
  "requirements": ["string"],
  "confidence": 0.0
}
```

**`date_label` exists for the interface.** The Item screen sweeps the citron
highlighter over precisely that phrase, so the user can see *where* the date came
from and judge it themselves. It is the difference between a machine asserting a
date and a machine showing its work.

**Rules in the prompt:**

- `due_at` is set only when a specific date appears in the source. Vague "soon"
  is null, with a note in `next_action`.
- Only `high` and `medium` confidence schedule reminders. `low` shows the date
  greyed with a `confirm?` affordance.
- `destination` is `calendar` only when `due_at` is non-null. Otherwise `list` if
  `next_action` exists, else `memory`.
- The user's note overrides inferred intent when the two disagree.
- Application detection triggers on apply · deadline · eligibility · scholarship ·
  fellowship · internship · submission.
- Summaries are written for someone who did not watch or read the source.

**Quality gate.** A fixture set of 25 real captures — 5 links, 5 videos,
**10 screenshots**, 5 notes — with expected destination, date, and title. Run it
on every prompt change. This is the one test that protects the product.

---

## 10 · Data model

Seven tables: `users`, `accounts`, `items`, `reminders`, `push_subs`, `threads`,
`messages`. No `folders` table in v1. Search is a generated tsvector over title,
user_note, summary, tags, and text — no vector store.

Columns, indexes, and DDL: **`docs/trd.md` §3.**

### What the onboarding answers do

**Onboarding data that does not change the app is a survey, not onboarding.**
Every answer has a job, and each one is stored structured — not just melted into
a profile paragraph — because prioritisation needs to query it.

| Answer | Column | Job |
|---|---|---|
| name | `name` | used in copy throughout |
| purpose | `purpose[]` | decides what Home leads with, and how insistent reminders are |
| focus | `focus_areas[]` | filing vocabulary in the extraction prompt, and ranking weight on new items |
| the one thing | first `items` row | their first real item, created before they reach Home |

`profile_text` is generated *from* those columns for the extraction prompt. The
columns stay authoritative so they can be edited later without re-parsing prose.

**Purpose drives the Home layout.** A deadline-led purpose (`never miss a
deadline`, `keep track of my applications`, `hold my appointments`) makes Home
lead with what is due. A memory-led purpose (`remember what i read`, `get the
gist without watching`) makes Home lead with what was recently saved. Same data,
two orderings, chosen by what the user actually said they came for.

**Focus areas rank new items.** An item whose tags intersect the user's
`focus_areas` sorts above one that does not, and gets the benefit of the doubt on
a medium-confidence date. This is a ranking weight, not a filter — nothing is
ever hidden because it did not match.

`search` is a generated tsvector over title, summary, text, user_note, tags,
with a GIN index. No vector table.

---

## 11 · Architecture

Next.js 15 App Router on Vercel · Neon Postgres + Drizzle · Claude Opus 5 ·
Cartesia for voice · Vercel Blob for screenshots · Resend for email · web-push.

**No queue and no worker.** Every fetch is an HTTP call, so ingestion runs in
Next.js `after()` and the user gets an instant response. A single daily cron
sweeps anything that died mid-run and sends the day’s reminders.

Full topology, route contracts, and integration detail: **`docs/trd.md` §1 and §5**.

## 12 · Notifications

- Web push on Android and desktop; on iPhone only after Add to Home Screen, with
  a one-time banner explaining it.
- Email for every reminder, always, as the reliable channel.
- Schedule: T−7d 09:00, T−1d 09:00, T−0 08:00 in the user's timezone.
- Quiet by default. No notification when an item finishes reading.

---

## 13 · Success metrics

| Metric | Target |
|---|---|
| Capture to summary visible | under 60s for 90% of items |
| Correct destination | 90% on the fixture set |
| Correct date on dated captures | 90% on the fixture set |
| False deadlines | **zero at high confidence.** the trust metric. |
| Lost inputs | zero |
| Weekly use | one reminder acted on and one memory query per week |

---

## 14 · Milestones

Each ends with something used daily.

**M0 · The shell (week 1)**
Repo, design tokens, fonts. Welcome, Auth, Voice consent, Conversation — all four
screens, frontend only, extraction stubbed behind one `extract()` function.
*Done when:* the onboarding flow runs end to end and feels right on a phone.

**M1 · The loop (week 2)**
Postgres, real auth, capture, **screenshots and web links**, real extraction and
routing, Home, Item.
*Done when:* screenshotting a flyer produces a card with the right date on it.

**M2 · Time (week 3)**
Reminders table, cron sweeps, push and email, Upcoming, application status, the
`not a date` correction, the fixture set.
*Done when:* a captured deadline produces a reminder email on schedule.

**M3 · Voice and memory (week 4)**
Cartesia wired live, full-text search, Ask with citations, Android share target,
iOS Shortcut, install prompt.
*Done when:* you can ask what you saved about scholarships and get an answer with links.

**After M3:** two weeks of daily use before any P1 work. Fix what annoys you first.
TikTok/Instagram vendor is evaluated then, not before.

---

## 15 · Risks

| Risk | Plan |
|---|---|
| Extraction invents a deadline | confidence gate, `date_label` shown in the UI, `not a date` in one tap, fixture set guards the prompt |
| Screenshot text is unreadable | item still saved with the image; user can add a note |
| Transcript vendor breaks | deferred past v1 entirely; screenshots cover the gap |
| Cartesia latency makes speech feel laggy | typewriter is driven by the audio stream, so text and voice degrade together rather than desyncing |
| iOS has no share-to-PWA | Apple Shortcut in v1; native app later |
| iOS web push requires install | email always sent; banner explains install |
| Vercel function timeout on a slow fetch | item stays `pending`, cron sweep retries |
| Cost creep on long transcripts | cap input at a fixed token budget, head + tail, note truncation on the item |
| Shrikhand loads slowly and the wordmark pops in | preload the display face; it appears on the first screen |

---

## 16 · Open decisions

1. **Cartesia voice.** Which voice, and does Noor have an accent? It sets the
   product's personality more than any visual choice. Decide in M0.
2. ~~Do chips survive as a fallback?~~ **Resolved 2026-09-05:** yes, but as
   suggestions that write into the input, never as multiple choice. See §7 F5.
3. **Timezone.** Read from the browser at onboarding, store on the user.
   Default `Africa/Lagos`.
4. **Screenshot retention.** Keep the original image forever, or drop it after
   extraction and keep only the text? Storage is cheap; the image is often the
   only real record of a disappearing story. Leaning keep.
