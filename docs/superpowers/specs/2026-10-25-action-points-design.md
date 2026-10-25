# Action points, not "watch": design spec

**Date:** 2026-10-25 · **Status:** approved by the owner · **Changes:** the doors, the read, Today, the card, chat entry

## The decision

Noor's job is not "go watch this video". It watches it **for** you and pulls
out what matters, so every save that asks something of you becomes an
**action point**, and Today becomes **your plan**.

| | Before | After |
|---|---|---|
| Doors | watch · do · know | **do · know**. `watch` is retired |
| A video | "Watch the 12-minute explainer" | **the action it implies**, + **why it matters** (one line) + **2–3 key points** |
| The tick | "watched it" / "did it" | **"done"**: have I done what it says? |
| Today | dated first, then watch + do by interests × age | **dated `do`s first (soonest first), then other `do`s** by interests × age. Only actions |
| Saves (Bookmarks) | everything | everything, unchanged: `know` lives here and never nags |
| A card | ◯ + text | ◯ + text + a **noor owl button** → a chat about that save |
| Chat history panel (☰) | side panel | **removed**. Chat always opens fresh |

`know` stays: a save that genuinely owes nothing (a meme, a quote, a photo)
must be allowed to say so (rule 10), or junk lands on the plan.

## The read (`server/src/services/read.ts`)

- `door` becomes `"do" | "know"`.
- The prompt tells the model to extract the concrete action a video or post
  implies, from the caption, the transcript and the cover. **Never "watch",
  "check out" or "view".** If the only possible action is consuming the post,
  it is `know`, with its key points kept.
- `summary` is redefined as **why it matters**: one sentence, the value.
- New `key_points: string[]`: up to 3 short takeaways, stored on
  `items.key_points` (`text[]`).
- Post-condition (pipeline): any door other than `do` with an action → `know`
  (unchanged rule: no action, nothing owed).
- **Existing `watch` saves are re-read** under the new rules: set back to
  `pending` once, so the worker picks them up.

## Today (`GET /v1/today`)

`door = 'do'` only. Order: `due_at asc nulls last`, then interests × age, as
before. Count is still 3 at rest, up to 7 with a deep backlog.

## Chat about a save

- `POST /v1/chats` accepts `{ itemId? }`. If given, the save must be the
  user's (404 otherwise); the chat is created with `register = [itemId]`
  (so it is `[#1]`), `item_id = itemId` and `title = item.title`.
- `chats.item_id` (uuid, nullable, `on delete set null`) records the origin.
  `GET /v1/chats/:id` returns `origin: ItemDTO | null`.
- The thread shows the origin save as its card at the top, with starters:
  "What do I need for this?", "How do I start?", "Sum it up".
- The model sees the save in "saves already discussed" as `[#1]`, so "this"
  resolves without a search.

## The card (`ItemCard`)

- Tick label: "done" for every `do`.
- A new optional `onAsk` prop shows a small owl button in the meta row, next to
  "not for me". Today passes it; Saves and Welcome do not.

## The item page

Under the action: **why it matters** (`summary`) and the **key points** as a
short list, when present.

## Removed

- `components/noor/chat-history.tsx` and the ☰ button on both chat screens.
- The "to watch" filter on Saves.
- Every "watched it" / "to watch" label.

## Docs

`docs/product.md` (the authority) and `CLAUDE.md`: the doors table becomes
do · know, the tick is "done", and Today is the plan. Rule 10's example is
already about "watch this video" poisoning the list, and now it is the rule.
