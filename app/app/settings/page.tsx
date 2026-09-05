"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowLeftIcon } from "@heroicons/react/24/outline";
import { Owl } from "@/components/noor/owl";
import { getProfile, saveProfile, type Profile } from "@/lib/profile";
import { getVoiceEnabled, setVoiceEnabled } from "@/lib/prefs";
import { getSession, signOut } from "@/lib/auth";
import { listItems } from "@/lib/db";

// Settings — everything Noor knows about you, and the few switches worth having.
//
// Deliberately short. A settings screen grows to fill whatever space you give
// it; the test for a row here is whether leaving it out would ever annoy you.

function Row({
  label,
  children,
}: {
  label: string;
  children: React.ReactNode;
}) {
  return (
    <div className="flex items-center justify-between gap-4 py-4">
      <span className="text-[16px] text-paper">{label}</span>
      {children}
    </div>
  );
}

export default function Settings() {
  const router = useRouter();
  const [profile, setProfile] = useState<Profile | null>(null);
  const [voice, setVoice] = useState(true);
  const [email, setEmail] = useState("");
  const [count, setCount] = useState(0);

  useEffect(() => {
    setProfile(getProfile());
    setVoice(getVoiceEnabled());
    setEmail(getSession()?.email ?? "");
    setCount(listItems().filter((i) => i.status === "ready").length);
  }, []);

  function rename(name: string) {
    const next = { ...(profile ?? { name: "", purpose: "", focusAreas: "" }), name };
    setProfile(next);
    saveProfile(next);
  }

  return (
    <div className="px-5 pt-[max(1.25rem,env(safe-area-inset-top))]">
      <header className="flex items-center gap-3">
        <Link href="/app" aria-label="Back" className="-ml-1 p-1">
          <ArrowLeftIcon className="size-6 text-muted" />
        </Link>
        <h1 className="font-display text-[28px] font-semibold text-paper">
          Settings
        </h1>
      </header>

      <section className="mt-8 flex items-center gap-4">
        <Owl className="size-14 text-citron" />
        <div className="min-w-0">
          <p className="truncate text-[19px] text-paper">
            {profile?.name || "You"}
          </p>
          <p className="truncate text-[14px] text-muted">
            {email || "Not signed in"} · {count} saved
          </p>
        </div>
      </section>

      <section className="mt-8 divide-y divide-line border-t border-line">
        <Row label="Name">
          <input
            value={profile?.name ?? ""}
            onChange={(e) => rename(e.target.value)}
            placeholder="What should I call you?"
            className="w-40 rounded-md bg-raised px-3 py-1.5 text-right text-[15px] text-paper outline-none placeholder:text-muted focus:ring-1 focus:ring-citron"
          />
        </Row>

        <Row label="Noor speaks">
          {/* a real checkbox, styled — it keeps the label, focus ring and
              keyboard behaviour a div would have to reimplement badly */}
          <input
            type="checkbox"
            checked={voice}
            onChange={(e) => {
              setVoice(e.target.checked);
              setVoiceEnabled(e.target.checked);
            }}
            className="size-6 accent-citron"
          />
        </Row>

        <Row label="Reminders">
          <span className="text-[15px] text-muted">Email · coming with M2</span>
        </Row>
      </section>

      {profile?.purpose && (
        <section className="mt-8">
          <h2 className="text-[12px] font-semibold tracking-[0.12em] text-muted">
            WHAT I KNOW
          </h2>
          <dl className="mt-3 space-y-4">
            <div>
              <dt className="text-[13px] text-muted">You&apos;re here to</dt>
              <dd className="mt-0.5 text-[16px] text-paper">{profile.purpose}</dd>
            </div>
            {profile.focusAreas && (
              <div>
                <dt className="text-[13px] text-muted">Watching</dt>
                <dd className="mt-0.5 text-[16px] text-paper">
                  {profile.focusAreas}
                </dd>
              </div>
            )}
          </dl>
        </section>
      )}

      <button
        type="button"
        onClick={() => {
          signOut();
          router.push("/");
        }}
        className="mt-10 text-[16px] text-alert"
      >
        Sign out
      </button>

      <div className="h-12" />
    </div>
  );
}
