# Soft dark redesign: design spec

**Date:** 2026-10-25 · **Status:** awaiting review · **Scope:** frontend only

## Why

The current look is not working. Pure black (`#0b0b0b`) next to stark white
reads harsh, and the neutral greys look washed out. The welcome screen's fading
grid of grey icons reads like a broken loading state, not an invitation. The
chunky rounded display font (Fredoka) fights the calm the product needs.

The reference is ChatGPT's dark mode: nothing pitch black, nothing stark white,
one font, soft rounded surfaces with no outlines. Calm and confident.

## Decisions (made with the owner, 2026-10-25)

| Question | Decision |
|---|---|
| Welcome direction | **Show the product**: a saved reel turning into one Today card |
| Palette | **Soft dark, like ChatGPT**: charcoal page, lighter cards, soft white text |
| Type | **Inter only**, including the "noor" wordmark |
| Depth | **Restyle every screen, rebuild Welcome.** Other layouts do not move |

Unchanged: black and white only (rule 3), `alert` red is still the one colour,
one primary action per screen (rule 7), motion only where it carries meaning
(rule 2).

---

## 1 · Palette

Token **names stay**; only values change. Every screen already reads these
tokens, so one edit to `frontend/app/globals.css` reaches the whole app.

| Token | Was | Becomes | Role |
|---|---|---|---|
| `--color-ink` | `#0b0b0b` | **`#212121`** | the page |
| `--color-raised` | `#141414` | **`#2f2f2f`** | cards, inputs, the save box, sheets |
| `--color-line` | `#242424` | **`#3a3a3a`** | dividers only. Cards no longer have outlines |
| `--color-paper` | `#f5f5f5` | **`#ececec`** | primary text |
| `--color-muted` | `#8a8a8a` | **`#9b9b9b`** | labels, dates, secondary text |
| `--color-chalk` | `#ffffff` | `#ffffff` | primary button fill; the one urgent card |
| `--color-chalk-dim` | `#bdbdbd` | **`#d9d9d9`** | chalk pressed / hover |
| `--color-on-chalk` | `#0b0b0b` | **`#0d0d0d`** | text on chalk |
| `--color-on-chalk-mute` | `#6b6b6b` | `#6b6b6b` | secondary text on chalk |
| `--color-alert` | `#e8674a` | unchanged | failure and destructive actions only |

**Contrast** (WCAG relative luminance):

| Pairing | Ratio | Verdict |
|---|---|---|
| `paper` on `ink` | ~13.5 : 1 | excellent |
| `muted` on `ink` | ~5.8 : 1 | passes AA for body text |
| `muted` on `raised` | ~4.8 : 1 | passes AA for body text |
| `on-chalk` on `chalk` | ~19.8 : 1 | the primary button |

**The urgent card stays.** The closest deadline on Today is still a chalk card
with ink text, at most one per screen. On charcoal it reads as emphasis, not
glare.

**Hard-coded colours** move to the new page colour: `themeColor` in
`app/layout.tsx` and `background_color` / `theme_color` in `app/manifest.ts`
become `#212121`. The app icons keep their own black background; they are
images, not UI.

## 2 · Shape

| Element | Radius | Notes |
|---|---|---|
| Cards (ItemCard, settings groups, deadline box) | 16px | no border, `bg-raised` |
| Inputs, the save box, search | 12px | no ring at rest; a 1px `line` ring on focus |
| Buttons | pill (999px) | unchanged `.btn-pill` |
| Thumbnails | 10px | |

The radius tokens in `globals.css` become `--radius-sm: 10px`,
`--radius-md: 12px`, `--radius-lg: 16px`. Cards that use `rounded-sm` or
`rounded-md` move to `rounded-lg`.

**Outlines removed** wherever a surface already separates by colour:

- `components/noor/item-card.tsx`: the outline on secondary pills ("did it" on
  a raised card) becomes a filled `bg-ink` pill, so it reads as a button
  without a border.
- `app/app/settings/page.tsx`: the toggle pill's `border border-line` "off"
  state becomes `bg-raised`.
- `components/noor/auth-field.tsx`: the resting `ring-1` is removed; focus keeps
  a ring.
- The `border-t border-line` divider above "not for me · delete" on the item
  page **stays**. A divider is what `line` is for.

## 3 · Type

**Inter does every pixel.** Fredoka is removed.

- `app/layout.tsx`: the Google Fonts URL drops `family=Fredoka:…`; Inter stays.
- `app/globals.css`: `--font-display` points at Inter, and the
  `.font-display { font-variation-settings… }` block that pinned Fredoka's
  width axis is deleted. The `font-display` class stays in the 12 places it is
  used, so no screen file changes for the font alone.

| Use | Size / weight / tracking |
|---|---|
| Wordmark "noor" | Welcome 44px, auth 34px · 600 · -0.03em · lowercase |
| Screen titles (today, Bookmarks, Settings) | 28px · 600 · -0.02em |
| Onboarding titles | 30px · 600 · -0.02em |
| Streak number | 40px · 600 · tabular figures |
| Card title | 17px · 500 |
| Body | 15–16px · 400 |
| Labels, dates | 13px · 400 · `muted` |

Today's `<h1>` moves from 32px with no weight to 28px semibold, matching
Bookmarks and Settings.

## 4 · Welcome: rebuilt

`frontend/app/page.tsx`. The page is `bg-ink` (no longer the chalk field).

```
  noor                              ← 44px Inter 600, paper
  Save anything. Miss nothing.      ← 17px, muted

  ┌ a saved reel ─────────────────┐  ← raised card, 16px radius
  │ ▢▢  @studio.notes · 0:42       │    thumbnail block + handle + duration
  │     "rent's due on the 1st,    │    the spoken line, in quotes, paper/85
  │      don't forget"             │
  └───────────────────────────────┘
                 ↓                     ← muted arrow icon (heroicons ArrowDown)
  ┌ ItemCard, urgent ─────────────┐  ← the REAL ItemCard component
  │ Pay rent           closes in   │
  │ Pay the landlord   7 days      │
  │ ▢ did it      not for me       │
  └───────────────────────────────┘

  [         Get started         ]   ← chalk pill, the one primary action → /join
        I have an account            ← text link, muted → /join?mode=in
```

**The output card is the real `ItemCard`**, fed a static `ItemDTO`
(door `do`, title "Pay rent", action "Pay the landlord by bank transfer",
`dueAt` = now + 7 days, `status: "ready"`), rendered `urgent`, with no-op
`onTick` / `onDismiss` so the tick and "not for me" show. It sits inside a
wrapper with the native `inert` attribute and `aria-hidden`, so it cannot be
focused, clicked or announced. What the welcome screen shows is exactly what
Today will look like, and it can never drift from it.

**The input card** is plain markup in `page.tsx` (no kit component is a
"source post"): a `bg-raised rounded-lg p-4` block with a 48px `bg-ink`
thumbnail square holding a `PlayIcon`, the handle and duration in `muted`, and
the quote in `paper/85`.

**Copy** (goes into `docs/copy.md`):

| Slot | Text |
|---|---|
| Wordmark | noor |
| Tagline | Save anything. Miss nothing. |
| Input handle | @studio.notes · 0:42 |
| Input quote | "rent's due on the 1st, don't forget" |
| Primary | Get started |
| Secondary | I have an account |

**Motion: none.** It is static in this pass. A later "the reel becomes the
card" transition would carry a meaning (that's what Noor does), but it is out of
scope here.

**Removed with it:**

- `components/noor/welcome-rot.tsx` (the icon grid), deleted.
- The `BorderBeamButton` glow on the button. Decorative motion breaks rule 2.
  `components/ui/border-beam-button.tsx` is deleted and the `border-beam`
  package is removed from `frontend/package.json` (checked: Welcome is its
  only user).
- "Welcome to" and "Stop forgetting what you save." are replaced by the
  tagline.

**Sign-in mode:** `app/join/page.tsx` reads `mode` and accepts only
`"forgot"` today. It also accepts `"in"`, so "I have an account" opens on the
sign-in form:
`useState<Mode>(start === "forgot" ? "forgot" : start === "in" ? "in" : "up")`.

**Layout:** a full-height column. The wordmark and tagline sit at the top
(`pt-16`), the demo is centred in the remaining space, and the buttons are
pinned to the bottom with `pb-[max(2.5rem,env(safe-area-inset-bottom))]`.
It must fit a 390×844 viewport with no scroll; below ~700px tall the input
card's quote clamps to one line.

## 5 · Restyle pass: every other screen

Layouts do not move. Each screen picks up the palette and type automatically,
plus these targeted fixes:

| Screen | File | Change |
|---|---|---|
| Sign in / up / forgot | `app/join/page.tsx` | wordmark per §3; `mode=in` support (§4) |
| Reset | `app/reset/page.tsx` | wordmark per §3 |
| Onboarding: interests | `app/welcome/page.tsx` | title 30px/600. Chips already use `bg-raised` / selected `bg-paper text-ink`, so no change |
| Onboarding: first save | `app/welcome/first-save/page.tsx` | title 30px/600 |
| Today | `app/app/page.tsx` | h1 per §3; save box `rounded-md` (12px) |
| Bookmarks | `app/app/bookmarks/page.tsx` | search well 12px; the "remind me" form's inner input `bg-ink rounded-md` |
| Item | `app/app/items/[id]/page.tsx` | deadline box `rounded-lg`; caption, transcript, note unchanged |
| Settings | `app/app/settings/page.tsx` | groups `rounded-lg`; toggle off state per §2 |
| Empty states | `components/noor/empty.tsx` | title 24px/600 |
| Tab bar | `components/noor/tab-bar.tsx` | already active `paper`, others `muted`; restyles via tokens, no change |
| ItemCard | `components/noor/item-card.tsx` | radius per §2; pill fix per §2; thumbnail 10px |

Anything else that reads a token restyles itself and needs no edit.

## 6 · Docs that change with it

- `CLAUDE.md` rule 4, "Shrikhand is display only…", becomes **"Inter is the
  only typeface.** Weight and size carry hierarchy; there is no display face."
- `docs/design-system.md`: the palette table, contrast table, a new shape table
  and the type section are rewritten to match §1–§3, with a dated note.
- `docs/screens.md` §Welcome is replaced with §4's layout.
- `docs/copy.md` Welcome entries are replaced with §4's copy.
- `docs/motion.md`: no change (it never listed the border-beam glow).

## 7 · Out of scope

- New layouts for any screen other than Welcome.
- A light theme.
- Motion on Welcome.
- The lint errors in `components/fancy/*` (they predate this work).
- New app icons.

## 8 · Verification

1. `npx tsc --noEmit` in `frontend/` passes, and `pnpm build` passes.
2. With the API, worker and dev server running, screenshot at **430×932**:
   Welcome, sign-in, interests, first save, Today (with an urgent card), item,
   item with the transcript open, Bookmarks, Settings. **Each screenshot is
   viewed**, not just taken.
3. The browser console shows no errors on any of those screens.
4. Welcome fits 390×844 with no scroll.
5. "I have an account" opens the sign-in form; "Get started" opens sign-up.
6. Tabbing through Welcome never focuses the demo card (`inert`).
7. `grep -rn "Fredoka\|welcome-rot\|BorderBeam" frontend/app frontend/components`
   returns nothing.
