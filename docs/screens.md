# Screens

**v2 · 2026-10-07** — rewritten for `docs/product.md`. The calendar product's
screens and the voice onboarding are gone; their history is in git.

Build order. Each screen ships clean and reviewed before the next starts.
Copy lives in `docs/copy.md`. Animation meanings in `docs/motion.md`.
Every screen: **one primary action.** Tabs: **Today · Bookmarks · Settings.**

| # | Screen | Route | Primary action | Status |
|---|---|---|---|---|
| 1 | Welcome | `/` | `Get Started` | built |
| 2 | Auth | `/join`, `/reset` | `Create Account` / `Sign In` / `Send Link` / `Set Password` | built |
| 3 | Interests | `/welcome` | `Continue` | built |
| 4 | First save | `/welcome/first-save` | one per step | built |
| 5 | Today | `/app` | tick | built |
| 6 | Bookmarks | `/app/bookmarks` | search | built |
| 7 | Item | `/app/items/[id]` | tick (remind, for know) | built |
| 8 | Settings | `/app/settings` | — (fields and text links) | built |

"Built" means type-checked and linted, **not yet run against a live API.**

Every `/app/*` page sits behind `app/app/layout.tsx`: `me()` → signed out to
`/join`, not onboarded to `/welcome`, timezone patched if the browser's differs.

---

## 1 · Welcome — `/`

Citron field, ink type — the accent taken full-bleed. Three things only: the
mark, the rot, the way in. It sells *"stop forgetting what you save"*, not a
second brain.

```
+------------------------------------------+
|               Welcome to                 |     Inter 15px, on-citron-mute
|                 n o o r                  |     display, ink, clamp(4.5rem,27vw,10rem)
|      Stop forgetting what you save.      |     Inter 20px, on-citron
|                                          |
|   [▣][▣][▣][▣]                           |  <- newest saves, full ink
|   [▣][▣][▣][▣]                           |
|   [▢][▢][▢][▢]                           |  <- each older row fades into the citron
|   [ ][ ][ ][ ]   (runs off the screen)   |
|                                          |
|  +------------------------------------+  |
|  |            Get Started             |  |     full width, ink fill, citron text
|  +------------------------------------+  |
+------------------------------------------+
```

**Primary action:** `Get Started` → `/join`.

**The rot** (`components/noor/welcome-rot.tsx`). A saved folder nobody acted
on, with no words. A 4-column grid of square ink tiles, `gap-1`, 4px corners.
Each tile has a Heroicons outline glyph in citron for what was saved and a
small brand glyph in the corner, citron/60 (Instagram, TikTok, X, YouTube).
Row opacity, newest to oldest: `1 · .78 · .55 · .36 · .2 · .1`. The grid is
`flex-1` + `overflow-hidden`, cut off by the button: there is always more in
there than fits. Yellow sits only on ink, so rule 3 holds. `aria-hidden`; the
tagline carries the meaning.

**Motion.** The rot is **static** — rot is not an event. Remaining motion: the
wordmark's lens o's and the `BorderBeamButton` beam. ⚠️ Neither has a row in
`docs/motion.md` — give each a meaning there or cut it (rule 2).

**Components:** `BorderBeamButton`, Heroicons outline, `BRAND_PATHS`.

**Do not:** add a gradient, a screenshot of the app, feature cards, a carousel,
or a scroll. Welcome is one viewport and ends at `Get Started`.

---

## 2 · Auth — `/join`

The one place with no decoration (rule 5). The only motion is "micro" from
`docs/motion.md`: the 120ms focus ring and `.btn-pill`'s press. Sign-in and
"forgot" are this same screen with the copy swapped, not separate routes.

```
+------------------------------------------+
|                 noor                     |     display, citron, 34px
|                                          |
|      +----------------------------+      |
|      |  G   Continue with Google  |      |     paper fill, ink text
|      +----------------------------+      |
|              ─── or ───                  |     --line, --muted
|      +----------------------------+      |
|      |  Email                     |      |     --raised well, no border
|      +----------------------------+      |
|      +----------------------------+      |
|      |  Password              (o) |      |     eye toggles reveal
|      +----------------------------+      |
|      (one status line)                   |     --alert, or --paper for "sent"
|      +----------------------------+      |
|      |      Create Account        |      |     ink on citron — the primary
|      +----------------------------+      |
|          Forgot password?                |     sign-in mode only, text link
|      Already have one?  Sign in          |     text link
+------------------------------------------+
```

**Modes**

| Mode | Shows | Primary | Toggle |
|---|---|---|---|
| sign up (default) | Google, or, email, password | `Create Account` | `Already have one? Sign in` |
| sign in | same, plus `Forgot password?` | `Sign In` | `New here? Create account` |
| forgot | one line of instruction, email only (no Google) | `Send Link` | `Remembered it? Sign in` |

`/join?mode=forgot` opens in forgot mode (the expired-link page links here).

**States**
- **idle / focused**: 1px citron ring on the focused well.
- **invalid input**: client-side `validate()`. Sign-up checks email and
  password (8–200). Sign-in checks the email's shape and that a password was
  typed — never password rules, which would hint at which half was wrong. The
  message goes on the status line; the offending well gets an `--alert` ring.
  No shake.
- **submitting**: label swaps to `Opening…` (`Sending…` in forgot); both
  buttons disabled.
- **login failed**: one generic line, whatever the server said.
- **sign-up failed**: the server's message (e.g. the email already exists).
- **network failure**: its own line.
- **`?error=google`**: one line on arrival. The API redirects here when Google
  auth fails.
- **forgot sent**: the same confirmation always, account or not, even if the
  request fails. The email is not echoed.
- **success**: `me()` → `onboarded ? /app : /welcome`. Google leaves the page
  and the API redirects onward.

One live region (`role="status"`) carries every message.

**Components:** `AuthInput` / `AuthPassword` (`components/noor/auth-field.tsx`),
Heroicons eye. Nothing else from the kit, deliberately.

---

## 2b · Reset — `/reset?token=…`

Reached only from the emailed link. Same restraint as `/join`.

```
+------------------------------------------+
|                 noor                     |
|      +----------------------------+      |
|      |  New password          (o) |      |
|      +----------------------------+      |
|      (status line)                       |
|      +----------------------------+      |
|      |       Set Password         |      |
|      +----------------------------+      |
+------------------------------------------+
```

**Primary action:** `Set Password` → `reset(token, password)` → `/app`. The
API starts a session and signs every other session out.

**States:** idle · too short / too long (status line, `--alert` ring) · saving
(`Saving…`) · network failure · **expired**: no token, or any server rejection,
replaces the form with one line and a link → `/join?mode=forgot`.

---

## 3 · Interests — `/welcome`

Primary: `Continue`. The one onboarding question that earns its place. It
feeds Today's ranking, so it is functional, not a survey.

```
+------------------------------------------+
|  what do you save?                       |   display, paper, 34px
|  Pick 3 to 5. I'll put these first...    |   Inter 17, muted
|                                          |
|  (career) (study) (money) (fitness)      |   btn-pill chips, 17px
|  (cooking) (travel) (tech) (style)       |   off: raised / paper
|  (music) (home)                          |   on:  paper / ink
|                                          |
|  Pick 2 more.                            |   14px muted, aria-live
|                                          |
|  [            Continue            ]      |   ink on citron, pinned bottom
+------------------------------------------+
```

- Chips come from `INTERESTS` in `shared/types.ts`. Picked chips are **paper,
  not citron**: the screen's one yellow is Continue.
- At 5 picks, unpicked chips disable. Continue is disabled below 3.
- Earlier picks are restored from `me().interests`.
- **Gate** (`components/noor/onboarding-gate.tsx`): signed out → `/join`;
  already onboarded → `/app`; unreachable → "Can't reach Noor right now." +
  Try again.
- **States:** checking (blank ink) · picking · saving (`Saving…`) · error
  (`--alert` line above the button).
- **Motion:** none beyond the button press.
- `PATCH /me { interests }` → `/welcome/first-save`.

---

## 4 · First save — `/welcome/first-save`

The funnel's weakest step, designed on purpose. Four steps under a 4-segment
progress bar (`paper` filled, `line` empty). Each step: a display title, a
muted lead, its content, and one primary pinned to the bottom.

**1 · first, your key**
- Primary `Show My Key` calls `POST /me/capture-token` — the only place it
  rotates; never on load, so a reload can't break an installed Shortcut.
- The token shows once in a `raised` well (mono, `select-all`), with the
  once-only note.
- Primary becomes `Copy Key`, which copies and advances. If the clipboard
  fails: an alert line says press and hold; primary becomes `I've Copied It`.
- The key comes **before** the install: the Shortcut's Import Question asks
  for it the moment it is added.

**2 · add the shortcut**
- Two numbered rows, each a 76px-wide 9:19.5 Shortcuts screenshot beside its
  instruction: Add Shortcut, then paste the key.
- Text link `Copy the key again`.
- Primary `Install the Shortcut` opens `SHORTCUT_URL` (iCloud link), then
  becomes `I've Added It`.
- ⚠️ `SHORTCUT_URL` and the screenshots (`SHOTS`, images in
  `/public/onboarding/`) are `TODO(Victor)` placeholders.

**3 · test it now**
- A share-sheet screenshot row, then "come back here".
- Primary: a disabled `Waiting for your post…`. Text link `Skip for now`.
- On opening, the page records the ids in `listItems("all")` and calls
  `refresh()` every 3s until an unseen id appears — by id, not time, so clock
  skew can't hide it.
- After 90s: a help line + `Get a new key` (back to step 1; rotates the key).
- On arrival: title becomes `it works`, the `ItemCard` shows below, `inert`
  (its link points into the still-locked `/app`). Noor's line uses
  `typewriter` only once the read finishes.
- Primary `Continue`.

**4 · turn on alerts**
- Push available (`PushManager` present): primary `Allow Deadline Alerts` calls
  `enablePush()` on the tap. Text link `Not now`.
- Not available (iOS Safari before the Home Screen install): the lead explains
  Add to Home Screen, then turning alerts on in Settings; primary is `Done`.
  Onboarding does not resume inside the Home Screen app — iOS gives it a
  separate cookie jar.
- Done → `PATCH /me { onboarded: true }` → `/app`.

**Errors:** one `--alert` line above the primary. A 401 anywhere → `/join`.
**Motion:** `typewriter` on step 3's line only; `ItemCard`'s own scramble and
NumberFlow. **Rule 6:** Noor speaks in first person here, and only here.

---

## 5 · Today — `/app`

The home. What you owe your saves today, and nothing else.

**Layout** (one column, max 640px, `--ink`)
- Header: `today` (Shrikhand 32px) on the left; `Streak` (the number, "streak" under it) in the top-right corner. No flame, ring, badge or confetti.
- The list: 3–7 `ItemCard`s from `today()`, in the order the server sends. Dated items come first; the client never re-sorts. Each card shows its action, its tick (the screen's primary action) and "not for me".
- `urgent` goes on at most one card: the first one whose deadline falls between today and 2 days from now. That card inverts to citron.
- After a tick: `UsefulPrompt` appears at the top of the list, once for that item. Yes and no call `setUseful`; skip sends nothing.
- Under the list: a save box (`today-save`), a `--raised` well with a "save" text button. It calls `addItem` and is deliberately quieter than the tick. The text clears only after the row exists (rule 8); if the save fails, the text stays in the box.

**States**
- Loading: the title plus three still `--raised` blocks. Nothing pulses.
- Error before load: "Can't load Today right now." + "Try again" (`refresh()`).
- Error after load (a tick or dismiss failed): one `--alert` line under the header with "Reload".
- Empty: `Empty` with "nothing owed". This is the goal, not a failure. The save box stays below.
- Full: the cards, and possibly the prompt.

**Motion:** only what `ItemCard` already does (scramble on "reading…", NumberFlow on the day count). Nothing else on this screen animates.

**Components:** `ItemCard`, `UsefulPrompt`, `Streak`, `Empty`, `TodaySave`.

---

## 6 · Bookmarks — `/app/bookmarks`

```
+------------------------------------------+
|  Bookmarks                               |
|                                          |
|  ( Q  Search what you've saved        )  |     the primary action
|                                          |
|  all  deadlines  to do  to watch  saved  |     FilterRow
|                                          |
|  [ chevening scholarship 2027      12  ] |     ItemCard
|  [ apply before the 30th      days     ] |
|  [ to do                               ] |
|                                          |
|  [ sourdough starter guide             ] |     a know row
|  [ saved                               ] |
|  [ actually, remind me                 ] |     text link
|                                          |
|  [ What should you do with it?         ] |     inline, under that row
|  [ ( e.g. Cook this on Sunday )        ] |
|  [ Remind me · Cancel                  ] |
+------------------------------------------+
```

Everything saved, newest first, from `listItems(filter, q)`. Replaces the old
List and Memory tabs.

**Search** is the primary action. Debounced 300ms — every distinct query is a
request. **Filters** are one row (`FilterRow`), not tabs: deadlines are a
filter, never a fourth tab.

**"actually, remind me"** is on every `know` row (`ItemCard` `onRemind`). It
opens an inline form under that row asking for the action; submitting calls
`remindMe(id, action)`, which promotes the row to `do` and re-ranks Today. One
open at a time; switching filter closes it. This is the only way a wrong know —
silent and permanent — ever gets caught. product.md.

### States

| State | Shows |
|---|---|
| Loading | three static `--raised` wells the height of a row. No shimmer. |
| Empty, all | `Empty` — "Nothing saved yet." |
| Empty, a filter | `Empty` — "Nothing here." |
| No results | `Empty` — "No match." with the query |
| Error (nothing cached) | one muted line + "Try again" text link → `refresh()` |
| Full | `ItemCard` list; reading rows scramble, failed rows say so (ItemCard owns both) |

**Components:** `ItemCard`, `FilterRow`, `Empty`, Heroicons
`MagnifyingGlassIcon`. **Motion:** none of its own — `scramble-in` (reading)
and `NumberFlow` (days left) live inside `ItemCard`. No `urgent` card here:
the citron inversion belongs to Today.

---

## 7 · Item — `/app/items/[id]`

One save. Push notifications link straight here, so the page works on a cold load: it reads `getItem(id)` and never depends on Today's cache.

**Layout** (one column, max 640px)
- Back chevron. If there is no history (opened from a push), it goes to `/app`.
- Cover image (`thumbSrc`), full width, `--r-md`, up to 56svh.
- Door label · author (muted), then the title (Inter 22px).
- **The action, editable in place** (watch/do): label "the action · tap to edit"; the text itself is a textarea. Blur or Enter saves through `editAction`; Escape reverts; clearing it reverts.
- Deadline block (only when `dueAt` is set, which only happens when the source stated a date):
  - "closes {date}" plus the time left: in N days (NumberFlow), today, tomorrow, or closed.
  - The source phrase `dateLabel` in quotes.
  - "confirmed at {host}" linking to `sourceUrl`.
  - A "you'll need" list from `requirements`.
- **Date edit** (watch/do only — the user is a valid source of a date, rule 9): a row of text links under the deadline block, or where it would be. "set a date" when there is no deadline; "change" · "remove date" when there is. "set a date" / "change" opens a native `<input type="date">`, pre-filled with the current deadline's day, plus "save" · "cancel". Saving calls `setDue(id, iso)` with the end of that day (23:59) in the browser's local time. "remove date" calls `setDue(id, null)`. No motion.
- Primary action: the tick pill (citron) for an open watch/do. Once ticked, it is replaced by "done · {date}" and `UsefulPrompt` is asked once. A dismissed item shows "not for you · off Today".
- Know items: the text link "actually, remind me" opens an input ("what's the one thing to do?"), the primary "remind me" button, and "cancel". Submitting calls `remindMe`, and the item becomes a `do` with an editable action.
- Caption (muted label, the text as written).
- "open the original on {source}" linking to `url`.
- Your note: the same inline editor, saved through `setNote`. Clearing it removes the note.
- Footer row of text links: "not for me" (open watch/do only, calls `dismiss`), then "delete" (`--alert`). Delete asks for confirmation, calls `removeItem` and goes to `/app`.

**States**
- Loading: just the back chevron.
- Error: "Can't load this save right now." + "Try again".
- 404: `Empty` with "not here" and "Back to Today".
- Reading: the scrambling "reading…" line in place of the action.
- Failed: "couldn't read this one" (`--alert`).

**Motion:** scramble-in while reading; NumberFlow on the day count. Nothing else.

**Components:** `Empty`, `UsefulPrompt`, `DOOR_LABEL`, `scramble-in`, `NumberFlow`, Heroicons.

---

## 8 · Settings — `/app/settings`

```
+------------------------------------------+
|  Settings                            14  |     Streak — a number, static
|  you@example.com                 streak  |
|                                          |
|  NAME                                    |
|  [ Victor                              ] |     saves on blur / enter
|                                          |
|  WHAT YOU SAVE                           |
|  [ Pick 3 to 5. They decide what Today ] |
|  [ (career) (study)  money  fitness …  ] |     paper fill = picked
|                                          |
|  SHORTCUT                                |
|  [ Capture token   New Shortcut token  ] |     → warning → token once
|                                          |
|  DEADLINE ALERTS                         |
|  [ Alert me before deadlines       [x] ] |
|  [ Only deadlines … Home Screen.       ] |
|                                          |
|  Sign out                                |     text links
|  Delete account                          |     --alert
+------------------------------------------+
```

**No primary action.** Every control is a field, a toggle or a text link.
Rotating the token and deleting the account each confirm inline — never a
modal.

- **Name** — `updateMe({ name })` on blur or Enter. Empty saves as null.
- **Interests** — the 10 `INTERESTS`, 3–5 picked. At 5, unpicked chips
  disable; at 3, picked ones do. Each tap saves (`updateMe({ interests })`),
  optimistic, reverted on failure. They drive ranking on Today.
- **Streak** — `Streak` from `me().streak`. A number. No flame, no ring.
- **Shortcut token** — "New Shortcut token" → a warning that the current
  Shortcut stops working → "Make a new token" calls `rotateCaptureToken()`.
  The token shows **once**, selectable, with Copy. "Done" hides it for good;
  seeing it again means rotating again. On failure the old token still works,
  and the screen says so.
- **Deadline alerts** — a real checkbox. On → `enablePush()` (from the tap,
  never on load); `false` means denied or unsupported, and a line explains the
  iOS Home Screen requirement. Off → `disablePush()`. Initial state from
  `pushEnabled()`. Deadlines only — product.md "Notifications".
- **Sign out** — `signOut()`, then a hard navigation to `/`, which drops the
  in-memory store.
- **Delete account** — `--alert` text link → explicit confirm → "Delete
  everything" calls `deleteAccount()`, then `/`.

### States

| State | Shows |
|---|---|
| Loading | nothing — the layout has just answered `me()`, so it is a blink |
| Load error | one muted line + "Try again" text link |
| Save error | one `--alert` line under the header naming what failed |

**Components:** `Streak`. **Motion:** none — nothing here maps to a meaning in
`docs/motion.md`. No voice settings: voice is gone from v1.

---

## Not building

Written down so they stay dead: a calendar screen · a notifications tab · a
chat tab before phase 2 · a carousel anywhere · a light theme · a folder tree ·
streak confetti, flames, badges or rings · a marketing site.
