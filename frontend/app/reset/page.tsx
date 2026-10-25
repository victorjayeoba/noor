"use client";

import { use, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { reset } from "@/lib/auth";
import { AuthPassword } from "@/components/noor/auth-field";

// Reset — docs/screens.md §2b. Reached only from the emailed link. Same
// restraint as /join (rule 5): one field, one button, no motion.

const EXPIRED = "That link has expired.";

export default function Reset({ searchParams }: { searchParams: Promise<{ token?: string }> }) {
  const router = useRouter();
  const { token } = use(searchParams);
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [expired, setExpired] = useState(!token);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (busy || !token) return;
    if (password.length < 8) return setError("8 characters, minimum.");
    if (password.length > 200) return setError("200 characters, maximum.");
    setError(null);
    setBusy(true);
    try {
      await reset(token, password);
      router.replace("/app"); // the API started a session; /app routes on from there
    } catch (e) {
      setBusy(false);
      // fetch rejects with a TypeError when the request never reaches the server
      if (e instanceof TypeError) setError("Couldn't reach noor. Try again.");
      else setExpired(true);
    }
  }

  return (
    <main className="on-dark flex min-h-[100svh] flex-col justify-center bg-ink px-6 py-12">
      <div className="mx-auto w-full max-w-[24rem]">
        <h1 className="text-center font-display text-[34px] font-semibold tracking-[-0.03em] text-chalk">
          noor
        </h1>

        {expired ? (
          <p className="mt-10 text-center text-[16px] text-paper">
            {EXPIRED}{" "}
            <Link href="/join?mode=forgot" className="underline underline-offset-4">
              Get a new one
            </Link>
          </p>
        ) : (
          <form onSubmit={submit} noValidate className="mt-10">
            <AuthPassword
              label="New password"
              autoComplete="new-password"
              autoFocus
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              invalid={error !== null}
            />

            <p role="status" aria-live="polite" className="mt-3 min-h-[1.25rem] text-[14px] text-alert">
              {error ?? ""}
            </p>

            <button
              type="submit"
              disabled={busy}
              className="btn-pill mt-3 min-h-14 w-full bg-chalk text-[20px] text-ink"
            >
              {busy ? "Saving…" : "Set Password"}
            </button>
          </form>
        )}
      </div>
    </main>
  );
}
