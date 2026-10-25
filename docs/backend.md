# Noor — backend workflow

> ⚠️ **Pre-pivot (2026-09-30).** Written for the calendar doors (calendar / list / memory) and the chat-agent ask path. Law 1, the extraction post-conditions (§5.4) and the DST rule (§6.2) still hold; the doors, schema and file layout do not. `docs/product.md` is the
> authority on what Noor is; `docs/plans/2026-10-07-v1-the-loop.md` on how v1 is built.

**v1 · 2026-09-17**

The complete server-side design: what happens between you sending something and
Noor answering you about it three months later.

`docs/trd.md` owns the schema, routes and integrations. This file owns the
**flow** — the three paths a request can take, what runs on each, and the code
that runs it. Where the two disagree about pipeline behaviour, this file wins.

`docs/memory.md` is phase 2 and describes retrieval at a scale this design does
not yet reach. Nothing here depends on it.

---

## 1 · The shape

Three paths. They share two tables and almost nothing else.

```
                          ┌──────────────────────────────────────────┐
  ① CAPTURE               │  a fixed pipeline. the model appears     │
                          │  exactly once, as a parser.              │
  you send something      └──────────────────────────────────────────┘
        │
        ├─► INSERT item (status: reading) ─────────────► respond, < 300ms
        │                                                      ▲
        └─► after() ─► fetch ─► extract() ─► post-conditions ──┘
                        │         │                │
                     provider   1 model call    code, not prompt
                        │         │                │
                        └─────────┴────────────────┴──► UPDATE item
                                                        INSERT reminders

                          ┌──────────────────────────────────────────┐
  ② THE CLOCK             │  no model. ever. one indexed select.     │
                          └──────────────────────────────────────────┘
  every 5 min
        │
        └─► SELECT * FROM reminders
            WHERE fire_at <= now() AND sent_at IS NULL
                │
                └─► mark sent ─► web-push / Resend

                          ┌──────────────────────────────────────────┐
  ③ ASK                   │  an agent loop. the model picks tools    │
                          │  and may call them several times.        │
  you ask a question      └──────────────────────────────────────────┘
        │
        └─► model ─► search_memory() ─► get_items() ─► answer
                         index tier        detail tier    + citation check
```

**Why three and not one.** Capture has a known sequence, so it is a pipeline —
cheap, testable, no model deciding what to do next. Answering has an unknown
sequence, so it is an agent loop. Reminding has no intelligence in it at all, so
it is a `where` clause. Collapsing these into "one agent that does everything"
would make the two cheap paths as expensive and as unpredictable as the third.

---

## 2 · The three laws

Everything in this document follows from these. If a change violates one, the
change is wrong.

### Law 1 — the row is written before anything else runs

Capture inserts, then returns, then works. If extraction dies, crashes, times
out, or returns garbage, the row is still there with `status: 'reading'` and the
daily sweep retries it. This is `CLAUDE.md` rule 8, and it is the reason Noor
can be trusted with something you will not remember you sent.

### Law 2 — the model parses, code acts

The model turns language into structured data. It never sends a notification,
never writes a reminder row, never decides whether a date is safe to act on.
Those are deterministic functions of the data it produced.

> A model in the reminder path is a slot machine where a cron should be.

### Law 3 — the door is a function of time

`destination` is not a stored decision that ages badly. It is computed:

```
due_at is null, next_action present  →  list      (owed, undated)
due_at is null, nothing owed         →  memory    (knowledge)
due_at in the future                 →  calendar  (owed, dated)
due_at in the past                   →  memory    (it happened)
```

A meeting at 17:00 is on your calendar at 16:00 and in your memory at 18:00 —
same row, same id, no migration. This is what makes "what did I do this year?"
work without a second table.

---

## 3 · Data model

Two tables carry the whole product. Full column list in `docs/trd.md` §3; this
is the part the pipeline touches.

```sql
items
  id              uuid pk
  user_id         uuid not null
  kind            text not null        -- link | note | screenshot
  source          text not null        -- youtube | web | image | note | …
  status          text not null        -- pending | reading | ready | failed
  url, image_url  text
  title           text
  text            text                 -- transcript / body / vision read
  user_note       text                 -- your words. the best retrieval signal.
  summary         text
  key_points      text[]
  due_at          timestamptz
  date_confidence text                 -- high | medium | low | none
  date_label      text                 -- the exact source phrase
  next_action     text
  tags            text[]
  error           text
  search          tsvector generated
  created_at      timestamptz not null default now()

reminders
  id        uuid pk
  item_id   uuid not null references items on delete cascade
  fire_at   timestamptz not null
  channel   text not null              -- push | email
  sent_at   timestamptz
  unique (item_id, fire_at, channel)   -- idempotency at the schema level
```

### The computed door

Law 3, as a generated column — so it can never drift from `due_at`:

```sql
alter table items add column destination text generated always as (
  case
    when due_at is null and next_action is not null then 'list'
    when due_at is null                             then 'memory'
    when due_at > now()                             then 'calendar'
    else                                                 'memory'
  end
) stored;
```

> **Careful:** `now()` is not immutable, so Postgres will reject it inside a
> `stored` generated column. Two ways out, pick one and be consistent:
>
> - **A view.** `create view items_v as select *, (case … ) as destination from items`.
>   Always correct, costs nothing, nothing to maintain. **Recommended.**
> - **A stored `is_past` flag** flipped by the daily cron. Only if you need to
>   index on `destination` directly.

### Indexes

```sql
create index items_search_idx  on items using gin (search);
create index items_user_recent on items (user_id, created_at desc);
create index items_due         on items (user_id, due_at) where due_at is not null;
create index reminders_due     on reminders (fire_at) where sent_at is null;
```

The last one is the clock's entire performance story. It is a partial index, so
it only contains unsent reminders — it stays small forever no matter how many
reminders have been sent historically.

---

## 4 · Path ① — capture

### 4.1 The route

```ts
// app/api/items/route.ts
import { after } from 'next/server'
import { z } from 'zod'

const Body = z.object({
  url:      z.string().url().optional(),
  text:     z.string().max(50_000).optional(),
  imageUrl: z.string().url().optional(),
  note:     z.string().max(2_000).optional(),
}).refine(b => b.url || b.text || b.imageUrl, 'nothing to save')

export async function POST(req: Request) {
  const session = await auth()
  if (!session) return new Response('Unauthorized', { status: 401 })

  const parsed = Body.safeParse(await req.json())
  if (!parsed.success) return Response.json({ error: 'bad input' }, { status: 400 })

  // Law 1. Before fetching, before extraction, before anything.
  const item = await db.insert(items).values({
    userId: session.user.id,
    ...detectSource(parsed.data),
    status: 'reading',
    userNote: parsed.data.note,
  }).returning({ id: items.id }).then(r => r[0])

  after(() => ingest(item.id))          // runs after the response is sent

  return Response.json({ id: item.id, status: 'reading' }, { status: 201 })
}
```

`after()` is Next.js's wrapper over Vercel's `waitUntil`. The response is already
on the wire when `ingest` starts, which is how a 60-second YouTube transcript
fetch hides behind a 300ms API call.

> **The one `after()` trap:** it takes work, not a promise you forgot to start.
> `waitUntil(fn)` — passing the function rather than calling it — silently does
> nothing. `after(() => ingest(id))` and `waitUntil(ingest(id))` are correct.

### 4.2 Row states

Sending `"I have a meeting Tuesday at 5"` at 14:20 on Thu 17 Sep:

```
t+0ms     INSERT                     status: reading   title: (the raw text)
                                     due_at: null      destination: → memory

t+180ms   response sent              { id: "7f3a…", status: "reading" }

t+1.2s    after(): fetch             note — nothing to fetch, text passthrough

t+3.4s    after(): extract()         title: "Meeting"
                                     due_at: 2026-09-22T17:00:00+01:00
                                     date_confidence: "high"
                                     date_label: "Tuesday at 5"
                                     next_action: null

t+3.5s    post-conditions            due_at survives (future, high confidence)
          UPDATE item                status: ready     destination: → calendar

t+3.6s    INSERT reminders           2 rows: T−1d 09:00, T−0 08:00
                                     (T−7d is in the past → skipped)
```

Note what the pipeline did **not** do: it did not send anything, schedule a
timer, or hold a connection open. It wrote rows. The clock does the rest.

### 4.3 Providers

One interface. Adding a source is one function and one line in the router.

```ts
type Fetched = {
  kind: 'link' | 'note' | 'screenshot'
  source: 'youtube' | 'web' | 'pdf' | 'image' | 'note' | …
  url?: string; title?: string; author?: string; thumbnail?: string
  text: string; imageUrl?: string
}

type Provider = (input: CaptureInput) => Promise<Fetched>
```

Routing is MIME first, then hostname, then fall back to `web`.

| Source | v1 | On failure |
|---|---|---|
| screenshot | Claude vision, no OCR step | — |
| web | `fetch` + `@mozilla/readability` + `linkedom` | manual paste |
| youtube | transcript API | manual paste |
| pdf | `unpdf` | — |
| note | passthrough | — |
| tiktok / instagram | **deferred past v1** | manual paste |

### 4.4 URL fetching is a trust boundary

You paste arbitrary URLs; the server fetches them. Unguarded, that is a direct
SSRF into Vercel's metadata endpoint and any reachable internal host.

**Required before every outbound fetch — this does not get simplified away:**

1. Scheme is `http` or `https`. Nothing else.
2. Resolve DNS, reject if **any** resolved address is private: `10/8`,
   `172.16/12`, `192.168/16`, `127/8`, `169.254/16`, `::1`, `fc00::/7`.
3. **Re-check after every redirect**, max 3 hops. A public host redirecting to
   `169.254.169.254` is the classic bypass; checking only the first URL fails it.
4. 10s timeout, 5 MB response cap.
5. Fixed User-Agent. No cookies, no auth headers, ever.

### 4.5 Uploads bypass the function

A Vercel function's request body caps at **4.5 MB** and returns `413` above it —
so a 10 MB screenshot cannot be posted through `/api/upload`.

Use Vercel Blob **client uploads**: the browser asks your route for a token and
sends the bytes straight to Blob. Your function never touches the file.

```
browser ─► /api/upload/token ─► signed token ─► browser ─► Blob ─► url
```

The magic-byte sniff moves into `onBeforeGenerateToken`. Accept
`image/png|jpeg|webp|heic`, **sniffed from the bytes, never from the declared
Content-Type**, and never SVG — it is a script vector.

---

## 5 · Extraction — the model's one appearance on capture

### 5.1 The seam

Everything sits behind one function so the stub and the real call are
interchangeable. `lib/extract.ts` today is local regex; this replaces its body
and nothing else in the codebase changes.

```ts
export async function extract(input: {
  fetched: Fetched
  userNote?: string
  profileText?: string
  now: Date
  timezone: string
}): Promise<Extraction>
```

### 5.2 The call

Structured output enforced by the schema, not by asking nicely in the prompt.

```ts
import Anthropic from '@anthropic-ai/sdk'
import { z } from 'zod'
import { zodOutputFormat } from '@anthropic-ai/sdk/helpers/zod'

const client = new Anthropic()

const Extraction = z.object({
  title:           z.string().describe('the thing itself, not a sentence about it'),
  summary:         z.string(),
  key_points:      z.array(z.string()).max(5),
  due_at:          z.string().nullable().describe('ISO 8601, or null'),
  date_confidence: z.enum(['high', 'medium', 'low', 'none']),
  date_label:      z.string().nullable().describe('the EXACT source phrase the date came from'),
  next_action:     z.string().nullable(),
  tags:            z.array(z.string()).max(6),
})

const res = await client.messages.parse({
  model: 'claude-opus-5',
  max_tokens: 2000,
  system: SYSTEM,                     // frozen. see 5.5.
  messages: [{ role: 'user', content: blocks }],
  output_config: { format: zodOutputFormat(Extraction) },
})

// parsed_output is null when parsing failed — guard, never assert.
if (!res.parsed_output) throw new ExtractionParseError()
```

Screenshots go in as an image block in the same call. There is no OCR step:

```ts
const blocks: Anthropic.ContentBlockParam[] = fetched.imageUrl
  ? [{ type: 'image', source: { type: 'url', url: fetched.imageUrl } },
     { type: 'text',  text: userPrompt }]
  : [{ type: 'text',  text: userPrompt }]
```

### 5.3 Input budget

Cap `text` at ~6k tokens as **head 4k + tail 2k**.

> Deadlines cluster at the *end* of documents. Plain truncation removes exactly
> the thing you are looking for, so the tail is never the part you drop.

Set `truncated: true` on the item when it applies, so a later "why did it miss
the date?" has an answer.

### 5.4 Post-conditions — the guarantee

A model can return contradictory fields. These four lines mean it still cannot
produce a bad reminder:

```ts
if (!e.due_at)                              e.destination = e.next_action ? 'list' : 'memory'
if (e.due_at && e.date_confidence === 'none') e.due_at = null
if (e.due_at && e.due_at < now)             { e.due_at = null; e.destination = 'memory' }

const schedule = e.due_at != null && ['high', 'medium'].includes(e.date_confidence)
```

**Prompts are guidance. This is the contract.** `CLAUDE.md` rule 9 — *a date is
only a date when the source says so* — lives in these lines, not in the prompt.

### 5.5 Failure handling

| Failure | Response |
|---|---|
| Malformed JSON, or 5xx | retry **once** |
| Retry also fails | store raw text, `status: 'ready'`, empty summary, set `error` |
| Fetch failed entirely | `status: 'failed'`, the UI offers manual paste |
| Anything | **the row is never lost** |

An item with no summary is still full-text searchable, because `text` is indexed.
A degraded item beats a missing one.

### 5.6 Prompt caching

`SYSTEM` must be byte-identical across calls or caching silently never happens.
**Never interpolate `new Date()` or a request id into it** — put "today is X" in
the user message, after the last cache breakpoint.

Even done correctly, caching does not pay on capture: the default TTL is 5
minutes and your captures arrive hours apart, so every read misses and you pay
1.25× to write. It pays on the eval run, where 25 fixtures fire back to back.
Verify with `usage.cache_read_input_tokens` — a persistent zero means a silent
invalidator.

---

## 6 · Path ② — the clock

### 6.1 Two routes

```
/api/cron/daily   Vercel cron, 0 6 * * *     briefing · stuck-item sweep
/api/cron/tick    external, every 5 min      sends everything now due
```

Hobby allows **one** Vercel cron execution per day. That is fine, because
`/api/cron/tick` is an HTTP endpoint guarded by a bearer token — **nothing
requires Vercel to be the caller.** A free external scheduler holding
`CRON_SECRET` gives you just-in-time reminders on the free plan.

```ts
// app/api/cron/tick/route.ts
export async function GET(req: Request) {
  if (req.headers.get('authorization') !== `Bearer ${process.env.CRON_SECRET}`)
    return new Response('Unauthorized', { status: 401 })

  const due = await db.select().from(reminders)
    .where(and(lte(reminders.fireAt, new Date()), isNull(reminders.sentAt)))
    .limit(50)

  for (const r of due) {
    // sent_at FIRST. see 6.3.
    await db.update(reminders).set({ sentAt: new Date() }).where(eq(reminders.id, r.id))
    await send(r)
  }

  return Response.json({ sent: due.length })
}
```

No model. No extraction. One indexed select and a loop.

### 6.2 Scheduling, and why DST is not optional arithmetic

Per dated item, in **the user's timezone**: T−7d 09:00 · T−1d 09:00 · T−0 08:00.
Rows already in the past at creation are skipped.

```ts
// WRONG — silently an hour off across a DST boundary
const fireAt = new Date(dueAt.getTime() - 7 * 24 * 60 * 60 * 1000)

// RIGHT — compute the local wall-clock time, THEN convert to UTC
const fireAt = atLocalTime(subDays(dueAt, 7), 9, 0, user.timezone)
```

`atLocalTime(date, hour, minute, tz)` must produce the UTC instant at which the
clock **in `tz`** reads that wall time. Use `date-fns-tz`, or build it on
`Intl.DateTimeFormat` with the user's zone — but do not subtract milliseconds.

> A "9am" reminder that arrives at 8am twice a year is how users learn to
> distrust every reminder you send.

The self-check in `lib/date.check.ts` must cover a DST boundary case. That test
exists to fail on exactly this bug.

### 6.3 Idempotency

`sent_at` is written **before** the send is attempted.

```
crash after marking, before sending   →  one missed reminder
crash after sending, before marking   →  duplicate reminders
```

The first is recoverable and forgettable. The second is what teaches people to
mute notifications. Take the missed one.

The `unique (item_id, fire_at, channel)` constraint makes double-*scheduling*
impossible at the schema level, so a re-run of ingest cannot produce a second
copy of the same reminder.

Email always; push additionally, when subscribed. A `410 Gone` from a push
endpoint deletes the subscription row — that is the only correct response to it.

### 6.4 The daily briefing

The PA's primary output, and the only unprompted message Noor sends that is not
about a single item.

```
06:00 → what is dated today  →  push: "3 things today. Visa biometrics, 2pm."
```

Priority is **derived, never declared**. No priority field — nobody maintains
them. The order is:

```
1. today, with a time          "2pm, visa biometrics. Bring the printed form."
2. due within 7 days           "Chevening closes Friday. Dr. B hasn't replied."
3. blocked on you, no date     "when do you want to deal with the reference letter?"
4. everything else             silent
```

Three sorts and a filter over columns you already have. Restraint is the
feature: a PA who reads you the whole diary is worse than one who names the 2pm.

---

## 7 · Path ③ — ask

### 7.1 Why this one is an agent

A question has an unknown path. "What happened in the visa meeting?" may need a
search, then a second search with a better term, then two full records. You
cannot write that sequence in advance, which is the definition of when an agent
loop earns its cost.

### 7.2 Two-tier retrieval

This is the core idea of the whole ask path.

```
index tier    id + date + one line      ~25 tokens/row     wide, cheap
detail tier   the full record         200–4000 tokens      narrow, expensive
```

The model reads the index — spines on a shelf — and pulls only the books it
needs. Over 300 items:

| | Tokens in | Cost/question (Opus) |
|---|---|---|
| Hand over everything | ~450,000 | **$2.25** |
| Index + drill into 2 | ~11,000 | **$0.06** |

And the model choosing 2 rows out of 20 one-liners **is the reranker** — done
with full understanding of the question, for ~500 tokens and no third vendor.

### 7.3 The tools

Five. Resist the sixth: every tool added makes the model worse at choosing
between the others.

```ts
import { betaZodTool } from '@anthropic-ai/sdk/helpers/beta/zod'
import { z } from 'zod'

// ── READ ────────────────────────────────────────────────────────────────
const searchMemory = betaZodTool({
  name: 'search_memory',
  description:
    'Search everything the user has saved. Returns one line per match with an id. ' +
    'Use get_items to read the full record of anything that looks relevant.',
  inputSchema: z.object({
    query: z.string().describe('keywords. not a sentence.'),
    from:  z.string().optional().describe('ISO date, inclusive'),
    to:    z.string().optional(),
  }),
  run: async ({ query, from, to }) => JSON.stringify(await searchIndex(userId, query, from, to)),
})

const getItems = betaZodTool({
  name: 'get_items',
  description: 'Read the full record of up to 5 items by id, including full text.',
  inputSchema: z.object({ ids: z.array(z.string().uuid()).max(5) }),
  run: async ({ ids }) => JSON.stringify(await fetchFull(userId, ids)),
})

const getSchedule = betaZodTool({
  name: 'get_schedule',
  description: 'What is dated in a window. Use for "what do I have today".',
  inputSchema: z.object({ from: z.string(), to: z.string() }),
  run: async ({ from, to }) => JSON.stringify(await scheduleBetween(userId, from, to)),
})

// ── EXECUTE ─────────────────────────────────────────────────────────────
const capture = betaZodTool({
  name: 'capture',
  description: 'Save something new. Returns immediately; reading happens after.',
  inputSchema: z.object({ text: z.string().optional(), url: z.string().url().optional() }),
  run: async (input) => JSON.stringify(await createItem(userId, input)),
})

const setDate = betaZodTool({
  name: 'set_date',
  description: 'Give an item a date. Writes its reminders as a side effect.',
  inputSchema: z.object({ id: z.string().uuid(), when: z.string().describe('ISO 8601') }),
  run: async ({ id, when }) => JSON.stringify(await scheduleItem(userId, id, when)),
})
```

**Every `run` closes over `userId` from the session.** The model never supplies
it and could not be trusted to — see §9.

### 7.4 The loop

```ts
const runner = client.beta.messages.toolRunner({
  model: 'claude-opus-5',
  max_tokens: 4000,
  system: ASK_SYSTEM,
  tools: [searchMemory, getItems, getSchedule, capture, setDate],
  messages: history,
})

const final = await runner
```

The runner drives request → execute → feed back → repeat until the model stops
calling tools. It is currently **beta** in the TypeScript SDK; the manual
`while (stop_reason === 'tool_use')` loop is the non-beta equivalent and is
about twenty lines.

### 7.5 A real trace

**"what happened in the meeting with the visa people?"**

```
turn 1   model ─► search_memory({ query: "visa meeting appointment" })
              ◄─ 4 rows, ~100 tokens
                 { id: "7f3a", when: "2026-09-17", line: "Meeting, 5pm — visa biometrics" }
                 { id: "b219", when: "2026-09-18", line: "Note: they asked for bank statements" }
                 { id: "c8e1", when: "2026-06-02", line: "Visa appointment confirmation" }
                 { id: "d440", when: "2026-05-11", line: "Article: UK visa checklist" }

turn 2   model picks 7f3a + b219 — dates cluster, topic matches
              ─► get_items({ ids: ["7f3a", "b219"] })
              ◄─ full records, ~900 tokens

turn 3   model answers, cites ["7f3a", "b219"]
              ─► code verifies both ids appeared in turn 1's results   ✓
```

~1,100 tokens. The other 298 items were never read, and `d440` — a keyword
match that was not relevant — was filtered by judgement, not by ranking.

### 7.6 The citation check

Non-negotiable, and four lines:

```ts
const allowed = new Set(idsReturnedByTools)
const cited   = answer.cited_item_ids.filter(id => allowed.has(id))
if (answer.cited_item_ids.length && cited.length === 0)
  return { text: "I couldn't find that. It might be worth saving." }
```

A model can produce a confident, well-formed id for a row that does not exist.
Asking it not to is a prompt; checking is a guarantee. Same principle as §5.4.

---

## 8 · Retrieval

v1 is Postgres full-text. That is the whole retrieval system.

```sql
-- index tier
select id, created_at,
       coalesce(nullif(title,''), left(text, 80)) as line,
       summary
from items
where user_id = $1
  and status = 'ready'
  and search @@ websearch_to_tsquery('english', $2)
order by ts_rank_cd(search, websearch_to_tsquery('english', $2)) desc
limit 20;

-- detail tier
select * from items where user_id = $1 and id = any($2);
```

The `search` column weights `user_note` at `A`, alongside the title — your own
words about why something mattered are the strongest signal in the row.

**What is deliberately absent:** embeddings, vector search, reranking, the
`memories` table, chunking, RRF fusion. All of it is specified in
`docs/memory.md` and all of it is phase 2, gated on the eval in §12 showing
full-text actually failing. The failure mode that promotes it: you search for
what you meant and get nothing back because you did not use the word you
originally typed.

---

## 9 · Security boundaries

| Boundary | Control |
|---|---|
| User-supplied URLs | SSRF guard, §4.4. DNS-resolved, re-checked per redirect |
| Uploads | 10 MB via client upload, magic-byte sniff, no SVG |
| `user_id` | **always from the session, never from the model or the client** |
| Tool inputs | Zod-validated before `run` executes; ids scoped to the session's user |
| Cron routes | `CRON_SECRET` bearer — the only thing standing between the internet and your reminder table |
| Shortcut capture | `CAPTURE_TOKEN` bearer, rate limited |
| Passwords | argon2id, identical error copy for "no such user" and "wrong password" |
| Rendering | never `dangerouslySetInnerHTML` on fetched content |
| Blob URLs | unguessable; a screenshot may contain anything |
| Logs | never log full item text or transcripts |
| API keys | server only. The browser gets a short-lived Cartesia token and nothing else |

The single most dangerous line you could write in this codebase is a tool whose
`run` takes a `user_id` from the model. Every query derives it from the session.

---

## 10 · Models and cost

| Job | Model | Notes |
|---|---|---|
| Extraction | `claude-opus-5`, pending the fixture run | vision in the same call |
| Ask loop | `claude-opus-5` | tool use |
| Embeddings | *phase 2* — OpenAI `text-embedding-3-small`, 512 dims | $0.02/1M vs Gemini's $0.15/1M |

Current pricing per MTok: Opus 5 **$5 / $25**, Haiku 4.5 **$1 / $5**.

At ~10 captures a day (estimates, re-measure against real usage):

| | Per month |
|---|---|
| Extraction, all Opus, 12k cap | ~$22 |
| Extraction, Haiku, 6k cap, local-date skip | ~$1.70 |
| 100 questions, two-tier retrieval | ~$0.20 |
| Reminders | **$0** — no model in that path |

`docs/trd.md` §13 budgets `< $0.05 per item`. Opus at a 12k cap is ~$0.075 —
**over budget on its own terms.** Three levers, in order:

1. **Do not call a model at all.** `lib/date.ts` is real and local. A short typed
   note whose date it already parsed needs no extraction. Free.
2. **Model choice.** Haiku 4.5 is ~5× cheaper at the same cap.
3. **Input cap.** 12k → 6k halves it again.

Do not take (2) on faith — run the fixtures (§12). Note the API difference if
you do switch: Opus 5 runs adaptive thinking by default and accepts
`output_config: { effort }`; **Haiku 4.5 does not accept `effort`** and uses the
older `thinking: { type: 'enabled', budget_tokens: N }` form.

---

## 11 · Environment

| Var | Where | Notes |
|---|---|---|
| `DATABASE_URL` | server | Neon pooled |
| `AUTH_SECRET`, `AUTH_GOOGLE_ID`, `AUTH_GOOGLE_SECRET` | server | Auth.js |
| `ANTHROPIC_API_KEY` | server | never reaches the browser |
| `OPENAI_API_KEY` | server | phase 2, embeddings only |
| `CARTESIA_API_KEY` | server | **never** reaches the browser — minted into a short-lived token |
| `BLOB_READ_WRITE_TOKEN` | server | Vercel Blob |
| `RESEND_API_KEY` | server | email |
| `VAPID_PUBLIC_KEY`, `VAPID_PRIVATE_KEY`, `VAPID_SUBJECT` | server | push |
| `NEXT_PUBLIC_VAPID_PUBLIC_KEY` | client | subscription only |
| `CRON_SECRET` | server | guards both cron routes |
| `CAPTURE_TOKEN` | server | iOS Shortcut |
| `NEXT_PUBLIC_APP_URL` | both | absolute links in email |

Everything runs on the **Node runtime**, not Edge — argon2, `web-push` and the
Anthropic SDK all require it. Node is the default; do not add
`export const runtime`.

---

## 12 · The eval

Two things earn a test. Both gate everything else.

**The extraction fixture set** — 25 real captures (5 links, 5 videos, 10
screenshots, 5 notes) with expected `destination`, `due_at` and title. Run on
every prompt change and every model change. It costs about $2 to run both models
and it is the only honest way to decide Opus vs Haiku.

**`lib/date.ts`** — assert-based self-check, `pnpm check:date`. Every supported
phrase, plus a DST boundary case for §6.2.

**Retrieval, when phase 2 is on the table** — 20 questions with known-correct
ids, measuring recall@12. Run it once with the vector leg disabled. If recall
does not drop, `docs/memory.md` stays unbuilt.

No component tests, no snapshots, no coverage target.

---

## 13 · What exists today

Audited 2026-09-17. **None of this document is built.** The app is a complete
client-side M0 prototype with no server at all.

| | State |
|---|---|
| `app/api/` | **does not exist** — zero route files, zero `"use server"` |
| Any `fetch()` to an external API | **zero call sites** in project source |
| `after()` / `waitUntil` | **zero uses** — mentioned only in comments |
| `process.env`, `.env*` | **zero** — no environment file exists |
| `drizzle-orm`, `@neondatabase/serverless`, `@anthropic-ai/sdk`, `openai`, `next-auth`, `web-push`, `resend`, `@vercel/blob`, `serwist` | **all nine absent** from package.json, lockfile and node_modules |
| PWA — manifest, service worker | **absent entirely** (only `viewport.themeColor` in the root layout) |

The seams, and what each one is now:

| Module | Today | Becomes |
|---|---|---|
| `lib/db.ts` | localStorage + 6 seed items + a `setTimeout(1900)` fake pipeline | Drizzle over Neon (§3) |
| `lib/auth.ts` | localStorage session, `setTimeout(450)` fake round trip | Auth.js |
| `lib/extract.ts` | **real** heuristic — `parseDate` + an action-word regex, no network | the Claude call (§5) |
| `lib/chat.ts` | **real** heuristics — regex intent + keyword-overlap retrieval | the tool loop (§7) |
| `lib/voice.ts` | **real** browser APIs — `SpeechRecognition` + `speechSynthesis` | Cartesia, M3 |
| `lib/date.ts` | **real from day one**, and stays | unchanged |

Tests: exactly one file, `lib/date.check.ts` — 18 table cases via `node:assert`,
run by `pnpm check:date`, pinned to a fixed `NOW`. No framework, no fixtures
directory, no extraction eval yet. §12 is entirely unbuilt.

---

## 14 · Build order

Each step is usable on its own, and each one is a real product before the next
one starts.

```
1. items on Neon + Drizzle          replaces lib/db.ts. Same function
                                    signatures — the swap touches one file.
2. POST /api/items + after()        capture is real. Law 1 holds from here on.
3. extract() → Claude               lib/extract.ts body only. Run the
                                    fixtures FIRST to pick the model.
4. reminders + /api/cron/tick       the PA exists the moment this ships.
5. the 5 tools + ask loop           conversation over real data.
6. briefing in /api/cron/daily      the unprompted morning message.
───────────────────────────────── ship ─────────────────────────────────
7. docs/memory.md                   only if the retrieval eval says so.
```

Step 4 is the one that changes what the product *is*. Before it, Noor is a
searchable archive. After it, it is an assistant — and nothing in step 4
involves a model.

---

## 15 · Open

1. **Time parsing.** `lib/date.ts` parses days, never clock times — "meeting at
   5" currently yields no date, no reminder. The PA's most common input is a
   time. Needs deciding against rule 9: is "5" an inference, or is it as
   relative-to-now as "tomorrow", which is already parsed?
2. **Instagram / TikTok.** Deferred in `docs/trd.md` §6, and it is the headline
   use case. Screenshots are the reliable path; a transcript vendor is a real
   dependency with a real price. Decide on purpose.
3. **Opus or Haiku for extraction.** Blocked on the fixture set.
4. **Screenshot retention** — `docs/trd.md` §15.4. Leaning keep: the image is
   often the only surviving record.
