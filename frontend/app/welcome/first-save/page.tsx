"use client";

import { useEffect, useState, useSyncExternalStore } from "react";
import { useRouter } from "next/navigation";
import { useReducedMotion } from "motion/react";
import Typewriter from "@/components/fancy/text/typewriter";
import { ItemCard } from "@/components/noor/item-card";
import { OnboardingHold, useOnboardingGate } from "@/components/noor/onboarding-gate";
import { SignedOut } from "@/lib/api";
import { rotateCaptureToken, updateMe } from "@/lib/auth";
import { getItem, listItems, refresh, subscribe } from "@/lib/db";
import { enablePush } from "@/lib/push";
import type { ItemDTO } from "@shared/types";

// First save — the funnel's weakest step, designed on purpose (product.md
// "Per-user capture tokens"). Four steps, one primary action each:
//   key → install → test → alerts
// The key comes BEFORE the install: the Shortcut's Import Question asks for it
// the moment it is added, so it has to be on the clipboard already.

// TODO(Victor): the iCloud link from plan Task 15 Step 5. Its Import Question
// should read "Paste your Noor key" so it matches the copy on this screen.
const SHORTCUT_URL = "https://www.icloud.com/shortcuts/TODO";

// TODO(Victor): drop the real screenshots in /public/onboarding/ and set `src`.
// Until then each renders as a labelled placeholder.
const SHOTS = {
  add: { src: null as string | null, alt: "Shortcuts: the Add Shortcut sheet for Save to Noor" },
  paste: { src: null as string | null, alt: "Shortcuts: the question asking for your Noor key" },
  share: { src: null as string | null, alt: "Instagram share sheet with Save to Noor" },
};

/** Nothing landed after this long → show the "check your key" help. */
const PATIENCE_MS = 90_000;
const POLL_MS = 3_000;

type Step = "key" | "install" | "test" | "alerts";
const STEPS: Step[] = ["key", "install", "test", "alerts"];

// The Shortcut is iOS only (iPadOS reports itself as a Mac with touch).
const isIOS = () =>
  /iPhone|iPad|iPod/.test(navigator.userAgent) || (/Macintosh/.test(navigator.userAgent) && navigator.maxTouchPoints > 1);

export default function FirstSave() {
  const router = useRouter();
  const user = useOnboardingGate();
  // Laptop and Android go straight to alerts. Safe on the server: the first render is the hold below either way.
  const [step, setStep] = useState<Step>(() => (typeof navigator !== "undefined" && !isIOS() ? "alerts" : "key"));
  const [token, setToken] = useState<string | null>(null);

  if (user === null || user === "down") return <OnboardingHold down={user === "down"} />;

  const onSignedOut = () => router.replace("/join");

  return (
    <main className="on-dark flex min-h-[100svh] flex-col bg-ink px-6 pb-[max(1.5rem,env(safe-area-inset-bottom))] pt-[max(1.25rem,env(safe-area-inset-top))]">
      <div className="mx-auto flex w-full max-w-[30rem] flex-1 flex-col">
        {/* a multi-step flow with no sense of length is quietly stressful */}
        <div className="flex gap-1.5" aria-label={`Step ${STEPS.indexOf(step) + 1} of ${STEPS.length}`}>
          {STEPS.map((s, i) => (
            <span key={s} className={`h-[3px] flex-1 rounded-full ${i <= STEPS.indexOf(step) ? "bg-paper" : "bg-line"}`} />
          ))}
        </div>

        {step === "key" && (
          <KeyStep token={token} setToken={setToken} onNext={() => setStep("install")} onSignedOut={onSignedOut} />
        )}
        {step === "install" && <InstallStep token={token!} onNext={() => setStep("test")} />}
        {step === "test" && (
          <TestStep
            onNext={() => setStep("alerts")}
            onNewKey={() => {
              setToken(null);
              setStep("key");
            }}
          />
        )}
        {step === "alerts" && <AlertsStep onSignedOut={onSignedOut} onDone={() => router.replace("/app")} />}
      </div>
    </main>
  );
}

// --- pieces -------------------------------------------------------------------

function Title({ children }: { children: string }) {
  return (
    <h1 className="mt-10 font-display text-[30px] font-semibold leading-[1.1] tracking-[-0.02em] text-paper">
      {children}
    </h1>
  );
}

function Lead({ children }: { children: React.ReactNode }) {
  return <p className="mt-3 text-[17px] leading-[1.5] text-muted">{children}</p>;
}

/** Pinned to the bottom of the step: the error line, then the one primary. */
function Foot({ error, children }: { error?: string | null; children: React.ReactNode }) {
  return (
    <div className="mt-auto pt-10">
      {error && <p className="mb-3 text-center text-[14px] text-alert">{error}</p>}
      {children}
    </div>
  );
}

const PRIMARY = "btn-pill min-h-14 w-full bg-chalk text-[20px] text-ink disabled:opacity-35";
const SECONDARY = "mt-5 w-full text-center text-[16px] text-muted underline underline-offset-4";

/** A Shortcuts screenshot beside its instruction. Placeholder until SHOTS has a src. */
function Shot({ n, shot, children }: { n: number; shot: { src: string | null; alt: string }; children: React.ReactNode }) {
  return (
    <li className="flex items-center gap-4">
      <div className="aspect-[9/19.5] w-[76px] shrink-0 overflow-hidden rounded-sm bg-raised">
        {shot.src ? (
          // eslint-disable-next-line @next/next/no-img-element -- static screenshot, fixed size
          <img src={shot.src} alt={shot.alt} className="size-full object-cover" />
        ) : (
          <div role="img" aria-label={shot.alt} className="flex size-full items-center justify-center p-1 text-center text-[10px] leading-tight text-muted">
            screenshot
          </div>
        )}
      </div>
      <p className="text-[16px] leading-[1.5] text-paper">
        <span className="tabular mr-2 text-muted">{n}</span>
        {children}
      </p>
    </li>
  );
}

async function copy(text: string): Promise<boolean> {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    return false;
  }
}

// --- 1 · key ------------------------------------------------------------------

function KeyStep({
  token,
  setToken,
  onNext,
  onSignedOut,
}: {
  token: string | null;
  setToken: (t: string) => void;
  onNext: () => void;
  onSignedOut: () => void;
}) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [copyFailed, setCopyFailed] = useState(false);

  async function reveal() {
    setBusy(true);
    setError(null);
    try {
      setToken((await rotateCaptureToken()).token);
    } catch (e) {
      if (e instanceof SignedOut) return onSignedOut();
      setError("Couldn't reach noor. Try again.");
    }
    setBusy(false);
  }

  async function copyKey() {
    if (await copy(token!)) onNext();
    else setCopyFailed(true);
  }

  return (
    <>
      <Title>first, your key</Title>
      <Lead>
        You&apos;ll save posts from the share sheet, with a Shortcut. The Shortcut needs a key so I know the posts are
        yours. Copy it now — the Shortcut asks for it the moment you add it.
      </Lead>

      {token && (
        <>
          <p className="tabular mt-8 select-all break-all rounded-md bg-raised px-4 py-4 font-mono text-[15px] leading-[1.5] text-paper">
            {token}
          </p>
          <p className="mt-3 text-[14px] leading-[1.5] text-muted">
            I show this once. Showing it again makes a new key, and a Shortcut with the old one stops working.
          </p>
          {copyFailed && (
            <p className="mt-3 text-[14px] text-alert">Couldn&apos;t copy. Press and hold the key to copy it.</p>
          )}
        </>
      )}

      <Foot error={error}>
        {!token ? (
          <button type="button" onClick={reveal} disabled={busy} className={PRIMARY}>
            {busy ? "Opening…" : "Show My Key"}
          </button>
        ) : copyFailed ? (
          <button type="button" onClick={onNext} className={PRIMARY}>
            I&apos;ve Copied It
          </button>
        ) : (
          <button type="button" onClick={copyKey} className={PRIMARY}>
            Copy Key
          </button>
        )}
      </Foot>
    </>
  );
}

// --- 2 · install --------------------------------------------------------------

function InstallStep({ token, onNext }: { token: string; onNext: () => void }) {
  const [opened, setOpened] = useState(false);
  const [copied, setCopied] = useState(false);

  return (
    <>
      <Title>add the shortcut</Title>
      <Lead>It opens in the Shortcuts app. Come back here when it&apos;s added.</Lead>

      <ol className="mt-8 space-y-4">
        <Shot n={1} shot={SHOTS.add}>
          Tap <span className="font-medium">Add Shortcut</span>.
        </Shot>
        <Shot n={2} shot={SHOTS.paste}>
          When it asks for your key, paste it. Then tap <span className="font-medium">Done</span>.
        </Shot>
      </ol>

      <button
        type="button"
        onClick={async () => setCopied(await copy(token))}
        className="mt-6 text-left text-[14px] text-muted underline underline-offset-4"
      >
        {copied ? "Key copied." : "Copy the key again"}
      </button>

      <Foot>
        {opened ? (
          <button type="button" onClick={onNext} className={PRIMARY}>
            I&apos;ve Added It
          </button>
        ) : (
          <a href={SHORTCUT_URL} target="_blank" rel="noreferrer" onClick={() => setOpened(true)} className={PRIMARY}>
            Install the Shortcut
          </a>
        )}
      </Foot>
    </>
  );
}

// --- 3 · test -----------------------------------------------------------------

/**
 * Waits for a row the user did not have when this step opened. Compares ids,
 * not timestamps, so a phone clock that disagrees with the server can't hide it.
 */
function TestStep({ onNext, onNewKey }: { onNext: () => void; onNewKey: () => void }) {
  const reduce = useReducedMotion();
  const rows = useSyncExternalStore(subscribe, () => listItems("all"), () => null);
  const [baseline, setBaseline] = useState<Set<string> | null>(null);
  const [found, setFound] = useState<ItemDTO | null>(null);
  const [patient, setPatient] = useState(true);

  // adjusting state during render — the first list is the baseline, and the
  // first row outside it is the save we were waiting for
  if (rows && !baseline) setBaseline(new Set(rows.map((r) => r.id)));
  const hit = !found && rows && baseline ? rows.find((r) => !baseline.has(r.id)) : undefined;
  if (hit) setFound(hit);

  // once found, read it by id: db.ts keeps polling it until the worker is done
  const live = useSyncExternalStore(subscribe, () => (found ? getItem(found.id) : undefined), () => undefined);
  const item = live ?? found;

  useEffect(() => {
    if (found) return;
    const poll = setInterval(refresh, POLL_MS);
    const help = setTimeout(() => setPatient(false), PATIENCE_MS);
    return () => {
      clearInterval(poll);
      clearTimeout(help);
    };
  }, [found]);

  if (!item)
    return (
      <>
        <Title>test it now</Title>
        <Lead>Share one post to me. I&apos;ll show you what I make of it.</Lead>
        <ol className="mt-8 space-y-4">
          <Shot n={1} shot={SHOTS.share}>
            In Instagram, TikTok or X, tap <span className="font-medium">Share</span>, then{" "}
            <span className="font-medium">Save to Noor</span>.
          </Shot>
          <li className="pl-[92px] text-[16px] leading-[1.5] text-paper">
            <span className="tabular mr-2 text-muted">2</span>Come back here. It shows up on its own.
          </li>
        </ol>

        {!patient && (
          <p className="mt-8 text-[14px] leading-[1.5] text-muted">
            Nothing yet. If the Shortcut said it didn&apos;t save, the key may not have pasted in full.{" "}
            <button type="button" onClick={onNewKey} className="text-paper underline underline-offset-4">
              Get a new key
            </button>
          </p>
        )}

        <Foot>
          <button type="button" disabled className={PRIMARY}>
            Waiting for your post…
          </button>
          <button type="button" onClick={onNext} className={SECONDARY}>
            Skip for now
          </button>
        </Foot>
      </>
    );

  const reading = item.status === "pending" || item.status === "reading";
  const line = reading
    ? "Got it. Reading it now."
    : item.status === "failed"
      ? "It arrived — I couldn't read that one, but your Shortcut works."
      : item.action
        ? "Here's what I'd do with that."
        : "Nothing to do with that one. I'll keep it for you.";

  return (
    <>
      <Title>it works</Title>
      {/* noor speaking — typewriter only once the read is done, so it never
          runs alongside the card's own "reading…" scramble */}
      <p className="mt-3 min-h-[1.5em] text-[17px] leading-[1.5] text-paper">
        {reading || reduce ? (
          line
        ) : (
          <Typewriter key={line} text={line} as="span" speed={45} loop={false} cursorChar="_" cursorClassName="ml-0.5 text-muted" />
        )}
      </p>
      {/* inert: the card links into /app, which is not open until onboarding ends */}
      <div className="mt-6" inert>
        <ItemCard item={item} />
      </div>
      <Foot>
        <button type="button" onClick={onNext} className={PRIMARY}>
          Continue
        </button>
      </Foot>
    </>
  );
}

// --- 4 · alerts ---------------------------------------------------------------

function AlertsStep({ onDone, onSignedOut }: { onDone: () => void; onSignedOut: () => void }) {
  // iOS Safari only exposes PushManager once Noor runs from the Home Screen
  const [canPush] = useState(() => "PushManager" in window && "serviceWorker" in navigator);
  const [asked, setAsked] = useState<"no" | "on" | "off">("no");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function allow() {
    setBusy(true);
    setError(null);
    try {
      setAsked((await enablePush()) ? "on" : "off");
    } catch {
      setAsked("off");
    }
    setBusy(false);
  }

  async function finish() {
    setBusy(true);
    setError(null);
    try {
      await updateMe({ onboarded: true });
      onDone();
    } catch (e) {
      if (e instanceof SignedOut) return onSignedOut();
      setError("Couldn't reach noor. Try again.");
      setBusy(false);
    }
  }

  return (
    <>
      <Title>turn on alerts</Title>
      {canPush ? (
        <Lead>I only alert you when a deadline is close. Nothing else, ever.</Lead>
      ) : (
        <Lead>
          I only alert you when a deadline is close. On iPhone that works once Noor is on your Home Screen: tap{" "}
          <span className="text-paper">Share</span>, then <span className="text-paper">Add to Home Screen</span>. Open
          Noor from there and turn alerts on in Settings.
        </Lead>
      )}

      {asked === "on" && <p className="mt-6 text-[15px] text-paper">Alerts are on.</p>}
      {asked === "off" && (
        <p className="mt-6 text-[15px] leading-[1.5] text-muted">Alerts are off. You can turn them on in Settings.</p>
      )}

      <Foot error={error}>
        {canPush && asked === "no" ? (
          <>
            <button type="button" onClick={allow} disabled={busy} className={PRIMARY}>
              Allow Deadline Alerts
            </button>
            <button type="button" onClick={finish} disabled={busy} className={SECONDARY}>
              Not now
            </button>
          </>
        ) : (
          <button type="button" onClick={finish} disabled={busy} className={PRIMARY}>
            {busy ? "Opening…" : "Done"}
          </button>
        )}
      </Foot>
    </>
  );
}
