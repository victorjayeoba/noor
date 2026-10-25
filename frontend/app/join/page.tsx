"use client";

import { use, useState } from "react";
import { useRouter } from "next/navigation";
import { forgot, me, signIn, signUp, validate, type AuthError } from "@/lib/auth";
import { AuthInput, AuthPassword } from "@/components/noor/auth-field";

// The real four-colour Google mark. simple-icons only ships a monochrome
// silhouette, and a flat ink "G" next to "Continue with Google" reads as a
// knock-off — this is the one place in the product that is not our palette.
function GoogleG({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" className={className} aria-hidden>
      <path
        fill="#4285F4"
        d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"
      />
      <path
        fill="#34A853"
        d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"
      />
      <path
        fill="#FBBC05"
        d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z"
      />
      <path
        fill="#EA4335"
        d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z"
      />
    </svg>
  );
}

// Auth — docs/screens.md §2. No motion beyond the 120ms focus ring and the
// pill's press (both "micro" in docs/motion.md). Decoration here reads as slow
// and untrustworthy. Sign-in and "forgot" are this same screen, copy swapped.

type Mode = "up" | "in" | "forgot";

const COPY = {
  up: { action: "Create Account", toggle: "Already have one?", toggleAction: "Sign in", to: "in" },
  in: { action: "Sign In", toggle: "New here?", toggleAction: "Create account", to: "up" },
  forgot: { action: "Send Link", toggle: "Remembered it?", toggleAction: "Sign in", to: "in" },
} as const;

const ERR = {
  login: "That pair doesn't match.",
  network: "Couldn't reach noor. Try again.",
};
const SENT = "If that email has an account, a reset link is on its way.";

// validate() checks both halves; sign-in and "forgot" only check the email
const emailOnly = (email: string) => validate(email, "12345678");

// fetch rejects with a TypeError when the request never reaches the server
const offline = (e: unknown) => e instanceof TypeError;

export default function Join({ searchParams }: { searchParams: Promise<{ mode?: string }> }) {
  const router = useRouter();
  const { mode: start } = use(searchParams);
  const [mode, setMode] = useState<Mode>(start === "forgot" ? "forgot" : start === "in" ? "in" : "up");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState<null | "form">(null);
  const [error, setError] = useState<AuthError | null>(null);
  const [sent, setSent] = useState(false);

  const copy = COPY[mode];

  function fail(e: AuthError) {
    setError(e);
    setBusy(null);
  }

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (busy) return;
    setError(null);

    if (mode === "forgot") {
      // only the email's shape is checked; the answer never says whether
      // an account exists, so nothing the server says changes the screen
      const bad = emailOnly(email);
      if (bad) return fail(bad);
      setBusy("form");
      await forgot(email.trim()).catch(() => {});
      setBusy(null);
      setSent(true);
      return;
    }

    // sign-in checks only that an email was typed — password rules would
    // leak which half was wrong. Sign-up checks everything the server will.
    const bad = mode === "up" ? validate(email, password) : emailOnly(email);
    if (bad) return fail(bad);
    if (mode === "in" && !password) return fail({ field: "password", message: "Enter your password." });

    setBusy("form");
    try {
      await (mode === "up" ? signUp : signIn)(email.trim(), password);
    } catch (e) {
      return fail({
        field: "form",
        message: offline(e) ? ERR.network : mode === "in" ? ERR.login : (e as Error).message,
      });
    }
    try {
      const who = await me();
      router.replace(who.onboarded ? "/app" : "/welcome");
    } catch {
      fail({ field: "form", message: ERR.network });
    }
  }

  function switchTo(next: Mode) {
    setMode(next);
    setError(null);
    setSent(false);
  }

  return (
    <main className="on-dark flex min-h-[100svh] flex-col justify-center bg-ink px-6 py-12">
      <div className="mx-auto w-full max-w-[24rem]">
        <h1 className="text-center font-display text-[34px] font-semibold tracking-[-0.03em] text-chalk">
          noor
        </h1>

        {mode === "forgot" ? (
          <p className="mt-10 text-center text-[16px] text-muted">
            Enter your email and a reset link will follow.
          </p>
        ) : (
          <>
            {/* Google sits above email so its place is held; it is not wired
                yet. Disabled, so it never looks like a broken button. */}
            <button
              type="button"
              disabled
              aria-disabled
              className="btn-pill mt-10 min-h-14 w-full cursor-not-allowed bg-raised text-[18px] text-muted"
            >
              <GoogleG className="size-5" />
              Google · coming soon
            </button>

            <div className="my-7 flex items-center gap-4">
              <span className="h-px flex-1 bg-line" />
              <span className="text-[13px] text-muted">or</span>
              <span className="h-px flex-1 bg-line" />
            </div>
          </>
        )}

        <form onSubmit={submit} noValidate className={mode === "forgot" ? "mt-7" : undefined}>
          <AuthInput
            label="Email"
            type="email"
            inputMode="email"
            autoComplete="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            invalid={error?.field === "email"}
          />

          {mode !== "forgot" && (
            <AuthPassword
              label="Password"
              className="mt-3"
              autoComplete={mode === "up" ? "new-password" : "current-password"}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              invalid={error?.field === "password"}
            />
          )}

          {/* one live region, so the message is announced however it arrives */}
          <p
            role="status"
            aria-live="polite"
            className={`mt-3 min-h-[1.25rem] text-[14px] ${sent ? "text-paper" : "text-alert"}`}
          >
            {sent ? SENT : (error?.message ?? "")}
          </p>

          <button
            type="submit"
            disabled={busy !== null}
            className="btn-pill mt-3 min-h-14 w-full bg-chalk text-[20px] text-ink"
          >
            {busy === "form" ? (mode === "forgot" ? "Sending…" : "Opening…") : copy.action}
          </button>
        </form>

        {mode === "in" && (
          <p className="mt-5 text-center text-[15px]">
            <button
              type="button"
              onClick={() => switchTo("forgot")}
              className="text-muted underline underline-offset-4"
            >
              Forgot password?
            </button>
          </p>
        )}

        <p className="mt-7 text-center text-[15px] text-muted">
          {copy.toggle}{" "}
          <button
            type="button"
            onClick={() => switchTo(copy.to)}
            className="text-paper underline underline-offset-4"
          >
            {copy.toggleAction}
          </button>
        </p>
      </div>
    </main>
  );
}
