"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { EyeIcon, EyeSlashIcon } from "@heroicons/react/24/outline";
import { signIn, signUp, signInWithGoogle, type AuthError } from "@/lib/auth";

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

// Auth — docs/screens.md §2. The one screen with no motion.
// Decoration here reads as slow and untrustworthy; restraint is what makes the
// conversation screen land. Sign-in is this same screen with the copy swapped.

type Mode = "up" | "in";

const COPY = {
  up: {
    action: "Create Account",
    busy: "Opening…",
    toggle: "Already have one?",
    toggleAction: "Sign in",
  },
  in: {
    action: "Sign In",
    busy: "Opening…",
    toggle: "New here?",
    toggleAction: "Create account",
  },
} as const;

export default function Join() {
  const router = useRouter();
  const [mode, setMode] = useState<Mode>("up");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [reveal, setReveal] = useState(false);
  const [busy, setBusy] = useState<null | "form" | "google">(null);
  const [error, setError] = useState<AuthError | null>(null);

  const copy = COPY[mode];

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (busy) return;
    setError(null);
    setBusy("form");
    const fail = await (mode === "up" ? signUp : signIn)(email, password);
    if (fail) {
      setError(fail);
      setBusy(null);
      return;
    }
    router.push("/hello");
  }

  async function google() {
    if (busy) return;
    setBusy("google");
    await signInWithGoogle();
    router.push("/hello");
  }

  return (
    <main className="on-dark flex min-h-[100svh] flex-col justify-center bg-ink px-6 py-12">
      <div className="mx-auto w-full max-w-[24rem]">
        <h1 className="text-center font-display text-[34px] font-semibold tracking-[-0.03em] text-citron">
          noor
        </h1>

        {/* Google sits above email: most people take it, and burying it wastes
            their time. */}
        <button
          type="button"
          onClick={google}
          disabled={busy !== null}
          className="btn-pill mt-10 w-full bg-paper text-[18px] text-ink"
        >
          <GoogleG className="size-5" />
          {busy === "google" ? "Opening…" : "Continue with Google"}
        </button>

        <div className="my-7 flex items-center gap-4">
          <span className="h-px flex-1 bg-line" />
          <span className="text-[13px] text-muted">or</span>
          <span className="h-px flex-1 bg-line" />
        </div>

        <form onSubmit={submit} noValidate>
          <label className="block">
            <span className="sr-only">Email</span>
            <input
              type="email"
              inputMode="email"
              autoComplete="email"
              placeholder="Email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              aria-invalid={error?.field === "email"}
              className={`w-full rounded-md bg-raised px-5 py-[0.95rem] text-[16px] text-paper outline-none ring-1 transition-[box-shadow,--tw-ring-color] duration-[120ms] placeholder:text-muted focus:ring-citron ${
                error?.field === "email" ? "ring-alert" : "ring-transparent"
              }`}
            />
          </label>

          <label className="mt-3 block">
            <span className="sr-only">Password</span>
            <span className="relative block">
              <input
                type={reveal ? "text" : "password"}
                autoComplete={mode === "up" ? "new-password" : "current-password"}
                placeholder="Password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                aria-invalid={error?.field === "password"}
                className={`w-full rounded-md bg-raised py-[0.95rem] pl-5 pr-14 text-[16px] text-paper outline-none ring-1 transition-[box-shadow,--tw-ring-color] duration-[120ms] placeholder:text-muted focus:ring-citron ${
                  error?.field === "password" ? "ring-alert" : "ring-transparent"
                }`}
              />
              <button
                type="button"
                onClick={() => setReveal((v) => !v)}
                aria-label={reveal ? "Hide password" : "Show password"}
                className="absolute inset-y-0 right-0 flex w-14 items-center justify-center text-muted"
              >
                {reveal ? (
                  <EyeSlashIcon className="size-5" />
                ) : (
                  <EyeIcon className="size-5" />
                )}
              </button>
            </span>
          </label>

          {/* one live region, so the message is announced however it arrives */}
          <p
            role="status"
            aria-live="polite"
            className="mt-3 min-h-[1.25rem] text-[14px] text-alert"
          >
            {error?.message ?? ""}
          </p>

          <button
            type="submit"
            disabled={busy !== null}
            className="btn-pill mt-3 w-full bg-citron text-[20px] text-ink"
          >
            {busy === "form" ? copy.busy : copy.action}
          </button>
        </form>

        <p className="mt-7 text-center text-[15px] text-muted">
          {copy.toggle}{" "}
          <button
            type="button"
            onClick={() => {
              setMode(mode === "up" ? "in" : "up");
              setError(null);
            }}
            className="text-paper underline underline-offset-4"
          >
            {copy.toggleAction}
          </button>
        </p>
      </div>
    </main>
  );
}
