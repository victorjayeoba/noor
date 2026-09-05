# Copy

Every word in the product lives here. If a string is in the app, it is in this file.

---

## Voice

**Casing, revised 2026-09-05:** sentence case, not all-lowercase.
`Welcome to` · `Save anything. Miss nothing.` Buttons are title case:
`Get Started`. The **wordmark alone stays lowercase** — `noor` is a mark, not a
sentence. All-lowercase interface copy read as small and under-confident at the
sizes the screens actually use.

Short declaratives. Confident, a little wry, never cute.
Vintage sign-painter, not startup landing page.

- **Say:** `found a date.` — **Not:** `Great news! We detected a deadline 🎉`
- **Say:** `nothing due. enjoy it.` — **Not:** `You're all caught up!`
- **Say:** `couldn't read this one.` — **Not:** `Oops! Something went wrong.`

No exclamation marks. No emoji. No "let's", no "awesome", no "seamlessly".
Noor never apologises more than once, and never explains itself twice.

**First person is onboarding only.** Inside the app the interface is silent —
labels and facts, no personality. See rule 6 in `CLAUDE.md`.

---

## Wordmark and taglines

**Wordmark:** `noor` — lowercase, Shrikhand, citron.

| Slot | Line |
|---|---|
| Primary tagline | **save anything. miss nothing.** |
| Secondary | paste it. forget it. noor remembers. |
| The thesis | **saved is not the same as remembered.** |

The thesis line earns a permanent home somewhere — footer of Welcome, or the
back of the About screen. It is the argument for the whole product.

---

## Welcome

**As built (2026-09-05), Welcome carries three things and no more:**

```
welcome to
noor

[ the social scatter, on a curve ]

[            start            ]     full width
```

`welcome to` — Inter, small, `ink/55`. `noor` — Shrikhand, enormous, ink on a
citron field.

### Unplaced copy

The lines below were written for Welcome and cut when it was stripped back. They
are good and should land somewhere — most likely Auth, the closing onboarding
beat, or an About screen. **Not currently rendered anywhere.**

```
no more [ bookmarks / lost links / 47 open tabs / missed deadlines /
          "i'll watch it later" / screenshots you never opened ]

drop a link. type a thought. screenshot anything.
```

**Rotating words** (`text-rotate`, `splitBy: "characters"`, `staggerFrom: "center"`):

```
bookmarks
lost links
47 open tabs
missed deadlines
"i'll watch it later"
screenshots you never opened
```

### Marquee band

**Top path — icons (the scatter):** Instagram · TikTok · WhatsApp · X · Facebook ·
YouTube · Chrome · Notes · a screenshot glyph.

**Bottom path — words. Cut from Welcome, unplaced.** Running text cannot ride
`marquee-along-svg-path` (see `docs/screens.md` §1), and the screen was stripped
to three elements. Kept here because the lines are worth reusing:

```
no more bookmarks · never miss a deadline · your second brain ·
it reads so you don't · the deadline finds you · paste it, forget it ·
saved is not the same as remembered · one box for everything ·
never miss an appointment · stop scrolling, start keeping
```

---

## Auth

```
noor

[ continue with google ]

─── or ───

email
password

[ create account ]

already have one?  sign in
```

Google sits **above** email. Most people take it; burying it wastes their time.

| Slot | Copy |
|---|---|
| Sign-up button | `Create Account` |
| Sign-in button | `Sign In` |
| Submitting | `Opening…` — a plain label swap. `scramble-in` was specified here and dropped: on a two-word label it is invisible, and it costs a component on the one screen whose rule is restraint. |
| Toggle to sign-in | `Already have one?  Sign in` |
| Toggle to sign-up | `New here?  Create account` |
| Empty email | `Enter your email.` |
| Malformed email | `That doesn't look like an email.` |
| Short password | `8 characters, minimum.` |
| Wrong credentials | `That pair doesn't match.` |
| Email taken | `That email already has an account.  Sign in?` |
| Network failure | `Couldn't reach noor. Try again.` |

---

## Voice consent

```
i can talk, if you'd rather listen.
or we can keep this quiet.

[ let noor speak ]        [ keep it quiet ]
```

Doubles as the audio permission gate. Whichever they choose, the typewriter runs.

---

## The conversation

Noor's lines land via `typewriter`, synced to Cartesia audio. The user answers by
typing, speaking, or **tapping a suggestion** — all three always available.

### How the suggestions work

Under every question sits a row of chips. **Tapping a chip writes its text into
the input.** It does not answer the question — it fills the field, and the user
can then edit it, add to it, or tap another chip to append.

This matters: the chip is a shortcut past typing, not a multiple-choice answer.
The text field stays the single source of truth, so a tapped answer and a typed
answer produce the same data. Nobody is forced to compose a sentence on a phone
at 11pm, and nobody is boxed into our categories either.

Chips appear **after** Noor finishes speaking, staggered in at 40ms. No special
effect — they simply arrive. `scramble-hover` on the label marks them as touchable.

### Q1 — name

> **noor:** hi. i'm noor. i'm where things stop getting lost.
> **noor:** what should i call you?

Placeholder: `type your answer, or hold to talk`
No chips. This one is three seconds of typing.

### Q2 — purpose

> **noor:** okay, {name}. what do you want me to do for you?

Placeholder: `tap what fits, or say it your way`

Chips (append, multi-tap):

```
never miss a deadline
stop losing links
remember what i read
keep track of my applications
get the gist without watching
stop scrolling and keep something
hold my appointments
```

> **noor:** that's what i'm for.

**This answer changes the app.** Deadline-led purposes make Home lead with what
is due; memory-led purposes make Home lead with what was recently saved. See
`docs/prd.md` §10.

### Q3 — focus

> **noor:** what's taking up most of your head right now?

Placeholder: `tap a few, or type your own`

Chips (append, multi-tap):

```
school            job hunting          scholarships & fellowships
my career         a side project       exams
visas & travel    health               money
family            learning something   my faith
```

> **noor:** got it. that's where things will land.

**If they type instead of tapping**, the areas resolve out of their sentence as
chips via `scramble-in`, one at a time — they watch the extraction happen. If
they tapped, the chips are already there and nothing animates. The interaction
adapts to the path they took; neither one is the "wrong" way through.

### Q4 — the one thing

> **noor:** last one. what's the one thing you're scared of forgetting?

Placeholder: `something with a date, if you have one`

These chips work differently — they fill a **starter**, not an answer, and put
the cursor at the end for the user to finish:

```
a scholarship deadline    →  "the ___ scholarship, closes "
a job application         →  "my application to ___, due "
an exam or test           →  "___ exam on "
a visa appointment        →  "visa appointment on "
a bill or rent date       →  "___ due on "
an event i said i'd go to →  "___ on "
```

Then the sequence in `docs/motion.md` runs on their own sentence. **This is the
demo.** It is the one moment where Noor stops asking and starts working.

**Branch A — a date was found:**

> **noor:** september 30th. that's [ 25 ] days.
> **noor:** i've got it. you'll hear from me on the 23rd.

**Branch B — an action, no date:**

> **noor:** no date on that one. it's on your list.
> **noor:** tell me when it gets one and i'll hold it.

**Branch C — no action, no date:**

> **noor:** nothing to schedule. that one's in your memory.
> **noor:** ask me about it whenever.

**Branch D — they skip:**

> **noor:** fair. bring me one when you have it.

Every branch demonstrates one of the three doors. **The demo cannot fail.**

`skip` is a text link on every question. Noor never blocks.

### Closing

> **noor:** that's everything.
> **noor:** from now on — a link, a thought, a screenshot. send it here and forget it.

`[ take me in ]`

---

## In the app

### Capture

| Slot | Copy |
|---|---|
| Drop bar | `paste a link, a thought, or a screenshot` |
| Note field | `why are you saving this?  (optional)` |
| Submit | `save it` |

### Status — `scramble-in` territory

| State | Copy |
|---|---|
| link | `reading…` |
| video | `watching…` |
| screenshot | `looking…` |
| found a date | `found a date.` |
| no date | `nothing to schedule.` |
| done | `filed.` |
| failed | `couldn't read this one.` |

### The three doors

`on the calendar` · `on your list` · `in your memory`

### Empty states

| Screen | Copy |
|---|---|
| Home | `nothing yet.  paste something.` |
| Upcoming | `nothing due.  enjoy it.` |
| Memory | `ask me what you saved.` |
| Search, no result | `nothing here matches that.` |
| Folder | `empty.  move something in.` |

### Errors

| Case | Copy |
|---|---|
| Unreadable source | `couldn't read this one.  paste the text yourself?` |
| Unsupported file | `i can read links, text, and images.` |
| Offline capture | `saved. i'll read it when you're back online.` |
| Extraction failed | `saved, but i couldn't make sense of it.  it's still searchable.` |

The offline line matters: the input is **never** lost, and the copy has to say so.

### Buttons

`save it` · `start` · `take me in` · `open the source` · `move` ·
`mark submitted` · `remind me anyway` · `not a date` · `read it myself`

`not a date` is the correction affordance on a wrong extraction. Cheap to build,
and it is what keeps trust after the first mistake.

---

## Reminders

Deliberately boring. Clever subject lines get ignored, and these must be scanned
in a notification shade in under a second.

| When | Subject |
|---|---|
| T−7 days | `7 days: {title}` |
| T−1 day | `tomorrow: {title}` |
| Morning of | `today: {title}` |

**Email body:**

```
{title}

{summary}

{date_label} — {date}
{next_action}

open in noor →
```

**Push:** title `tomorrow: {title}` · body `{next_action}`

**Daily digest (P1):** subject `today, and what's coming`
