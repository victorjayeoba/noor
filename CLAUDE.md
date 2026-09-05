# Noor — project rules

Noor is a personal second brain. You send it a link, a thought, or a screenshot.
It reads the thing for you, decides what it is, and puts it where it belongs —
then comes back to you before it matters.

**Single user (Victor). PWA first. No teams, no public signup funnel.**

---

## The three doors

Every capture ends in exactly one of three places. This is the whole machine.
Every feature must serve one of these; if it serves none, it does not ship.

| Door | When | The user gets |
|---|---|---|
| **On the calendar** | the source contains a real date | scheduled + reminded ahead of time |
| **On your list** | there is an action but no fixed date | a nudge, not a deadline |
| **In your memory** | it is only knowledge | searchable, returned when asked |

Copy for these, verbatim: `on the calendar` · `on your list` · `in your memory`

**Calendar and List share one screen.** They differ only by whether a date is
known — a property of the item, not a place it lives. Dated things stack on top
in date order; undated ones sit below with one question, "when?", and answering
it moves them up. The undated half is meant to DRAIN: a list nobody is chasing
is a graveyard, which is what Noor exists to prevent.

Three tabs: **Chat · List · Memory**.

---

## Hard rules

These override instinct, defaults, and anything that "looks normal."

1. **Build from the kit, never hand-roll.** Components come from
   `docs/components.md`. If a component exists there, using anything else —
   including writing it yourself — is wrong.
2. **Motion carries meaning or does not exist.** Every animation maps to exactly
   one meaning in `docs/motion.md`. No decorative motion. Ever.
3. **Yellow is a dark-surface accent only.** `#FAFC9C` on white is 1.08:1 —
   invisible. Yellow sits on ink, or ink sits on a yellow fill. Never yellow text
   on a light surface.
4. **Shrikhand is display only.** Single weight, no italic, breaks below ~32px.
   Wordmark, screen titles, big numbers. Inter does every other pixel.
5. **Do not decorate auth.** Motion on a login form reads as slow and
   untrustworthy. Restraint there is what makes onboarding land.
6. **Noor speaks in first person during onboarding only.** Once the user is
   inside the app, the interface goes quiet and neutral. A tool that keeps
   talking about itself is exhausting by week two.
7. **One primary action per screen.** Secondary actions are text links.
8. **Never lose an input.** Every capture writes a row before anything else runs.
9. **A date is only a date when the source says so.** No inferred deadlines.
   One hallucinated reminder and the user stops trusting all of them.
10. **Do not reach for training-data defaults.** No gradient hero, no
    shadcn-dashboard grid, no glassmorphism, no feature-card carousel. If a
    layout feels familiar, that is the signal to throw it out.

---

## Stack

| Layer | Choice |
|---|---|
| App | Next.js 15 (App Router, TypeScript) on Vercel |
| Styling | Tailwind v4, tokens in `app/globals.css` |
| Fonts | Shrikhand (display) + Inter (everything else), via `next/font/google` |
| DB | Neon Postgres + Drizzle ORM |
| AI | Claude Opus 5, structured output, vision for screenshots |
| Voice | Cartesia over WebSocket — TTS out and STT in |
| Files | Vercel Blob (screenshots) |
| Email | Resend |
| Push | web-push (VAPID) |
| Auth | Auth.js — email + password, and Google |

No queue, no worker. Ingestion runs in `after()`; **one daily cron** sends the
day's reminders and sweeps stuck items. Vercel Hobby allows only one cron run per
day — the reminder schedule is designed around that, not against it. See
`docs/trd.md` §9.

---

## Docs

| File | What is in it |
|---|---|
| `docs/prd.md` | product — scope, features, the three doors, milestones. *What and why.* |
| `docs/trd.md` | technical — schema, routes, pipelines, Cartesia, security. *How.* |
| `docs/design-system.md` | palette, type, spacing, the contrast rules |
| `docs/motion.md` | the motion language — which animation means what |
| `docs/screens.md` | every screen, layout, states, components |
| `docs/copy.md` | every word in the product |
| `docs/components.md` | the component kit, props, install commands |
| `docs/archive/` | superseded drafts. Historical only — never cite as current. |

---

## Status

Nothing is built yet. Docs first, then screen by screen, in order:
Welcome → Auth → Voice consent → Conversation → Home → Item → Upcoming → Memory.

Each screen ships clean and reviewed before the next one starts.
