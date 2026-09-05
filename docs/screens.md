# Screens

Build order. Each screen ships clean and reviewed before the next starts.
Copy lives in `docs/copy.md`. Animation meanings in `docs/motion.md`.
Every screen: **one primary action.**

| # | Screen | Route | Primary action | Status |
|---|---|---|---|---|
| 1 | Welcome | `/` | `start` | **built** |
| 2 | Auth | `/join` | `Create Account` | **built** |
| 3 | Voice consent | `/hello` | `let noor speak` | not built |
| 4 | Conversation | `/hello/talk` | answer (type · speak · tap) | not built |
| 5 | Home | `/app` | capture | not built |
| 6 | Item | `/app/i/[id]` | open the source | not built |
| 7 | Upcoming | `/app/upcoming` | open an item | not built |
| 8 | Memory | `/app/ask` | ask | not built |

---

## 1 · Welcome

**Built.** Citron field, ink type — the accent taken full-bleed. Three things
only: the mark, the scatter, the way in. Nothing is explained.

```
+------------------------------------------+
|  welcome to                              |     Inter, 13px, ink/55
|  n o o r                                 |     Shrikhand, ink, clamp(4.5rem,27vw,10rem)
|                                          |
|        O     O                           |
|     O            O      O                |  <- brand glyphs on a tangled curve
|   O        O          O                  |     marquee-along-svg-path
|                                          |
|                                          |
|  +------------------------------------+  |
|  |               start                |  |     full width, ink fill, citron text
|  +------------------------------------+  |
+------------------------------------------+
```

**Components:** `marquee-along-svg-path`.

**The scatter.** Instagram · TikTok · WhatsApp · X · YouTube · Facebook ·
Telegram · Chrome as ink tiles with citron glyphs, packed edge to edge into a
ribbon that **loops back over itself**. The crossing is the argument: this is
where your things live now, tangled across ten apps. `slowdownOnHover` +
`draggable` — it is the only toy in the product.

The path is the fancycomponents demo loop, used verbatim with its `viewBox`:

```
path   M1 209.434C58.5872 255.935 387.926 325.938 482.583 209.434C600.905
       63.8051 525.516 -43.2211 427.332 19.9613C329.149 83.1436 352.902
       242.723 515.041 267.302C644.752 286.966 943.56 181.94 995 156.5
viewBox  0 0 996 330      baseVelocity 8      repeat 3
```

An arc drawn by hand does not read the same — the curl is what sells it. Keep
the path and viewBox together; editing one without the other breaks the scaling.

### Two things the component does that are not obvious

1. **The path is in viewBox coordinates, and `responsive` is required.** Items are
   positioned with CSS `offset-path: path()`, which reads the `d` string in raw
   pixels — the `<svg>` viewBox alone does not scale them. The `responsive` prop
   is what measures the wrapper and scales the whole marquee by
   `min(w/vbW, h/vbH)`. Without it the path renders at literal `d` size and every
   item piles into the top-left corner.
2. **Items inherit `offset-rotate: auto`.** They rotate to follow the path
   tangent. Fine for round glyphs; it turns sentences into an unreadable knot.
   **Never put running text on this component.**

3. **`responsive` scales the children too**, not just the path. The viewBox is
   996 wide, so on a 390px phone the factor is ≈ 0.39 — a tile authored at
   `size-28` (112px) renders at ~44px. Size items in *viewBox* terms, not in the
   size you want on screen, or they come out a third of the intended size.

**Do not:** add a gradient, add a screenshot of the app, add feature cards, add a
scroll. Welcome is one viewport and ends at `start`.


## 2 · Auth

The one screen with no motion. See rule 5 in `CLAUDE.md`.

```
+------------------------------------------+
|                                          |
|                 noor                     |     Shrikhand, citron, 32px
|                                          |
|      +----------------------------+      |
|      |  G   continue with google  |      |     paper fill, ink text
|      +----------------------------+      |
|                                          |
|              --- or ---                  |     --line, --muted
|                                          |
|      +----------------------------+      |
|      |  email                     |      |     --raised well, no border
|      +----------------------------+      |
|      +----------------------------+      |
|      |  password              (o) |      |
|      +----------------------------+      |
|                                          |
|      +----------------------------+      |
|      |      create account        |      |     ink on citron
|      +----------------------------+      |
|                                          |
|      already have one?  sign in          |     text link
+------------------------------------------+
```

**States:** idle · focused (citron hairline, 1px) · submitting (label `scramble-in`s
to `opening…`, the only permitted motion) · error (message under the field in
`--alert`, field ring `--alert`, no shake).

Sign-in is the same screen with the copy swapped — not a separate route.

**Frontend-only for now:** any email/password pair succeeds, session in
`localStorage`, Google button is a stub. Everything sits behind one `auth.ts`
module so the swap to Auth.js touches one file.

---

## 3 · Voice consent

```
+------------------------------------------+
|                                          |
|  i can talk, if you'd rather listen.     |     Inter lead, typewriter
|  or we can keep this quiet.              |
|                                          |
|  [ let noor speak ]   [ keep it quiet ]  |
|                                          |
+------------------------------------------+
```

`let noor speak` is citron-filled; `keep it quiet` is a text link. Both go to the
same next screen — the choice only sets whether Cartesia TTS runs.

Gets the audio gesture out of the way before the conversation, so nothing
interrupts it later.

---

## 4 · Conversation

The product demonstrating itself. The most important screen in the app.
Four questions: **name → purpose → focus → the one thing.**

```
+------------------------------------------+
|                                     skip |
|                                          |
|  okay, victor. what do you want          |     Inter lead 24px, typewriter,
|  me to do for you?                       |     synced to Cartesia audio
|                                          |
|                                          |
|  +------------------------------------+  |
|  | tap what fits, or say it your way  |M |  |  --raised well, mic at right
|  +------------------------------------+  |
|                                          |
|  ( never miss a deadline )               |  <- suggestion chips, stagger 40ms
|  ( stop losing links )                   |     scramble-hover on the label
|  ( remember what i read )                |
|  ( keep track of my applications )       |
|                                          |
|                                    -> |
+------------------------------------------+
```

Black, near-empty, generous space. One question on screen at a time — previous
answers scroll away and do not persist as a chat log. This is **not** a chat UI.
It is a conversation that moves forward.

### The three input paths

Every question accepts all three, and they produce identical data:

| Path | Behaviour |
|---|---|
| **type** | plain text entry |
| **speak** | press-and-hold mic, Cartesia STT streams a partial transcript into the field |
| **tap a chip** | the chip's text is **written into the input**, cursor at the end |

A chip is a shortcut past typing, **not** a multiple-choice answer. Tapping
appends; the field stays editable and remains the single source of truth. Nobody
has to compose a sentence on a phone at 11pm, and nobody is boxed into our
categories either.

Chips appear only **after** Noor finishes speaking — arriving during the
typewriter reads as clutter. They stagger in at 40ms with a plain fade. No named
animation: per `docs/motion.md`, if it does not carry a meaning it does not get
an effect. `scramble-hover` on the label is what marks them touchable.

Chip lists per question are in `docs/copy.md`.

### Q3 adapts to the path taken

If they **type** their focus areas, the areas resolve out of the sentence as chips
via `scramble-in`, one at a time — they watch extraction happen. If they **tapped**,
the chips are already on screen and nothing animates. Neither path is the wrong
way through, and the screen never re-animates something the user already chose.

### Q4 — the sequence

Q4's chips fill a **starter**, not an answer — `"the ___ scholarship, closes "` —
and drop the cursor at the end for the user to finish. That scaffolding is what
keeps the sentence specific enough for a date to be found.

Then the sequence in `docs/motion.md` runs, exactly:
400ms hold → `scramble-in` → citron highlighter on the date phrase →
`NumberFlow` counts the days → Noor speaks the confirmation.

**Every branch works.** Date, no-date, memory-only, or skipped — each demonstrates
a different door. See branches A–D in `docs/copy.md`.

### Mic

Press-and-hold, Cartesia STT streaming in. While live, the well border breathes
citron at 2s — the only looping animation in the product, and it stops the moment
they release. The partial transcript streams into the field so they can see it
hearing them.

### States

- `skip` is a text link on every question, top-right. Noor never blocks.
- Back is available; answers persist when returning to a question.
- Empty input disables the advance arrow; it does not error.
- **Reduced motion / voice declined:** typewriter falls back to `speed: 45`,
  scramble becomes a 400ms hold, the highlight is a static citron fill. The
  sequence keeps its beats.

### What each answer does

Onboarding data that does not change the app is a survey, not onboarding. All
four answers have a job:

| Answer | Effect |
|---|---|
| name | used in copy throughout |
| purpose | what Home leads with, and how insistent reminders are |
| focus | the filing vocabulary, and ranking weight on future items |
| the one thing | becomes their first real item, before they reach Home |

---

## 5 · Home

```
+------------------------------------------+
|  noor                          (=)       |     wordmark 20px
|                                          |
|  +------------------------------------+  |
|  | paste a link, a thought, or a...   |  |     the drop bar. always at top.
|  +------------------------------------+  |
|                                          |
|  TODAY                                   |     label, muted
|  +----------------------------------+    |
|  | chevening scholarship            |    |
|  | on the calendar   [ 25 ] days    |    |     NumberFlow, citron if <= 7
|  +----------------------------------+    |
|                                          |
|  RECENT                                  |
|  +----------------------------------+    |
|  | > reading...                     |    |     scramble-in while resolving
|  +----------------------------------+    |
|  +----------------------------------+    |
|  | how to negotiate an offer        |    |
|  | in your memory · 2h              |    |
|  +----------------------------------+    |
|                                          |  <- EdgeBlur bottom
+------------------------------------------+
```

**Optimistic capture:** the card appears the instant they hit enter, showing
`reading…`, then fills in. The row is written before anything else runs.

Paste, drag-drop, and paperclip all accept an image — screenshots are a
first-class input, not an attachment.

Each card carries its door as a label. Citron appears only on a countdown of
7 days or fewer. No folders in v1 Home — a flat list until it stops being scannable.

---

## 6 · Item

```
+------------------------------------------+
|  <-                                      |
|                                          |
|  chevening ( [] ) scholarship 2027       |     media-between-text —
|                                          |     the thumbnail opens inside
|  on the calendar · september 30          |     the title itself
|                                          |
|  two-year fully funded masters in the    |     summary, Inter body
|  uk. opens in august, closes end of      |
|  september. requires two references.     |
|                                          |
|  ---------------------------------------  |
|  · closes <september 30>                 |     citron highlighter on the
|  · two academic references               |     extracted date phrase
|  · 2 years work experience               |
|                                          |
|  your note                               |
|  "want to apply — ask dr. b for a ref"   |
|                                          |
|  [ open the source ]                     |
|  not a date · move · mark submitted      |
+------------------------------------------+
```

`media-between-text` on the title is the one place it genuinely belongs — the
source literally opening up inside its own name. `triggerType: "inView"`.

The highlighter sweeps `date_label` — the exact phrase the model pulled the date
from. That is why the extraction contract returns it.

`not a date` corrects a wrong extraction in one tap. Build it early.

---

## 7 · Upcoming

A real calendar, not a list of dates. Grouped by week; empty weeks are shown as a
thin rule rather than skipped — the gaps are information.

`NumberFlow` on each countdown. Citron reserved for the nearest item only.
Application status chips: `saved → in progress → submitted → closed`.
Submitting silences the reminders.

---

## 8 · Memory

```
+------------------------------------------+
|  ask me what you saved.                  |
|                                          |
|  +------------------------------------+  |
|  | what did i save about scholarships?|  |
|  +------------------------------------+  |
|                                          |
|  you saved three things about            |     typewriter
|  scholarships. two are still open.       |
|                                          |
|  [ chevening scholarship 2027 ]          |     cited items, scramble-hover
|  [ mastercard foundation      ]          |     to show they are touchable
+------------------------------------------+
```

Answers cite items by title; tapping opens the item. `typewriter` here because
Noor is answering — the one place first person returns inside the app, and only
as the answer text.

---

## Not building

Written down so they stay dead: onboarding chip selectors · a carousel anywhere ·
a light theme · a settings page beyond sign-out and notifications · a folder tree
in v1 · a chat log in onboarding · a marketing site.
