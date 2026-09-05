# Component kit

**Rule: if a component is in this file, do not write your own.** Install it,
restyle it to `docs/design-system.md`, move on.

All prop tables verified from source/docs on 2026-09-05.

---

## fancycomponents.dev

Install: `pnpm dlx shadcn add @fancy/<name>`
Requires: `motion` (Framer Motion v11+), shadcn initialised.

### `typewriter` — noor speaking
`text` (string | string[]) · `speed` 50 · `deleteSpeed` 30 · `waitTime` 2000 ·
`initialDelay` 0 · `loop` true · `showCursor` true · `cursorChar` "|" ·
`hideCursorOnType` false · `cursorClassName` "ml-1" · `cursorAnimationVariants` · `as` "div"

> For Noor: `loop={false}`, drive from the Cartesia audio stream, not `speed`.

### `scramble-in` — noor thinking
`text` · `scrambleSpeed` 50 · `scrambledLetterCount` 8 · `autoStart` true ·
`characters` · `scrambledClassName` · `onStart` · `onComplete`
Ref: `start()` `reset()`

### `scramble-hover` — this is touchable
`text` · `scrambleSpeed` 50 · `maxIterations` 10 · `sequential` false ·
`revealDirection` "start"|"end"|"center" · `useOriginalCharsOnly` true ·
`characters` · `scrambledClassName`

### `text-highlighter` — noor found it
`children` · `highlightColor` · `direction` "ltr"|"rtl"|"ttb"|"btt" ·
`triggerType` "auto"|"hover"|"ref"|"inView" (default inView) ·
`transition` (spring, duration 1, bounce 0) · `useInViewOptions` {once:true, amount:0.5} · `as` "span"

> For Noor: `highlightColor="#FAFC9C"`, and the text inside flips to `--ink`.

### `text-rotate` — possibility
`texts[]` · `rotationInterval` 2000 · `splitBy` "words"|"characters"|"lines" ·
`staggerDuration` 0 · `staggerFrom` "first"|"last"|"center"|"random"|number ·
`auto` true · `loop` true · `initial`/`animate`/`exit` ·
`transition` (spring, damping 25, stiffness 300) · `onNext` ·
`mainClassName`/`splitLevelClassName`/`elementLevelClassName` · `as` "p"
Ref: `next()` `previous()` `jumpTo(i)` `reset()`

> Pattern for Welcome: static prefix "no more" + `TextRotate` on the changing
> word only. Do not rotate the whole sentence.

### `media-between-text` — the source opening up
`firstText` · `secondText` · `mediaUrl` · `mediaType` "image"|"video" ·
`triggerType` "hover"|"ref"|"inView" · `fallbackUrl` · `autoPlay`/`loop`/`muted`/`playsInline` ·
`alt` · `leftTextClassName`/`rightTextClassName`/`mediaContainerClassName` ·
`containerRef` · `useInViewOptionsProp` · `animationVariants` · `as` "p"

### `marquee-along-svg-path` — the scatter
`path` (SVG d) · `children` · `viewBox` "0 0 100 100" · `preserveAspectRatio` ·
`width`/`height` "100%" · `baseVelocity` 5 · `direction` "normal"|"reverse" ·
`easing` · `repeat` 3 · `showPath` false · `pathId` ·
`slowdownOnHover` false · `slowDownFactor` 0.3 · `slowDownSpringConfig` ·
`useScrollVelocity` · `scrollAwareDirection` · `scrollSpringConfig` · `scrollContainer` ·
`draggable` · `dragSensitivity` 0.2 · `dragVelocityDecay` 0.96 · `dragAwareDirection` ·
`grabCursor` · `enableRollingZIndex` true · `zIndexBase` 1 · `zIndexRange` 10 ·
`cssVariableInterpolation[]` · `responsive` false

### `box-carousel` — **not used in Noor**
Listed only so nobody re-proposes it. A second brain has no carousel.

---

## NumberFlow — time

`npm i @number-flow/react` · dependency-free · honours `prefers-reduced-motion`.

`<NumberFlow value format={Intl.NumberFormatOptions} locales prefix suffix
  trend isolate animated digits plugins willChange
  transformTiming spinTiming opacityTiming
  onAnimationsStart onAnimationsFinish />`

Companions: `<NumberFlowGroup>` syncs several instances · `useCanAnimate()`.

---

## cult-ui

The site returns **429 to all automated requests**. Pull source from
`github.com/nolly-studio/cult-ui` → `apps/www/registry/default/ui/`.

### `EdgeBlur` — content continues past the frame
Props: `position` "top"|"bottom" (default bottom) · `height` 75.
Zero dependencies — stacks five `backdropFilter` layers (1/2/3/6/12px) behind a
linear-gradient mask. ~30 lines. Also exports `TopBlur` / `BottomBlur`.

### `BorderBeamButton`
Wraps shadcn `Button` in a beam that travels the border.
Requires npm `border-beam` + shadcn Button + `cn`.
Props: all `Button` props, plus `beamSize` "sm" · `colorVariant` · `theme` "auto" ·
`staticColors` · `duration` · `active` · `borderRadius` · `brightness` ·
`saturation` · `hueRange` · `strength` · `onActivate`/`onDeactivate` ·
`borderBeamClassName` · `borderBeamStyle`. Also `BorderBeamIconButton`.

### `BgAnimateButton`
Conic-gradient blob spinning behind a button.
Deps: `@radix-ui/react-slot`, `class-variance-authority`, `cn`.
Props: `gradient` sunrise|ocean|candy|forest|sunset|nebula|default ·
`animation` spin|spin-slow|spin-fast|pulse · `rounded` full|xs|sm|base|xl|2xl|3xl ·
`shadow` flat|soft|base|deep|deeper · `size` sm|default|lg · `asChild` · `showBackground`

> **Every built-in gradient preset is off-brand.** Pass a custom conic gradient
> in citron and ink. Never ship `forest` or `nebula`.

---

## Heroicons

`npm i @heroicons/react` — 316 icons, MIT.
Four variants, separate import paths:
`@heroicons/react/24/outline` (1.5px stroke — **the default for Noor**) ·
`/24/solid` · `/20/solid` (mini) · `/16/solid` (micro).
Names are UpperCamelCase with an `Icon` suffix:
`import { BeakerIcon } from '@heroicons/react/24/outline'`

---

## Who uses what

| Screen | Components |
|---|---|
| Welcome | `marquee-along-svg-path` ×2, `text-rotate`, `EdgeBlur`, `BgAnimateButton` (custom gradient) |
| Auth | none — deliberately |
| Voice consent | `typewriter` |
| Conversation | `typewriter`, `scramble-in`, `text-highlighter`, `NumberFlow` |
| Home | `scramble-in`, `NumberFlow`, `EdgeBlur` |
| Item | `media-between-text`, `text-highlighter` |
| Upcoming | `NumberFlow` |
| Memory / Ask | `typewriter`, `scramble-hover` |
