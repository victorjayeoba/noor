# Copy

**v2 · 2026-10-07** — rewritten for `docs/product.md`. Every word in the
product lives here. If a string is in the app, it is in this file.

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

---

## Wordmark and taglines

**Wordmark:** `noor` — lowercase, display face, citron.

| Slot | Line |
|---|---|
| Primary tagline | **Stop forgetting what you save.** |
| The thesis | **saved is not the same as remembered.** |

The door labels, everywhere: `to watch` · `to do` · `saved` (watch · do · know).

---

## Welcome

| Slot | Copy |
|---|---|
| Kicker | `Welcome to` |
| Wordmark | `noor` |
| Tagline | `Stop forgetting what you save.` |
| Primary | `Get Started` |

The image does the arguing. No other words on this screen.

## Auth — `/join`

Google sits **above** email. Most people take it; burying it wastes their time.

| Slot | Copy |
|---|---|
| Google button | `Continue with Google` |
| Google, busy | `Opening…` |
| Divider | `or` |
| Email placeholder | `Email` |
| Password placeholder | `Password` |
| Reveal toggle (aria) | `Show password` / `Hide password` |
| Sign-up button | `Create Account` |
| Sign-in button | `Sign In` |
| Submitting | `Opening…` |
| Toggle to sign-in | `Already have one?  Sign in` |
| Toggle to sign-up | `New here?  Create account` |
| Forgot link (sign-in only) | `Forgot password?` |
| Empty email | `Enter your email.` |
| Malformed email | `That doesn't look like an email.` |
| Short password (sign-up) | `8 characters, minimum.` |
| Long password (sign-up) | `200 characters, maximum.` |
| Empty password (sign-in) | `Enter your password.` |
| Wrong credentials (any login failure) | `That pair doesn't match.` |
| Email taken (from the API) | `An account with that email exists.` |
| Network failure | `Couldn't reach noor. Try again.` |
| `?error=google` | `Google sign-in didn't go through. Try again.` |

### Forgot (same screen)

| Slot | Copy |
|---|---|
| Instruction | `Enter your email and a reset link will follow.` |
| Button | `Send Link` · sending: `Sending…` |
| Confirmation (always) | `If that email has an account, a reset link is on its way.` |
| Toggle back | `Remembered it?  Sign in` |

## Reset — `/reset`

| Slot | Copy |
|---|---|
| Field placeholder | `New password` |
| Button | `Set Password` · saving: `Saving…` |
| Too short / too long | `8 characters, minimum.` · `200 characters, maximum.` |
| Network failure | `Couldn't reach noor. Try again.` |
| Expired / missing / used link | `That link has expired.` + link `Get a new one` (→ `/join?mode=forgot`) |

## Interests

| Slot | Copy |
|---|---|
| Title | `what do you save?` |
| Lead | `Pick 3 to 5. I'll put these first when I decide what matters today.` |
| Chips | the `INTERESTS` values, lowercase as stored |
| Hint, under 3 | `Pick {n} more.` |
| Hint, 3–4 | `{n} picked.` |
| Hint, at 5 | `That's five — the most.` |
| Button | `Continue` · saving: `Saving…` |
| Error | `Couldn't reach noor. Try again.` |
| Unreachable | `Can't reach Noor right now.` · link `Try again` |

## First save

### 1 · key
| Slot | Copy |
|---|---|
| Title | `first, your key` |
| Lead | `You'll save posts from the share sheet, with a Shortcut. The Shortcut needs a key so I know the posts are yours. Copy it now — the Shortcut asks for it the moment you add it.` |
| Button, before | `Show My Key` · busy: `Opening…` |
| Once-only note | `I show this once. Showing it again makes a new key, and a Shortcut with the old one stops working.` |
| Button, after | `Copy Key` |
| Copy failed | `Couldn't copy. Press and hold the key to copy it.` · button `I've Copied It` |
| Error | `Couldn't reach noor. Try again.` |

### 2 · install
| Slot | Copy |
|---|---|
| Title | `add the shortcut` |
| Lead | `It opens in the Shortcuts app. Come back here when it's added.` |
| Step 1 | `Tap Add Shortcut.` |
| Step 2 | `When it asks for your key, paste it. Then tap Done.` |
| Link | `Copy the key again` · after: `Key copied.` |
| Button | `Install the Shortcut` → then `I've Added It` |
| Shortcut Import Question (in the Shortcut) | `Paste your Noor key` |

### 3 · test
| Slot | Copy |
|---|---|
| Title | `test it now` |
| Lead | `Share one post to me. I'll show you what I make of it.` |
| Step 1 | `In Instagram, TikTok or X, tap Share, then Save to Noor.` |
| Step 2 | `Come back here. It shows up on its own.` |
| Waiting button (disabled) | `Waiting for your post…` |
| Skip link | `Skip for now` |
| After 90s | `Nothing yet. If the Shortcut said it didn't save, the key may not have pasted in full.` · link `Get a new key` |
| Arrived — title | `it works` |
| Arrived — reading | `Got it. Reading it now.` |
| Arrived — has an action | `Here's what I'd do with that.` |
| Arrived — no action | `Nothing to do with that one. I'll keep it for you.` |
| Arrived — read failed | `It arrived — I couldn't read that one, but your Shortcut works.` |
| Button | `Continue` |

### 4 · alerts
| Slot | Copy |
|---|---|
| Title | `turn on alerts` |
| Lead, push available | `I only alert you when a deadline is close. Nothing else, ever.` |
| Lead, iOS before Home Screen | `I only alert you when a deadline is close. On iPhone that works once Noor is on your Home Screen: tap Share, then Add to Home Screen. Open Noor from there and turn alerts on in Settings.` |
| Button | `Allow Deadline Alerts` · skip link `Not now` |
| Result, on | `Alerts are on.` |
| Result, off | `Alerts are off. You can turn them on in Settings.` |
| Finish button | `Done` · busy: `Opening…` |
| Error | `Couldn't reach noor. Try again.` |

---

## Today

| Where | Copy |
|---|---|
| Title | today |
| Streak label | streak |
| Tick (watch / do) | watched it · did it |
| Dismiss | not for me |
| After a tick | was it useful? · yes · no · skip |
| Empty — title | nothing owed |
| Empty — line | Everything here is done, dismissed or just worth knowing. That's the goal. |
| Save box placeholder | paste a link or a note |
| Save button | save |
| Saved | Saved. If it asks something of you, it shows up here. open |
| Save failed | Didn't save. It's still in the box — try again. |
| Load failed | Can't load Today right now. · Try again |
| Action failed | That didn't go through. · Reload |

## Item

| Where | Copy |
|---|---|
| Door labels | to watch · to do · saved |
| Action label | the action · tap to edit |
| Action placeholder | what's the one thing to do? |
| Reading | reading… |
| Failed read | couldn't read this one |
| Deadline | closes {date} · in {n} days / today / tomorrow / closed |
| Date source | "{dateLabel}" |
| Source link | confirmed at {host} |
| Requirements label | you'll need |
| Tick (watch / do) | watched it · did it |
| Done | done · {date} |
| Dismissed | not for you · off Today |
| After a tick | was it useful? · yes · no · skip |
| Know → do | actually, remind me |
| Remind prompt | what's the one thing to do? · remind me · cancel |
| Caption label | caption |
| Original link | open the original on {source} |
| Note label / placeholder | your note · add a note |
| Dismiss | not for me |
| Delete | delete |
| Delete confirm | Delete this save? This can't be undone. |
| Load failed | Can't load this save right now. · Try again |
| 404 — title | not here |
| 404 — line | This save doesn't exist, or it was deleted. |
| 404 — action | Back to Today |
| Date — none set | set a date |
| Date — set | change · remove date |
| Date editor | save · cancel |

---

## Bookmarks

| Slot | Copy |
|---|---|
| Title | `Bookmarks` |
| Search placeholder | `Search what you've saved` |
| Filters | `all` · `deadlines` · `to do` · `to watch` · `saved` |
| Know-row link | `actually, remind me` |
| Remind prompt | `What should you do with it?` |
| Remind placeholder | `e.g. Cook this on Sunday` |
| Remind submit / cancel | `Remind me` · `Cancel` |
| Empty, all | `Nothing saved yet.` / `Share a post to Noor and it lands here.` |
| Empty, filter | `Nothing here.` / `Nothing saved fits this filter yet.` |
| No results | `No match.` / `Nothing you've saved mentions “{q}”.` |
| Error | `Can't reach Noor right now.` · `Try again` |

## Settings

| Slot | Copy |
|---|---|
| Title | `Settings` |
| Streak label | `streak` |
| Section labels | `NAME` · `WHAT YOU SAVE` · `SHORTCUT` · `DEADLINE ALERTS` |
| Name placeholder | `Your name` |
| Interests line | `Pick 3 to 5. They decide what Today shows first.` |
| Token row | `Capture token` · `New Shortcut token` |
| Token warning | `Your current Shortcut stops working the moment you do this, until you paste the new token into it.` |
| Token confirm / cancel | `Make a new token` · `Cancel` |
| Token reveal | `Paste this into the Save to Noor Shortcut. It is shown once.` |
| Token actions | `Copy` → `Copied` · `Done` |
| Alerts toggle | `Alert me before deadlines` |
| Alerts explainer | `Only deadlines — a week before, the day before, and the day. Never recommendations. On iPhone, this needs Noor on your Home Screen: Share, then Add to Home Screen.` |
| Alerts refused | `Notifications are off for Noor on this device. On iPhone, add Noor to your Home Screen first, then try again.` |
| Alerts failed | `Couldn't change notifications. Try again.` |
| Sign out | `Sign out` |
| Delete link | `Delete account` |
| Delete confirm | `This deletes your account and everything you've saved. It can't be undone.` |
| Delete confirm actions | `Delete everything` · `Cancel` |
| Load error | `Can't load your settings.` · `Try again` |
| Save errors | `Couldn't save your name. Try again.` · `Couldn't save your interests. Try again.` · `Couldn't make a new token. Your old one still works.` · `Couldn't delete your account. Nothing was removed.` |

---

## Notifications

Push only, deadlines only. Sent by `server/src/clock.ts` — if the wording here
changes, change it there too. Title is the item's `{title}`; the body is the
line below followed by the item's `{action}`.

| When | Body starts with |
|---|---|
| on the day (or past) | `Closes today.` |
| 1 day before | `Closes tomorrow.` |
| 7 days before | `Closes in a week.` |
| any other gap | `Closes in {n} days.` |
