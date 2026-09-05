# Motion language

**The rule: an animation fires only when it carries one of the meanings below.**
If a proposed animation does not map to a row in this table, the element does not
animate. This is the guardrail that keeps Noor from looking like every other
motion-heavy template.

---

## The vocabulary

| Animation | Component | Means | Never used for |
|---|---|---|---|
| **typewriter** | `@fancy/typewriter` | noor is **speaking** | body text, labels, anything not spoken |
| **scramble-in** | `@fancy/scramble-in` | noor is **thinking / resolving** | text that simply arrives |
| **highlighter** | `@fancy/text-highlighter` | noor **found the thing that matters** | general emphasis |
| **number-flow** | `@number-flow/react` | **time** until it matters | any other number |
| **text-rotate** | `@fancy/text-rotate` | **possibility** — examples, options | headlines, results |
| **scramble-hover** | `@fancy/scramble-hover` | this is **touchable** | non-interactive text |
| **media-between-text** | `@fancy/media-between-text` | the source **opening up** inside its own title | decoration |
| **marquee-svg-path** | `@fancy/marquee-along-svg-path` | the **scatter** — where things get lost today | any in-app surface |
| **edge-blur** | cult-ui `EdgeBlur` | content **continues** past the frame | framing a static screen |

Two scrambles exist and they are different jobs:
`scramble-in` is **arrival**, `scramble-hover` is **interaction**. Never swap them.

---

## Timing

One easing for everything that is not a spring:
`cubic-bezier(0.16, 1, 0.3, 1)` — fast out, long settle. Reads confident.

| Thing | Duration |
|---|---|
| micro (hover, press, focus) | 120ms |
| element enter / exit | 260ms |
| scramble resolve | 50ms per tick, 8 scrambled chars ahead |
| typewriter | speed 45, **synced to speech — see below** |
| highlighter sweep | spring, `duration: 1, bounce: 0` |
| number-flow | default `spinTiming`, do not tune until it looks wrong |

---

## The speech-sync rule

When Noor speaks, the typewriter text must land **with the voice, not ahead of
it.** Cartesia streams audio and we drive the typewriter from that stream rather
than from a fixed `speed`.

If the text finishes before the audio, the whole thing reads as a fake — a
canned animation with a voice bolted on. This one detail is the difference
between "it is talking to me" and "it is playing me a cutscene."

If audio fails or is declined, the typewriter falls back to `speed: 45` and the
flow continues in text. Voice is an enhancement, never a requirement.

---

## The one sequence that matters

The onboarding extraction moment. Order is fixed, beats are load-bearing:

1. The user's own sentence sits still. **400ms of nothing.**
2. `scramble-in` runs across it — noor thinking.
3. The highlighter sweeps the extracted phrase in citron.
4. `NumberFlow` spins the day count up from 0.
5. Noor speaks the confirmation.

The pause in step 1 is not dead time. It is the beat that makes step 2 read as
thought rather than as a loading spinner. Do not remove it.

---

## Non-negotiables

- **`prefers-reduced-motion` is honoured everywhere.** NumberFlow does this by
  default. For the rest: no scramble, no typewriter, no marquee — text simply
  appears, highlights are static fills. The product must be fully usable and
  still feel intentional with all motion off.
- **Nothing loops in the app.** Marquees and rotating text belong to Welcome
  only. Perpetual motion inside a tool you use daily becomes noise by day three.
- **Scrambling text must not reflow.** Tabular numerals, fixed width, or the
  layout jitters and the effect looks cheap.
- **One animated element per screen at a time.** Two things resolving at once
  reads as a page that has not finished loading.
