# Noor — retrieval and chat

**v2 · 2026-09-30** · rewritten for the product in `docs/product.md`. The v1 of
this file described a second brain with nightly consolidation; that design is
wrong for this product and the reasoning is in §2.

How the chat finds a user's own saves and hands them back as things they can
act on. `docs/product.md` owns what the product is; this file owns retrieval.

---

## 1 · What the chat is for

Not a question-answering box. **A second way into the same loop.**

```
"got a video that helps with squats?"
        │
        ▼
   ┌──────────────────────────────────────────┐
   │ Quad burnout — 4 moves, no machines      │
   │ → Try the 3-set method on leg day        │
   │   ▢ did it      ▢ not for me             │
   └──────────────────────────────────────────┘
```

**The answer is the save, with its action attached and tickable.** A paragraph
describing your own bookmark is worse than the bookmark. Chat results are
cards, not prose — same component as Today, same tick, same streak.

Three question shapes to support, and they differ by *state*, not topic:

| The user asks | Means |
|---|---|
| "got a video about X?" | not done, not dismissed — something to act on |
| "what did I do last month?" | `done_at` in range |
| "what's still waiting on me?" | `door = 'do'`, `done_at is null` |

---

## 2 · What changed, and why consolidation is gone

The previous version of this document proposed a `memories` table: a nightly
pass that collapsed many related items into one distilled memory with the items
as evidence. For a second brain that was right — ten captures about one
scholarship really are one thing you know.

**For this product it is actively wrong.** Each save now carries its own action
and its own tick. Merging ten saves into one memory merges ten obligations into
one, which destroys the loop the entire product is built on. Three café reels
are not one memory about cafés; they are three places to try.

The deduplication it also bought is handled more cheaply by the unique index on
`(user_id, url)` in `docs/product.md`.

So: **no `memories` table, no nightly consolidation, no evidence arrays.** The
corpus is `items`, and it always was.

What survives from v1 of this doc, unchanged and still correct:

- the two-tier index → detail retrieval (§4)
- `halfvec(512)` over `vector(1536)` (§5)
- no ANN index under ~10k rows (§5)
- hybrid fusion with RRF (§6)
- validating cited ids in code (§7)

---

## 3 · Every query is scoped to one user

Noor is a public product now. **`user_id` comes from the session, never from
the client, never from the model.**

```sql
where user_id = $session_user_id   -- on every single query in this document
```

This is the most dangerous thing in the codebase to get wrong. A retrieval bug
here does not throw an error or corrupt a row — it silently shows one person
another person's saves. Every example below carries the clause; none of them
are optional.

---

## 4 · Two tiers, not one

The core mechanic, and the reason chat stays cheap.

```
index tier    id + when + one line + action      ~30 tokens/row   wide, cheap
detail tier   the full record                  200–2000 tokens   narrow
```

The model reads the index — spines on a shelf — and pulls only what it needs.
Over 300 saves:

| | Tokens in | Cost per question |
|---|---|---|
| Hand over everything | ~450,000 | **$2.25** |
| Index + drill into 2 | ~11,000 | **$0.06** |

And the model choosing 2 rows out of 20 one-liners **is the reranker** — done
with full understanding of the question, for ~500 tokens and no third vendor.

```sql
-- index tier
select id, created_at, title, action, door
from items
where user_id = $1
  and status = 'ready'
  and dismissed_at is null
  and ($2::bool is false or done_at is null)   -- state filter, §1
  and search @@ websearch_to_tsquery('english', $3)
order by ts_rank_cd(search, websearch_to_tsquery('english', $3)) desc
limit 20;

-- detail tier
select * from items where user_id = $1 and id = any($2);
```

---

## 5 · Embeddings

### What gets embedded

```
title + "\n" + action + "\n" + caption + "\n" + user_note
```

**The action is new since v1 of this doc, and it is the highest-signal text in
the row** — the distilled *"what do I do about this."* When someone asks "what
should I try this weekend," they are describing actions, not captions.

`user_note` stays because it is the user's own words about why the thing
mattered; it is weighted `A` in the tsvector for the same reason.

### Model and shape

| Decision | Choice | Why |
|---|---|---|
| Model | OpenAI `text-embedding-3-small`, `dimensions: 512` | $0.02/1M vs Gemini's $0.15/1M; 8,191-token input limit |
| Storage | `halfvec(512)` | 1,024 B/row against 6,144 for `vector(1536)` — **6× smaller** |
| Distance | cosine (`<=>`) | what the model is trained for |
| Re-embed | only when `embed_hash` changes | one column, removes a whole class of wasted spend |

512 dimensions is safe by construction, not a hack: `text-embedding-3-small` is
a Matryoshka model, trained so the first N dimensions are a usable embedding on
their own.

**No ANN index under ~10k rows.** A sequential scan over `halfvec(512)` is
single-digit milliseconds and returns *exact* results; HNSW is an approximation
that costs build time, memory and recall to solve a problem this database does
not have. Add it when a query is actually slow:

```sql
create index items_embed_idx on items using hnsw (embedding halfvec_cosine_ops);
```

### When to turn embeddings on

**At roughly 200 saves for a given user.** Not "when full-text visibly fails" —
that was the v1 trigger and it is too late for this product.

Here is why the trigger moved. A second brain searches *your own notes, in your
own words*. This searches *creators' captions, in theirs*. You ask "leg day";
the caption says "quad burnout 🔥 #gymtok". Zero shared words, no results, and
**nobody tells you retrieval failed** — you just conclude the app is useless
and stop opening the chat.

Below 200 saves it does not matter: the whole index tier fits in a prompt and
the model can read all of it. Above, the semantic gap starts costing answers.

Self-hosted Postgres makes this cheap — `create extension vector;` on the box
you already run. No separate service, no quota, no vendor.

---

## 6 · Three legs, one fusion

```
question
   │
   ├─► FTS       ts_rank_cd over search      exact names: "Chevening"
   ├─► trigram   pg_trgm similarity           typos: "chevning", "Dr B"
   └─► vector    embedding <=> query          meaning: "leg day" → "quad burnout"
                      │
              RRF: score = Σ 1 / (60 + rank)
                      │
                 top 20 → the model → picks 2–3 → cards
```

Each leg fails differently, which is the point. Vector search is bad at exact
proper nouns; FTS is bad at synonyms; trigram catches what you typed wrong.

**RRF needs no score normalisation** — it reads rank positions only, which is
why it beats hand-tuned weighted sums and takes fifteen lines. The three scores
are not comparable anyway: cosine distance is 0–2, `ts_rank_cd` is an unbounded
float, trigram similarity is 0–1. The 60 is a damping constant from the
original paper; it stops rank 1 dominating so hard that a row appearing in all
three legs cannot beat a row that topped one.

---

## 7 · The citation check

Non-negotiable, four lines:

```ts
const allowed = new Set(idsReturnedByTools)
const cited   = answer.cited_item_ids.filter(id => allowed.has(id))
if (answer.cited_item_ids.length && cited.length === 0)
  return { text: "Nothing here matches that. It might be worth saving." }
```

A model can produce a confident, well-formed uuid for a row that does not
exist. Asking it not to is a prompt; checking is a guarantee. Same principle as
the extraction post-conditions in `docs/backend.md` §5.4.

Here it matters more than it did in v1 of this doc: a fabricated id in a
multi-user product is a card the user taps that belongs to nobody, or worse,
resolves against a row the scoping missed.

---

## 8 · The eval

Twenty questions with known-correct ids, measuring **recall@20**. Run it on
every prompt change, every model change, and before and after any retrieval
change.

Without it, "should we add embeddings / a reranker / more dimensions" is a
matter of taste. With it, each one is a number that either moves or does not.

The first time it earns its keep: **run it with the vector leg switched off.**
If recall does not drop, §5 is premature and FTS plus trigram was enough —
whatever the 200-save rule says.

Build the question set from real use, not imagination. After two weeks of
saving things you will know what you actually went looking for, and those are
the only twenty questions worth measuring.

---

## 9 · Not building

| Thing | Instead |
|---|---|
| A `memories` table / consolidation | §2 — it breaks the tick model |
| A vector database | pgvector on the Postgres you already run |
| LangChain / LlamaIndex | four SQL queries and two API calls |
| A reranker | the model picking 2 of 20 one-liners already is one |
| An ANN index | exact scan, under 10k rows |
| Chunking | saves are short; chunk only long transcripts, if video ever lands |
| A graph | tags are the edges. Add a table the day search genuinely needs it |

---

## 10 · Open

1. **Whether chat needs tools at all.** With the index tier at ~30 tokens a row,
   a user with 200 saves fits entirely in a prompt for about $0.03. A tool loop
   may be machinery for a problem that does not exist until the corpus is much
   larger. Measure before building it.
2. **Whether "not done" should be the default filter** or whether users
   genuinely want to re-find things they have already actioned. Real use will
   say; guessing will not.
3. **The 200-save trigger is a guess.** It is the right *kind* of trigger —
   corpus size, not vibes — but the number comes from reasoning, not
   measurement. The eval in §8 is what replaces it with a real one.
