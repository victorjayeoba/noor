"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { BookmarkIcon, ChevronRightIcon } from "@heroicons/react/24/outline";
import { Streak } from "@/components/noor/streak";
import { deleteAccount, me, rotateCaptureToken, signOut, updateMe } from "@/lib/auth";
import { disablePush, enablePush, pushEnabled } from "@/lib/push";
import { INTERESTS, type Interest, type Me } from "@shared/types";

// Settings — who you are to Noor, and the few switches worth having.
// No primary action (plan Task 14 #8): every control is a field, a toggle or a
// text link. Destructive and rotating actions confirm inline, never in a modal.
// No motion: nothing here maps to a meaning in docs/motion.md.

function Section({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <section className="mt-8">
      <h2 className="mb-2 px-1 text-[12px] font-semibold tracking-[0.12em] text-muted">{label}</h2>
      <div className="rounded-lg bg-raised px-4 py-3.5">{children}</div>
    </section>
  );
}

const LINK = "text-[15px] underline-offset-4 hover:underline";

// A hard navigation, not router.push: it drops lib/db's in-memory cache, so the
// next account on this device never sees the last one's saves.
const leave = () => window.location.replace("/");

export default function Settings() {
  const [user, setUser] = useState<Me | null>(null);
  const [loadFailed, setLoadFailed] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [name, setName] = useState("");
  const [push, setPush] = useState(false);
  const [pushNote, setPushNote] = useState<string | null>(null);
  const [token, setToken] = useState<"idle" | "confirm" | "busy" | { value: string; copied: boolean }>("idle");
  const [deleting, setDeleting] = useState<"idle" | "confirm" | "busy">("idle");

  function load() {
    me()
      .then((u) => {
        setUser(u);
        setName(u.name ?? "");
      })
      .catch(() => setLoadFailed(true));
  }

  useEffect(() => {
    load();
    pushEnabled().then(setPush, () => {});
  }, []);

  if (loadFailed)
    return (
      <div className="flex min-h-[60svh] flex-col items-center justify-center gap-3 px-8 text-center">
        <p className="text-[15px] text-muted">Can&apos;t load your settings.</p>
        <button type="button" onClick={() => { setLoadFailed(false); load(); }} className="text-[15px] text-paper underline underline-offset-4">
          Try again
        </button>
      </div>
    );
  if (!user) return null; // the layout has just answered me(); this is a blink

  const saveName = () => {
    const next = name.trim() || null;
    if (next === user.name) return;
    setUser({ ...user, name: next });
    updateMe({ name: next }).then(
      () => setError(null),
      () => {
        setUser(user);
        setName(user.name ?? "");
        setError("Couldn't save your name. Try again.");
      }
    );
  };

  const toggleInterest = (i: Interest) => {
    const has = user.interests.includes(i);
    const interests = has ? user.interests.filter((x) => x !== i) : [...user.interests, i];
    if (interests.length < 3 || interests.length > 5) return;
    setUser({ ...user, interests });
    updateMe({ interests }).then(
      () => setError(null),
      () => {
        setUser(user);
        setError("Couldn't save your interests. Try again.");
      }
    );
  };

  const togglePush = async (on: boolean) => {
    setPushNote(null);
    try {
      if (on) {
        const ok = await enablePush();
        setPush(ok);
        if (!ok) setPushNote("Notifications are off for Noor on this device. On iPhone, add Noor to your Home Screen first, then try again.");
      } else {
        await disablePush();
        setPush(false);
      }
    } catch {
      setPushNote("Couldn't change notifications. Try again.");
    }
  };

  const rotate = async () => {
    setToken("busy");
    try {
      const { token } = await rotateCaptureToken();
      setToken({ value: token, copied: false });
    } catch {
      setToken("confirm");
      setError("Couldn't make a new token. Your old one still works.");
    }
  };

  const copy = async (value: string) => {
    try {
      await navigator.clipboard.writeText(value);
      setToken({ value, copied: true });
    } catch {
      // clipboard blocked — the token is selectable text, long-press still works
    }
  };

  const remove = async () => {
    setDeleting("busy");
    try {
      await deleteAccount();
      leave();
    } catch {
      setDeleting("confirm");
      setError("Couldn't delete your account. Nothing was removed.");
    }
  };

  const atMax = user.interests.length >= 5;
  const atMin = user.interests.length <= 3;

  return (
    <div className="mx-auto max-w-[640px] px-4 pt-[max(1.25rem,env(safe-area-inset-top))]">
      <header className="flex items-start justify-between gap-4">
        <div className="min-w-0">
          <h1 className="font-display text-[28px] font-semibold tracking-[-0.02em] text-paper">Settings</h1>
          <p className="mt-1 truncate text-[14px] text-muted">{user.email}</p>
        </div>
        <Streak count={user.streak} />
      </header>

      {error && (
        <p role="alert" className="mt-4 text-[14px] text-alert">
          {error}
        </p>
      )}

      {/* Bookmarks is not a tab: this is its way in. */}
      <Link
        href="/app/bookmarks"
        className="mt-6 flex items-center gap-3 rounded-lg bg-raised px-4 py-3.5 active:bg-raised/70"
      >
        <BookmarkIcon aria-hidden className="size-5 text-paper" />
        <span className="flex-1 text-[16px] text-paper">Your saves</span>
        <ChevronRightIcon aria-hidden className="size-4 text-muted" />
      </Link>

      <Section label="NAME">
        <input
          value={name}
          onChange={(e) => setName(e.target.value)}
          onBlur={saveName}
          onKeyDown={(e) => e.key === "Enter" && e.currentTarget.blur()}
          placeholder="Your name"
          aria-label="Name"
          maxLength={80}
          className="w-full bg-transparent text-[16px] text-paper outline-none placeholder:text-muted"
        />
      </Section>

      <Section label="WHAT YOU SAVE">
        <p className="text-[14px] text-muted">Pick 3 to 5. They decide what Today shows first.</p>
        <div className="mt-3 flex flex-wrap gap-2">
          {INTERESTS.map((i) => {
            const on = user.interests.includes(i);
            return (
              <button
                key={i}
                type="button"
                aria-pressed={on}
                disabled={on ? atMin : atMax}
                onClick={() => toggleInterest(i)}
                className={`btn-pill text-[14px] ${on ? "bg-paper text-ink disabled:opacity-100" : "bg-ink text-muted"}`}
              >
                {i}
              </button>
            );
          })}
        </div>
      </Section>

      <Section label="SHORTCUT">
        {typeof token === "object" ? (
          <>
            <p className="text-[14px] text-muted">
              Paste this into the Save to Noor Shortcut. It is shown once.
            </p>
            <p className="mt-3 select-all break-all rounded-sm bg-ink px-3 py-2 font-mono text-[14px] text-paper">
              {token.value}
            </p>
            <div className="mt-3 flex gap-4">
              <button type="button" onClick={() => copy(token.value)} className={`${LINK} text-paper`}>
                {token.copied ? "Copied" : "Copy"}
              </button>
              <button type="button" onClick={() => setToken("idle")} className={`${LINK} text-muted`}>
                Done
              </button>
            </div>
          </>
        ) : token === "idle" ? (
          <div className="flex items-center justify-between gap-4">
            <p className="text-[15px] text-paper">Capture token</p>
            <button type="button" onClick={() => setToken("confirm")} className={`${LINK} text-paper`}>
              New Shortcut token
            </button>
          </div>
        ) : (
          <>
            <p className="text-[15px] text-paper">
              Your current Shortcut stops working the moment you do this, until you paste the new token into it.
            </p>
            <div className="mt-3 flex gap-4">
              <button type="button" disabled={token === "busy"} onClick={rotate} className={`${LINK} text-paper`}>
                Make a new token
              </button>
              <button type="button" onClick={() => setToken("idle")} className={`${LINK} text-muted`}>
                Cancel
              </button>
            </div>
          </>
        )}
      </Section>

      <Section label="DEADLINE ALERTS">
        <label className="flex items-center gap-3">
          <span className="flex-1 text-[15px] text-paper">Alert me before deadlines</span>
          {/* a real checkbox — label, focus and keyboard for free */}
          <input
            type="checkbox"
            checked={push}
            onChange={(e) => togglePush(e.target.checked)}
            className="size-6 accent-chalk"
          />
        </label>
        <p className="mt-2 text-[14px] text-muted">
          Only deadlines — a week before, the day before, and the day. Never recommendations. On iPhone, this needs
          Noor on your Home Screen: Share, then Add to Home Screen.
        </p>
        {pushNote && <p className="mt-2 text-[14px] text-alert">{pushNote}</p>}
      </Section>

      <section className="mt-10 flex flex-col items-start gap-5 px-1">
        <button
          type="button"
          onClick={() => signOut().catch(() => {}).finally(leave)}
          className={`${LINK} text-paper`}
        >
          Sign out
        </button>

        {deleting === "idle" ? (
          <button type="button" onClick={() => setDeleting("confirm")} className={`${LINK} text-alert`}>
            Delete account
          </button>
        ) : (
          <div>
            <p className="text-[15px] text-paper">
              This deletes your account and everything you&apos;ve saved. It can&apos;t be undone.
            </p>
            <div className="mt-3 flex gap-4">
              <button type="button" disabled={deleting === "busy"} onClick={remove} className={`${LINK} text-alert`}>
                Delete everything
              </button>
              <button type="button" onClick={() => setDeleting("idle")} className={`${LINK} text-muted`}>
                Cancel
              </button>
            </div>
          </div>
        )}
      </section>

      <div className="h-12" />
    </div>
  );
}
