# Design system

Decided 2026-09-05. Supersedes the blue palette in `docs/archive/prd-v1-2026-09-04.md`.

**The feel:** a quiet, slightly serious instrument. Vintage poster, hand-painted
sign, editorial print. Not a friendly consumer app, not a SaaS dashboard.
Acid yellow on black, one heavy display face, generous space, almost no chrome.

---

## Palette

Noor is **dark-first**. There is no light theme in v1.

**The one exception: the citron field.** A screen may invert entirely — citron
background, ink type — and Welcome does. It is not a light theme; it is the
accent taken full-bleed, and it stays rare. At the time of writing exactly one
screen uses it, and a second would dilute it.

| Token | Hex | Use |
|---|---|---|
| `--ink` | `#0B0B0B` | page background |
| `--raised` | `#141414` | cards, input wells, sheets |
| `--line` | `#242424` | dividers, hairline borders |
| `--muted` | `#8C8C82` | secondary text, labels, timestamps |
| `--paper` | `#F2F2EC` | primary text |
| `--citron` | `#FAFC9C` | **the accent** |
| `--citron-dim` | `#C7C97A` | citron pressed / hover |
| `--alert` | `#E8674A` | failure, destructive only |

`--paper` is warm off-white, not `#FFFFFF`. Pure white next to acid yellow reads
cold and slightly blue. This is deliberate — do not "fix" it.

### The contrast rule

`#FAFC9C` has a relative luminance of **0.923**. That produces:

| Pairing | Ratio | Verdict |
|---|---|---|
| citron on `--ink` | **19.5 : 1** | excellent |
| `--ink` on citron | **19.5 : 1** | excellent — this is the filled button |
| citron on white | **1.08 : 1** | invisible. never. |
| citron on `--raised` | ~18 : 1 | fine |

So: **yellow glows on black, or black sits on yellow.** There is no third option.

### Where the accent is allowed

Citron is scarce on purpose. It appears only when Noor has found something that
matters to the user. In practice that means:

- the wordmark
- the highlighter sweep over an extracted date or key phrase
- the countdown number when a deadline is close
- the single primary button on a screen

If citron appears anywhere else, the screen is wrong. A yellow that is everywhere
stops meaning anything.

---

## Type

**Shrikhand** (display) + **Inter** (everything else). Both on Google Fonts,
loaded through `next/font/google`.

### Shrikhand constraints — read before using it

- One weight (400). No italic. No bold. Faking bold with `font-weight` will
  synthesise and look broken.
- It is a display face with heavy strokes and lowercase descender flourishes.
  Below ~32px the counters fill in and it turns to mud.
- It is not all-caps friendly. Set it lowercase.
- Long lines are unreadable. Maximum ~5 words.

**Shrikhand is allowed on:** the wordmark, screen titles, hero numbers, the
onboarding "noor". Nothing else.

### Scale

| Role | Face | Size | Tracking | Leading |
|---|---|---|---|---|
| `display-xl` | Shrikhand | clamp(72px, 18vw, 180px) | `-0.02em` | 0.85 |
| `display` | Shrikhand | clamp(40px, 8vw, 72px) | `-0.01em` | 0.95 |
| `title` | Shrikhand | 32px | `0` | 1.05 |
| `lead` | Inter 400 | 22–28px | `-0.01em` | 1.4 |
| `body` | Inter 400 | 16px | `0` | 1.6 |
| `label` | Inter 500 | 13px | `0.08em` uppercase | 1.2 |
| `mono-ish` | Inter 400 tabular | 14px | `0.02em` | 1.4 |

Scrambling text and countdowns must use `font-variant-numeric: tabular-nums` and
a fixed character width, or the layout will jitter while the animation runs.
This is the single most common way these effects look cheap.

---

## Buttons

**One class, `.btn-pill` in `app/globals.css`. Every button uses it.**

Its padding is in `em`, not `px` — `0.55em` block, `1.4em` inline — so the
button-to-label ratio is defined once and survives any font-size. Call sites set
only colour and size: `btn-pill w-full bg-citron text-[20px] text-ink`.

Never hand-write padding on a button. That is how two stacked buttons end up
different heights, which reads as a bug rather than a hierarchy — if two buttons
sit together, give them the same text size.

`.btn-pill` also owns weight, tracking, the `scale(0.98)` press, and the disabled
state, so behaviour cannot drift between screens.

---

## Space and shape

- Spacing scale: `4 · 8 · 12 · 16 · 24 · 32 · 48 · 64 · 96`. Nothing between.
- Radius: `--r-sm 8px`, `--r-md 14px`, `--r-lg 22px`, `--r-pill 999px`.
  Buttons are pills. Cards are `--r-md`.
- **No shadows.** Separation comes from `--raised` against `--ink`, and from
  space. A shadow on a black surface is a smudge.
- **No borders by default.** `--line` is for genuine dividers only.
- Content column maxes at `640px`. Noor is read, not scanned.

---

## Icons

Heroicons, `@heroicons/react/24/outline` — 1.5px stroke, which reads classic
against the heavy display face. Solid variants only inside filled buttons.
Icons are `--muted` unless they are the primary action.

---

## Things that are wrong for this product

Written down so they do not creep back in:

- gradient hero backgrounds
- glassmorphism / frosted cards
- purple-to-blue anything
- rounded-2xl card grids with drop shadows
- emoji in the interface
- a light theme
- more than one yellow element on a screen
