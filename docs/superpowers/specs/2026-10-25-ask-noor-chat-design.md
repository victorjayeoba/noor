# Ask noor: chat over your saves, design spec

**Date:** 2026-10-25 · **Status:** approved direction, awaiting spec review ·
**Builds on:** `docs/memory.md` (retrieval design), `docs/product.md` (the loop)

## Why

You save things so you don't miss opportunities, then forget them. Today
covers "what do I do now". Ask noor covers everything else: *"what's closing
this week?"*, *"got that video about squats?"*, *"what does the Chevening one
need?"*, *"what should I focus on?"*. It answers from **your own saves**, the
knowledge base Noor has been building from every post, transcript and
confirmed deadline, and hands the saves back as cards you can tick.

It works like ChatGPT: separate chats, each with an id, that remember the
conversation, so follow-ups work, and that you can return to.

## Decisions (made with the owner, 2026-10-25)

| Question | Decision |
|---|---|
| Retrieval approach | **B: tool-calling over Postgres** ("agentic RAG"), not chunk-and-embed |
| Chat model | ChatGPT-style: many chats, each with an id and its own history |
| Retention | **Chats are kept forever.** The user can delete any chat |
| Recommendations | **Allowed, but always labelled.** Noor says when it is suggesting, never passes a suggestion off as a fact from your saves |
| Where suggestions live | **Only in chat, only when asked.** Rule 11 stands: Noor never *pushes* recommendations |

---

## 1 · Why tool-calling, not classic vector RAG

A user's knowledge base is small (tens, then hundreds of saves) and already
**structured**: every save is a row with a door, an action, a deadline and its
source phrase, requirements, an official URL, a caption, a transcript, and
done / dismissed state. Most questions are really queries over that structure:

| Question | What it actually needs |
|---|---|
| "what's closing this week?" | `due_at` within 7 days, open: **SQL** |
| "what did I finish last month?" | `done_at` in range: **SQL** |
| "what's still waiting on me?" | open `do`s: **SQL** |
| "got that video about squats?" | fuzzy text and meaning: **search** |
| "what does the Chevening one need?" | one save's full detail: **lookup** |

Vector search is bad at dates, states, counts and exact names; SQL is exact.
So the model gets **tools that run real SQL, scoped to the user**, decides
which to call, and answers from what they return.

**Not building** (unchanged from `docs/memory.md` §9): a vector database (use
pgvector on the same Postgres, and only later), LangChain or LlamaIndex,
chunking (saves are short), a separate reranker (the model choosing from tool
results is the reranker), a `memories` table or consolidation.

---

## 2 · Data model

Two new tables in `server/src/models/schema.ts`.

```ts
chats
  id          uuid pk default random
  user_id     uuid not null → users.id on delete cascade
  title       text not null default 'New chat'
  summary     text            -- rolling recap of turns that left the window (§4)
  summarised_through uuid      -- last chat_messages.id folded into summary
  created_at  timestamptz not null default now()
  updated_at  timestamptz not null default now()   -- bumped on every message
  index (user_id, updated_at desc)

chat_messages
  id          uuid pk default random
  chat_id     uuid not null → chats.id on delete cascade
  user_id     uuid not null → users.id on delete cascade   -- scoped twice, on purpose
  role        text not null      -- 'user' | 'assistant'
  content     text not null      -- for assistant: the final text, with [#n] markers resolved (§6)
  item_ids    uuid[]             -- saves this answer cited, after the citation check
  created_at  timestamptz not null default now()
  index (chat_id, created_at)
```

- **Kept forever.** No TTL, no cleanup job. Deleting a chat cascades its
  messages, and deleting the account cascades everything.
- **Tool calls and tool results are not stored.** Only the final text and the
  cited ids. Follow-ups re-read saves live (§4), so an edited deadline is
  never stale in a later answer.
- `user_id` on `chat_messages` duplicates `chats.user_id` so that every message
  query can carry `eq(chatMessages.userId, uid)`. That's rule 12, belt and
  braces.

---

## 3 · The tools

Every tool runs SQL with `user_id = uid(res)` from the **session**, never from
the model or the client (rule 12). The model never sees or supplies a
`user_id`. Tool results return **compact rows** (the index tier, ~30 tokens
each) except `get_save` (the detail tier).

| Tool | Arguments | SQL shape | Returns |
|---|---|---|---|
| `search_saves` | `query: string`, `state?: "open" \| "done" \| "any"` (default open), `limit?` ≤ 20 | `search @@ websearch_to_tsquery('english', $q)`, ranked by `ts_rank_cd`; **phase 5** adds `pg_trgm` similarity on title + action, fused by RRF (`docs/memory.md` §6) | `n, id, title, action, door, due_at, done` |
| `list_deadlines` | `within_days: 1–60` | `door = 'do' and due_at between now() and now() + interval` and open, `order by due_at` | same compact rows |
| `list_open` | `door?: "watch" \| "do"`, `limit?` ≤ 20 | open, `status = 'ready'`, ranked like Today (interests × age) | same |
| `list_done` | `from: date`, `to: date` (user's timezone) | `done_at` in range, `order by done_at desc` | same, plus `done_at` |
| `get_save` | `n: number` (an index from an earlier tool result in this chat, see §6) | one row by id, user-scoped | title, action, door, summary, tags, `due_at` + `date_label` + `date_confidence`, `source_url` (where the deadline was confirmed), `requirements`, `url`, `author`, caption (≤1,500 chars), transcript (≤2,000 chars), `user_note`, done/dismissed |

"Open" means `status = 'ready' and done_at is null and dismissed_at is null`.
Dismissed ("not for me") saves are excluded unless `state: "any"`.

**`get_save` takes an index, not an id.** Every compact row a tool returns
carries a per-chat number `n` (§6). The model only ever refers to saves by
`n`, so it **cannot invent a uuid**. An `n` that was never handed out is
rejected.

---

## 4 · The context window

Each message builds the model's input in layers. The order is fixed, and only
the tail grows:

```
1. system prompt          who noor is, the rules (§5), the [#n] citation format
2. about you              today's date + timezone, interests, open-item count
3. summary                chats.summary: older turns, folded (may be empty)
4. saves in this chat     the numbered register: n → title, door, due (§6)
5. recent turns           the last messages verbatim, newest last, until the
                          history budget is spent
6. your new message
   ── tool loop ──        model calls tools; results appended; max 4 rounds
7. final answer           streamed (§7)
```

**Budgets** (constants in `server/src/services/chat.ts`):

| Part | Budget |
|---|---|
| Recent turns (5) | ~8,000 tokens (≈ 32,000 chars, measured as `chars / 4`) |
| Summary (3) | ≤ 400 tokens |
| Register (4) | every save cited in this chat, one line each, capped at 60 lines |
| Tool rounds | 4 per message; a 5th request is answered with what is known |
| One tool result | ≤ 20 rows |

**Folding.** When the verbatim history passes the budget, the oldest turns
beyond it are folded into `chats.summary` with one small Gemini call ("Update
this recap with these turns. Keep names of saves and decisions; drop chit-chat.
≤ 120 words."), and `summarised_through` advances. That happens **after** the
answer has been sent, so it never slows a reply.

**Follow-ups** work through the register: "what does the second one need?"
→ the model sees `#2 Chevening Scholarship` in layer 4 → calls `get_save(n: 2)`
→ fresh data from the row.

---

## 5 · The system prompt: rules for the model

Written in `server/src/services/chat.ts`, static so it caches:

1. **Answer from the saves the tools return.** If nothing matches, say so
   plainly ("Nothing you've saved matches that"). Never fill gaps from general
   knowledge as if it came from the saves.
2. **A date is only a date when a save states it.** Quote `date_label` when
   giving a deadline. Never compute or guess a deadline (rule 9).
3. **Cite every save you mention** with its marker, `[#n]`.
4. **Recommendations are allowed and must be labelled.** Put any suggestion in
   its own paragraph starting exactly with `Suggestion:`, and base it only on
   the saves, their deadlines and the user's interests. Facts never go in a
   Suggestion paragraph, and suggestions never go anywhere else.
5. **Be short.** Lead with the answer, two or three sentences, then the cards
   do the rest. No headings, no bullet walls.
6. **You can't act.** No ticking, editing or deleting from chat. Point to the
   card's tick instead.

**Enforcing rule 4.** The client renders any paragraph that starts with
`Suggestion:` as a distinct block: a "Suggestion" label in `muted`, the text in
`paper/85`, and a left rule in `line`. So a recommendation is always *visually*
marked. The eval (§10) includes questions that invite suggestions, and checks
that every suggestion is labelled and every labelled paragraph is a suggestion.

---

## 6 · Citations: the register and `[#n]`

- **The register:** per chat, every save any tool has returned gets a stable
  number `n` (1, 2, 3, … in order of first appearance), kept in memory for the
  request and rebuilt from `chat_messages.item_ids` + tool results. Tool rows
  carry `n`, not the uuid.
- **In the answer** the model writes markers: `Chevening closes on 5 November
  [#2].`
- **The citation check** (server, after the answer completes):
  `cited = markers.filter(n => register.has(n))`. Unknown `n`s are stripped from
  the text. If the model cited only unknown numbers, the answer is replaced with
  *"Nothing you've saved matches that."* (`docs/memory.md` §7).
- **Stored:** `content` with markers kept, and `item_ids` = the uuids of the
  valid cited `n`s, in order.
- **Rendered:** markers are hidden from the text, and the cited saves render as
  **real `ItemCard`s** under the answer, **tickable**, so ticking from chat counts
  toward the streak like Today.

The model can only ever point at a number the server handed out, and every
number maps to a row already filtered by `user_id`. There's no path to someone
else's save, and none to a save that doesn't exist.

---

## 7 · API

All routes under `/v1`, all `requireUser`, all scoped by `uid(res)`. In
`server/src/controllers/chats.ts`, logic in `server/src/services/chat.ts`.

| Method | Route | Does |
|---|---|---|
| `POST` | `/chats` | create a chat → `{ id }` |
| `GET` | `/chats` | `[{ id, title, updated_at }]`, newest first, 50 per page (cursor on `updated_at`) |
| `GET` | `/chats/:id` | `{ id, title, messages: [{ role, content, items: ItemDTO[] }] }` |
| `POST` | `/chats/:id/messages` | body `{ text }` (≤ 2,000 chars). Response is **SSE** (below) |
| `PATCH` | `/chats/:id` | `{ title }` rename |
| `DELETE` | `/chats/:id` | delete chat + messages |

A chat id that isn't yours is a **404**, exactly like items.

**Streaming (SSE)**, `content-type: text/event-stream`:

```
event: status   data: {"text":"Looking through your saves…"}   ← while tools run
event: delta    data: {"text":"Two things close "}              ← answer, token by token
event: delta    data: {"text":"this week…"}
event: done     data: {"message_id":"…","item_ids":["…"],"content":"…[#2]…"}
event: error    data: {"error":"…"}
```

- The tool loop runs **non-streamed** (tool calls must complete before an
  answer exists). Only the **final answer call streams**.
- `done` carries the checked `item_ids` and the canonical `content`. The client
  then fetches those items and renders the cards. Text that streamed with an
  invalid marker is corrected by `done.content`.
- **Write order (rule 8):** the user's message row is written **before** any
  model call, so a crash never loses what was asked. The assistant row is
  written on `done`.
- **Title:** after the first answer of a new chat, one small call names it
  (≤ 5 words). Until then the title is "New chat".

**Limits:** 100 messages per user per day (counter on `users`, like captures),
and 20 per chat per minute (in-process, like the auth limits). Every Gemini
call in chat is metered into the existing `spend` table, so the daily brake
covers chat too. Over the brake: `event: error` "Ask noor is resting until
tomorrow."

**Model:** same `GEMINI_MODEL` (Flash-Lite) through the same OpenAI-compatible
client, using Chat Completions with `tools` and `stream: true`. If tool use
proves unreliable on Flash-Lite, `CHAT_MODEL` overrides for chat only (e.g.
`gemini-2.5-flash`).

---

## 8 · Screens

**Chat tab** (`frontend/app/app/chat/page.tsx`): the list.

```
Ask noor                         [+ New]
Today
  Scholarships closing
  Squat videos
Earlier
  Rent and bills
( Ask about anything you've saved   ⬆ )
```
- Grouped by **Today / Yesterday / Earlier** on `updated_at` in the user's
  timezone. Tap → the thread. A long-press or "…" → rename / delete.
- Typing in the bottom bar and sending **creates a chat and opens it** with the
  message already sent. Empty list: the current "coming soon" empty state
  becomes *"Ask about anything you've saved."*

**Thread** (`frontend/app/app/chat/[id]/page.tsx`):
```
‹  Scholarships closing
          ┌────────────────────────────┐
          │ what's closing this week?  │   ← you, right, bg-raised
          └────────────────────────────┘
Two things close this week. Chevening is the bigger one.   ← noor, left, streams
╭ ◯ Chevening Scholarship                  NOV │ 5  ╮    ← real ItemCards
╰─────────────────────────────────────────────────╯
│ Suggestion                                               ← labelled block
│ Start with the personal statement, since it's career, your top focus.
( Ask a follow-up…                                   ⬆ )
```
- While tools run: a single muted status line ("Looking through your
  saves…"), using `ScrambleIn` like the cards' "reading…", the same meaning.
- New messages scroll into view; the input stays pinned above the tab bar.
- **"Ask noor"** in the Today **+** menu opens a **new** chat (`POST /chats`,
  then go to it).

---

## 9 · Files

| File | Change |
|---|---|
| `server/src/models/schema.ts` | `chats`, `chat_messages`; `users.chats_today`, `users.chats_on` |
| `server/src/services/chat.ts` | context assembly, the register, the tool loop, citation check, folding, titles |
| `server/src/services/chat-tools.ts` | the five tools: definitions + user-scoped SQL |
| `server/src/controllers/chats.ts` | the routes + SSE |
| `server/src/api.ts` | mount `chats` under `/v1` |
| `shared/types.ts` | `ChatDTO`, `ChatMessageDTO`, the SSE event types |
| `frontend/lib/chat.ts` | API calls + an SSE reader over `fetch` |
| `frontend/app/app/chat/page.tsx` | the list |
| `frontend/app/app/chat/[id]/page.tsx` | the thread |
| `frontend/components/noor/chat-message.tsx` | one message: text, `Suggestion:` blocks, cited ItemCards |
| `frontend/components/noor/today-save.tsx` | "Ask noor" → new chat |
| `server/src/services/chat.check.ts` | node:assert checks for the pure parts (§10) |

---

## 10 · Testing

**Pure checks** (`chat.check.ts`, run by `pnpm check`):
- marker parsing: `[#2]`, `[#12]`, adjacent markers, a marker in a Suggestion
  paragraph;
- the citation check: unknown `n` stripped; only-unknown → the "nothing matches"
  answer;
- budget trimming: the newest turns kept, the oldest cut first;
- `Suggestion:` paragraph detection.

**API checks with curl** (two real accounts):
- A asks "what's closing this week?" → the cited ids are A's dated `do`s.
- **Isolation:** B gets 404 on A's chat id for GET, POST message, PATCH and
  DELETE; B's search never returns A's saves even for an exact title.
- **Follow-up:** "what does the second one need?" resolves to the right save.
- **Rule 8:** the user message row exists even when the model call is forced to
  fail.

**The eval** (`docs/memory.md` §8): 20 real questions with known correct
saves, scored on **recall@20** (did the tools return them) and **cited
correctly**. Plus 5 scripted follow-up conversations, and 5 questions that
invite a recommendation, checking that every suggestion is labelled. It's
built from two weeks of real use, and run before and after every change to the
prompt, model or retrieval.

---

## 11 · Build order

Each phase works on its own and is verified before the next.

1. **Data and tools.** Tables, the five tools, `POST …/messages` returning JSON
   (no streaming yet), citation check, rule-8 write order. Verified with curl
   plus the isolation check.
2. **Screens.** The list, the thread, answers with ItemCards, `Suggestion:`
   blocks, "Ask noor" → new chat.
3. **Streaming.** SSE end to end, the status line, word-by-word answers.
4. **Long chats.** Folding into `summary`, automatic titles, rename/delete.
5. **Better search.** `pg_trgm` + RRF in `search_saves`.
6. **Later, separate specs:** meaning search (pgvector + Gemini embeddings),
   **only if** the eval shows recall missing without it; **web search** as a
   sixth tool (`search_web` via Gemini's Google Search grounding), with its
   results visibly separate from "your saves".

## 12 · Out of scope

- Acting from chat (tick, edit, delete through the model).
- Voice.
- Sharing chats.
- Chats across users, or any shared knowledge.
- Push notifications from chat (rule 11).
- Web search (phase 6, its own spec).

## 13 · Docs that change with it

- `docs/product.md`: chat moves from "deferred" to "building", with the tab
  layout Today · Chat · Settings (Bookmarks opens from Settings), the
  labelled-suggestion rule, and keep-forever retention.
- `docs/memory.md`: a note that §3–§8 are implemented by this spec, and that
  `[#n]` indices replace raw uuids in the citation check.
- `docs/screens.md`: the Chat list and thread.
- `CLAUDE.md`: the stack row for chat; rule 11 gains "chat may suggest, always
  labelled `Suggestion:`".
