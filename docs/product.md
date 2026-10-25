# Noor — what it is

**v2.1 · 2026-10-07** · supersedes `docs/prd.md`, which describes the calendar
product and should be read as history only. Implemented by
`docs/plans/2026-10-07-v1-the-loop.md`.

---

## The idea, in one line

**You save things on social media and never look at them again. Noor turns each
save into one thing to do, and asks you tomorrow whether you did it.**

That is the whole product. Everything below serves it; anything that does not,
does not ship.

## The problem, precisely

Instagram's saved folder is a grid of thumbnails with no words attached. You
cannot search it, you cannot remember why you saved anything, and nothing ever
asks you to come back. So it grows forever and you use none of it.

The failure is not storage. Storage is solved. **The failure is that a save
creates no obligation** — nothing happens next, so nothing happens ever.

Noor's answer: a save creates exactly one obligation, small enough to do.

---

## The three doors

> **Changed 2026-10-25: two doors, do · know.** `watch` is retired. Noor
> watches the video *for* you and extracts the action point, why it matters
> and up to 3 key points; a post whose only action would be "watch it" is a
> `know`. The tick is "done". Today is the plan: action points only, deadlines
> first. Each Today card has an owl that opens a chat about that save. The
> tabs are Today · Chat · Settings; Saves (Bookmarks) opens from Settings.
> Full decision: `docs/superpowers/specs/2026-10-25-action-points-design.md`.
> Where this section still says `watch`, read `do` (with key points) or `know`.

Every save lands in exactly one. The AI decides, per save.

| Door | Meaning | The tick | Example |
|---|---|---|---|
| **WATCH** | you need to consume this | `▢ watched it` | a 20-minute tutorial you saved at midnight |
| **DO** | you need to act on this | `▢ did it` | "try Kalakuta Café, Lekki" |
| **KNOW** | nothing is owed | none — it never nags | how the Milky Way looks from space |

**Watch and do are not the same door.** One costs twenty minutes of attention;
the other costs a trip across Lagos. Collapsing them makes the daily list
dishonest, because a list of five "actions" where three are really just videos
is a list you stop trusting.

### A deadline is a property, not a fourth door

Some saves carry a real date — a scholarship that closes on the 30th, a
registration that shuts on Friday. That does not make them a different door.
It makes them a **do** that ranks by urgency instead of by age.

```
DO + no date    "try Kalakuta Café, Lekki"        ranks by how long it has sat
DO + a date     "Chevening closes 30 September"   ranks by urgency, always first
```

Same door, same tick, same streak. This is the one idea worth keeping from the
calendar product, and it is what gives Noor teeth: **missing a café
recommendation costs nothing; missing an application deadline costs a year.**

The extraction already returns `due_at`, `date_confidence` and `date_label`,
and `lib/date.ts` has been real since the first build — so this is close to
free.

### The rule that protects the product

> **The AI must be allowed to say there is no action.**

Forcing an action onto every save is the one mistake that kills this. It
produces junk — "watch this video", "consider these tips" — and junk at the top
of a daily list poisons the list within a week. A post that is purely knowledge
goes to **know**, stays searchable forever, and says nothing.

This is the successor to the old rule 9 about dates, and it matters for the
same reason: one fabricated obligation and the user stops believing all of them.

---

## The loop

```
  SHARE                       READ                      DO
  ─────                       ────                      ──
  share sheet ──► saved ──►  AI extracts one action ──► DAILY: 3 things today
  (iOS Shortcut)             or says: nothing owed          │
                                      │                     ├─ ▢ did it
                                      │                     │   └─ was it useful?  ◄── feedback
                                      └──► KNOW ──────┐     │
                                           searchable │     ├─ ▢ not for me
                                           silent     │     │   └─ archived, streak intact
                                                      │     │
                                                      ▼     ▼
                                                  BOOKMARKS      STREAK
                                                  everything      days in a row
                                                  you saved       with ≥1 done
```

### Today

Three things. Not ten. **Anything with a date comes first, in date order** —
urgency beats everything, and a closing deadline is the one item where being
third on the list is a failure. Everything else is ranked by **your stated
interests × how long it has sat unactioned**: a save you have ignored for nine
days outranks one from this morning, because the older one is about to rot.

Three is a number you can finish. Ten is a number you close.

**Except when the backlog is deep.** Real behaviour is bursty — you doom-scroll
and save thirty reels in one sitting. At three a day you would reach the
thirtieth in ten days, but the drain demotes at fourteen, so roughly half of
every burst would vanish unseen. So the count flexes:

```
shown = 3 + min(floor(backlog / 10), 4)      →  3 at rest, 7 at a 40-item backlog
```

Still a number you can finish, and the backlog can actually clear. Without
this, Noor silently never shows you most of what you save — which may be
acceptable, but should never be accidental.

### "Not for me" is first-class

One tap, no cost, no streak penalty. Without it, anything you cannot act on
sits at the top forever — and a list nobody can clear is the graveyard this
product exists to prevent.

### The list must drain

A **watch** or **do** untouched for **14 days** is quietly demoted to **know**.
Still searchable, no longer asking. You saved it, it did not matter — that is
information, not failure, and the app should absorb it silently.

### Streak

The naive rule — *one completed action per day* — has a bug that kills it:
**a day with nothing to do breaks your streak.** You cleared everything, saved
nothing new, and the app punishes you for being in exactly the state it wants
you in.

So the streak has three outcomes, not two:

| Today had | You did | Streak |
|---|---|---|
| items | ≥1 done | **advance** |
| items | engaged with all of them (done or dismissed) | **hold** |
| items | ignored them | **break** |
| nothing | — | **hold** |

**Hold means neither advance nor break.** It exists because two things are not
the user's fault: having nothing to do, and being handed three bad
recommendations. A day where Noor suggests three useless things and the user
honestly dismisses all three must not cost them anything — that is the app
blaming the user for its own miss, and it is precisely how people quit.

Completion is the goal; engagement is the honest signal. The streak measures
*"I don't let saves rot"*, not *"I open this app daily"*. The second is a
metric. The first is the product.

**Days are in the user's timezone**, not the server's. Tick something at 00:30
in Lagos and that is today in Lagos, whatever UTC thinks. See `users.timezone`.

Shown as a number. No charts, no badges, no confetti, no flame.

### Feedback

When you tick something done, Noor asks once: **was it actually useful?** One
tap, skippable. That signal is what lets recommendations improve instead of
merely getting louder — and it is the only analytics this product needs.

### Notifications — deadlines only

> **Noor pushes for deadlines. It never pushes for recommendations.**

This is a product rule, not a preference, and it is the one most likely to be
casually broken later.

```
"Chevening closes in 2 days"           → opened. every time.
"Here's a reel you saved 3 days ago"   → muted. within a week.
```

The second trains you to ignore the first — and because the OS gives no way to
separate them, **muting the spam mutes the thing that was worth money.** One
channel, one kind of message, and that kind has to be worth an interruption.

Recommendations live on Today, where you go when you choose to. Deadlines chase
you, because missing one is expensive. That asymmetry is the entire
justification for having permission to interrupt someone.

**Schedule**, per dated item, in the user's timezone:

```
T−7d  09:00   "Chevening closes in a week. Still need Dr. B's reference."
T−1d  09:00   "Chevening closes tomorrow."
T−0   08:00   "Today."
```

Rows already in the past at capture are skipped. Every push deep-links to the
item with the source link on it — a notification you have to go hunting from is
a notification that does not get acted on.

**There is no notifications tab.** Today already is the ranked list of what
matters now; a second surface showing the same items in a different order
splits attention and breaks rule 7. And nobody opens a history of pings they
have already received.

### Confirming a deadline at its source

A reel about a scholarship says *"applications are open!"* and gives no date.
The real deadline is on the organisation's own site. Caption-only extraction
gets nothing worth pushing; **following the link gets the thing that justifies
an interruption.**

This is the single hardest claim in the product for a competitor to wave away,
and it is the sentence worth advertising: *paste a reel about a scholarship,
Noor finds the real deadline on the official site and reminds you before it
closes.*

```
saved link
    │
    ▼
 CALL 1 — read the post
   caption + cover frame
   → title, action, tags, door
   → due_at, date_confidence
   → follow_url : string | null      ◄── the model's judgement, as data
   → follow_why : why this URL
    │
    ├─ no follow_url ─────────────────────────► done. one call.
    │
    ▼
 FETCH — the SSRF boundary, below
   readability → ~6k tokens of page text
    │
    ▼
 CALL 2 — confirm against the source
   "the post said X. here is the official page.
    what is the real deadline?"
   → due_at, date_confidence, date_label, requirements
    │
    ▼
 the page wins over the caption. always.
```

**A pipeline with one branch, not an agent.** The path is known — extract, maybe
fetch, re-extract. A tool loop would add round trips and unpredictable per-item
cost to make a decision the first call can already express as one field. Use an
agent where the path is unknown; this one is not.

#### Where a URL may come from

Three places, all of them already in hand. **Noor does not visit the profile to
find a bio link** — that is the Instagram path most likely to be blocked or to
need a session, and cutting it keeps every fetch derived from content we
already hold.

| Source | Cost | In v1 |
|---|---|---|
| The caption | free, it is text | ✅ |
| **On-screen text in the cover frame** | free — the image is already going to the model | ✅ |
| The transcript | needs the video downloaded | ❌ — arrives with video, later |

Because the bio is out, on-screen text is not a nice-to-have. Organisations put
their domain on screen constantly, and it is one of only two sources v1 has.

#### The guard — not optional

Following a link means the server fetches a URL that **a language model read off
a caption.** That is doubly untrusted input, and an SSRF into a box that now
runs Postgres on localhost. `docs/trd.md` §6 specs it; it becomes mandatory the
day this ships:

1. Scheme is `http` or `https`. Nothing else.
2. Resolve DNS, **reject any private address** — `10/8`, `172.16/12`,
   `192.168/16`, `127/8`, `169.254/16`, `::1`, `fc00::/7`.
3. **Re-check after every redirect**, max 3 hops. A public host redirecting to
   `169.254.169.254` is the classic bypass, and skipping this is the usual way
   the guard gets defeated.
4. 10s timeout, 5 MB cap, fixed User-Agent, no cookies, ever.
5. **One hop only.** Never follow links found on the fetched page — that is a
   crawler, and it is someone else's bandwidth bill.

#### When it fires

Only when call 1 reports **both** a plausible deadline **and** where to confirm
it. Not on every link — a café reel with a Google Maps URL in the caption must
not trigger a fetch.

Cost is ~$0.01 for the common single-call path and ~$0.03 when the hop fires.
Latency goes from ~5s to ~20s on those, which is irrelevant: it is async and
the user is already back in Instagram.

### The action is editable

*"Try Kalakuta Café, Lekki"* when the video covered three cafés — which one?
The action **is** the product, so the user must be able to rewrite it in one
tap rather than only accept or dismiss the whole save.

This is also the best training data the product will ever produce: the diff
between what the model wrote and what the user rewrote is a direct measurement
of where extraction is wrong.

### A wrong KNOW is invisible — so make it recoverable

A misread post filed as **know** never surfaces again, and the user will never
notice, because **you cannot see what you were never shown.** A wrong *do* is
visible junk you dismiss in a second; a wrong *know* is silent and permanent.

So every `know` item in Bookmarks carries one affordance: **"actually, remind
me"** — promotes it to `do` and asks for the action. One tap, and it is the
only way this class of error ever gets reported.

---

## Screens

Eight screens. The ones marked **changed** exist today and need work; **new**
means it does not exist.

| Screen | State | What it is |
|---|---|---|
| Welcome | **changed** | The pitch. Currently sells a second brain; must now sell *"stop forgetting what you save"*. One screenshot of a rotting Instagram saved folder does more than any copy. |
| Sign up / in | **changed** | Real accounts now — email + password, and Google. Currently a localStorage stub. Rule 5 still holds: **do not decorate auth.** |
| Onboarding — interests | **new** | The only onboarding question that earns its place: *what do you save?* Pick 3–5 from a fixed list (career, fitness, cooking, money, study, travel, tech, style…). This feeds ranking on Today, so it is functional, not a survey. |
| Onboarding — first save | **new** | Install the Shortcut, share one post, watch it come back with an action. The product explains itself in one round trip; nothing else convinces like this. **Contains the funnel's weakest step** — pasting a capture token into the Shortcuts app. Copy button, screenshots of each Shortcuts screen, and a "test it now" that confirms the token works before the user leaves the page. |
| **Today** | **new** | The home screen. Three things, each with its action, its tick and its "not for me". Streak in the corner. |
| Bookmarks | **changed** | Everything saved, scrollable, searchable. Today's `Memory` screen is close — it needs a filter row and to stop being called Memory. Every `know` row carries **"actually, remind me"** — the only way a silent misclassification ever gets caught. |
| Item | **changed** | One save: the media, the caption, the action, the tick, your note. **The action is editable in place** — it is the product, so the user must be able to correct it. |
| Settings | **changed** | Profile, interests (editable — they drive ranking), streak, sign out. Mostly built. |

**Tabs: Today · Bookmarks · Settings.** Three, not four. Chat arrives as a
fourth only when there is something to chat with (see below).

Deadlines get visibility as a **filter**, not a tab — same data, one tap, no
new navigation:

```
Today · Bookmarks · Settings
          └─ all · deadlines · to do · to watch · saved
```

### Screens that get deleted

Voice consent and the voice onboarding conversation. They were built for a
product that introduced itself by talking. This one introduces itself by
turning your first save into an action, which is a better demo and a shorter
path to the point.

---

## Backend structure

Full detail in `docs/infrastructure.md`. What the pivot changes:

### Accounts — the foundation change

`CLAUDE.md`'s first rule said *"Single user (Victor). No teams, no public signup
funnel."* **That rule is dead.** Noor is a public product with real accounts,
and the consequences reach everywhere:

- Email + password with argon2id, plus Google — **in Express, not Auth.js.**
  The frontend has no DB access, and Auth.js would need it. Sessions are
  random tokens hashed into a `sessions` table, so they can be revoked.
- **`user_id` on every table and in every query.** Never from the client,
  always from the session. This is the single most dangerous thing to get wrong
  in the whole codebase.
- Password reset is real (Resend). Email verification waits until after v1
  (open question 4). Linking Google to an existing password account wipes the
  password, which closes the pre-hijacking hole that skipping verification opens.

### Schema

```sql
users
  id              uuid pk
  email           text unique not null
  password_hash   text                      -- null when Google-only
  name            text
  timezone        text not null             -- streaks are computed in THIS zone
  interests       text[] not null default '{}'   -- drives Today's ranking
  capture_token_hash text unique not null   -- sha256 of the Shortcut's bearer. shown once, rotate to re-show.
  streak_count    int  not null default 0
  streak_on       date                      -- last day accounted for, user's timezone
  streak_advanced boolean not null default false  -- did that day advance, or only hold?
  captures_today  int  not null default 0   -- the abuse cap
  captures_on     date                      -- which day that count belongs to
  created_at      timestamptz not null default now()

items
  id              uuid pk
  user_id         uuid not null references users on delete cascade
  -- capture
  kind, source, media_type, url, thumbnail, author
  caption         text                      -- the platform's words
  user_note       text                      -- yours. weighted highest in search.
  -- what the AI found
  status          text not null             -- pending | reading | ready | failed
  title, summary  text
  tags            text[]
  door            text                      -- watch | do | know
  action          text                      -- null when door = 'know'
  -- the deadline, when the source states one
  due_at          timestamptz
  date_confidence text                      -- high | medium | low | none
  date_label      text                      -- the exact source phrase the date came from
  -- what you did about it
  done_at         timestamptz
  useful          boolean                   -- the feedback tap. null = skipped.
  dismissed_at    timestamptz               -- "not for me"
  demoted_at      timestamptz               -- the 14-day drain
  -- the queue
  attempts, next_attempt_at, last_error
  search          tsvector generated
  created_at, updated_at
```

```sql
reminders
  id        uuid pk
  item_id   uuid not null references items on delete cascade
  fire_at   timestamptz not null
  sent_at   timestamptz
  unique (item_id, fire_at)                 -- idempotency at the schema level

-- the same reel shared twice is one save, not two
create unique index items_user_url on items (user_id, url) where url is not null;
create index reminders_due on reminders (fire_at) where sent_at is null;
```

Push only — no `channel`. Email reminders to unverified addresses are a spam
vector, so deadlines reach you through the installed PWA.

`reminders_due` is a partial index holding only unsent rows, so it stays small
forever no matter how many reminders have ever been sent.

One action per item, on the item — not a separate `actions` table. A save with
two actions is a save whose action was not chosen well.

A re-save of the same URL bumps `updated_at` and returns the existing row.
Sharing something twice is trivially easy on a phone, and two rows means two
things to tick for one thing to do.

### Per-user capture tokens

The single-user design used one global `CAPTURE_TOKEN` in an environment
variable. **That does not survive accounts** — with many users the endpoint has
no idea whose reel just arrived.

So the token lives on the user, is generated at signup, and `POST /capture`
looks up the user by it instead of comparing against `process.env`.

The consequence lands in onboarding: the user has to see a secret once and
paste it into the Shortcuts app. **That is the most fragile step in the entire
funnel** — it is where non-technical users stop — and it deserves designing on
purpose rather than discovering in testing.

### Ranking on Today

```
1. dated items first, soonest due first          urgency beats everything
2. then:  interest_match × age_pressure
     interest_match : any tag hits the user's interests?   ×2 if yes
     age_pressure   : days since saved, capped at 14       the older, the louder
   excluded : done, dismissed, demoted, door = 'know'
```

No model call. It is a `SELECT` with an `ORDER BY`, and it stays that way until
there is evidence it is wrong.

### The clock

Deadline pushes need something running on a schedule. **A systemd timer on the
VPS every 15 minutes** — the box is already there, so there is no Vercel cron
limit to design around and no external pinger to depend on.

```sql
select * from reminders where fire_at <= now() and sent_at is null limit 50;
```

No model call on this path, ever. Two rules carried over from `docs/backend.md`
§6 because both were learned the hard way:

- **`sent_at` is written before the send is attempted.** A crash mid-send costs
  one missed reminder; the other way costs duplicates, and duplicates are what
  teach people to mute notifications.
- **Compute the local wall-clock time, then convert to UTC.** Never
  `dueAt - 7*24*60*60*1000` — across a DST boundary that reminder arrives an
  hour off, which is exactly when a "9am" reminder stops feeling trustworthy.

### Streak

Evaluated on the first completed or dismissed action of the day, in the user's
timezone. If `streak_on` is today and already advanced, do nothing — that also makes it
idempotent across devices, so ticking on a phone and a laptop cannot
double-count. Two columns, no table, no cron.

Break detection is lazy: rather than a nightly job checking whether everyone
ignored their list, the streak is recomputed when the user next opens Today.
A streak nobody is looking at does not need to be correct yet.

### Cost and abuse — new with public signup

Anyone can sign up and paste ten thousand URLs, and **every one of them is a
model call.** The single-user design never needed a limit; a public one cannot
ship without it.

| Control | Value | Why |
|---|---|---|
| Per-user daily captures | 200 | generous enough to be invisible in real use, low enough to bound one bad actor. Counted with `captures_today` + `captures_on`, so it **resets lazily on the next capture** rather than needing a nightly job — if `captures_on` is not today, set the count to 1 and the date to today |
| Rate limit on `/capture` | per token, per minute | the Shortcut is a public endpoint with a long-lived secret |
| Global spend breaker | a daily ceiling on model spend | if crossed, new captures queue as `pending` instead of processing. Rule 8 holds — nothing is lost, it just waits |

The breaker matters more than the per-user cap. A per-user cap bounds one
attacker; the breaker bounds *all of them at once*, including the case where
signup itself gets abused.

### The Shortcut has no retry

You share a reel underground with no signal, the POST fails, and the
notification is gone before you read it. **The save is lost** — on the primary
input path, in violation of rule 8.

iOS gives no real fix: proper offline queueing needs the PWA share target,
which Safari does not support. What is achievable is a loud failure — the
Shortcut shows an error notification and leaves the URL on the clipboard.

This is a known ceiling, not an oversight. Write it down rather than
rediscovering it.

---

## v1, and what comes after

**v1 — the loop.** Accounts, onboarding with interests, capture via the iOS
Shortcut, AI extraction into watch/do/know, **deadline extraction and push
notifications**, Today, tick with feedback, streak, bookmarks with search and
filters. Roughly three weeks.

**Not in v1, and why:**

| Deferred | Why |
|---|---|
| **Chat over your saves** | The payoff — *"got a video about X?"* pulls your own save. But chat over four bookmarks is worthless; it earns its keep at a few hundred, which is months of real use. Needs `docs/memory.md` — embeddings, retrieval, citation checks. **Build it second.** |
| **Leaderboard** | Needs a crowd. A leaderboard with three people on it is worse than none. Also needs a privacy model for what your saves reveal to strangers — an unanswered question, not a small feature. |
| ~~**Video download / transcription**~~ | **Pulled into v1 (2026-10-24).** Most Instagram value is spoken, so caption + cover came back hollow. yt-dlp takes the first 5 minutes of audio only, Groq Whisper transcribes it, the file is deleted. Also unlocks the spoken URL source — *"go to chevening dot org"*. `server/src/services/media.ts`. |
| **Searching for the source** | When no URL appears anywhere, the model could search `"Chevening scholarship 2027 deadline"` and find the official page itself. Better hit rate than hoping for a link, and a real answer to "link in bio" — but it is a new tool, a new failure mode, and a new way to confirm a deadline from the wrong page. After v1. |
| **A calendar screen** | Cut deliberately. Dates are a property of a `do`, not a place items live — there is nothing to browse by month. The deadlines themselves are **in v1**, because they are what give the product teeth. |
| **Voice** | Cut with the onboarding conversation it belonged to. |

The order is not arbitrary: **chat cannot work until the loop has filled the
database**, and the leaderboard cannot work until the loop has attracted people.
Both are built on v1 rather than beside it.

---

## Rules that survive the pivot

From `CLAUDE.md`, still binding:

- **Never lose an input.** Every capture writes a row before anything else runs.
- **One primary action per screen.** Today has one: tick something.
- **Motion carries meaning or does not exist.**
- **Do not decorate auth.**
- **Build from the kit, never hand-roll** — `docs/components.md`.
- **Black and white only.** No yellow, no brand hue; `alert` red is the one colour (2026-10-25).
- **Do not reach for training-data defaults.** A streak counter is where this is
  most tempting. No confetti, no badges, no flame emoji, no progress ring.

- **A date is only a date when the source says so.** No inferred deadlines.
  One hallucinated reminder and the user stops trusting all of them — and now
  that Noor pushes, a wrong date is an interruption you have to apologise for.

Joined by its sibling, on the new axis:

- **An action exists only when the source implies one.** The AI must be allowed
  to return `know`. Forcing an action onto every save produces junk, and junk
  at the top of a daily list poisons it within a week.

Replaced:

- *"Single user, no public signup funnel"* → public product, real accounts.
- The three doors by date → the three doors by obligation, with **date as a
  property of `do`** rather than a door of its own.

---

## Open

1. ~~**The interest list.**~~ **Decided: fixed, 10 options** — `shared/types.ts`
   `INTERESTS`. It has one job and that job is a `WHERE` clause.
2. **Whether "watch" and "do" need different Today treatment** — a 20-minute
   video and a two-minute errand sitting in the same list of three may feel
   wrong in use. Find out by using it.
3. **What the leaderboard would show.** Unanswered, and it needs an answer
   before that feature is designed, not during.
4. ~~**Email verification on day one, or after?**~~ **Decided: after v1.** See
   Accounts above for the one hole that opens and how it is closed.
