"use client";

import { useState } from "react";
import Link from "next/link";
import { addItem } from "@/lib/db";

// Save a link or a note from inside the app — the Shortcut is the main way in,
// this is the fallback. Deliberately quiet: a well and a text button, so it
// never competes with the tick, which is Today's one primary action (rule 7).
//
// Rule 8: the text leaves the field only once the save has a row. A failure
// keeps it where it was typed.

export function TodaySave() {
  const [text, setText] = useState("");
  const [busy, setBusy] = useState(false);
  const [saved, setSaved] = useState<string | null>(null); // id of the last save
  const [failed, setFailed] = useState(false);

  async function save(e: React.FormEvent) {
    e.preventDefault();
    const t = text.trim();
    if (!t || busy) return;
    setBusy(true);
    setFailed(false);
    try {
      const row = await addItem({ text: t });
      setText("");
      setSaved(row.id);
    } catch {
      setFailed(true);
    } finally {
      setBusy(false);
    }
  }

  return (
    <form onSubmit={save}>
      <div className="flex items-center gap-3 rounded-md bg-raised px-4 py-2">
        <input
          value={text}
          onChange={(e) => {
            setText(e.target.value);
            setSaved(null);
          }}
          placeholder="paste a link or a note"
          aria-label="Save a link or a note"
          className="min-w-0 flex-1 bg-transparent py-1.5 text-[15px] text-paper outline-none placeholder:text-muted"
        />
        <button
          type="submit"
          disabled={!text.trim() || busy}
          className="text-[14px] text-paper underline-offset-4 hover:underline disabled:text-muted"
        >
          save
        </button>
      </div>
      {saved && (
        <p className="mt-2 px-1 text-[13px] text-muted">
          Saved. If it asks something of you, it shows up here.{" "}
          <Link href={`/app/items/${saved}`} className="text-paper underline underline-offset-4">
            open
          </Link>
        </p>
      )}
      {failed && <p className="mt-2 px-1 text-[13px] text-alert">Didn&apos;t save. It&apos;s still in the box — try again.</p>}
    </form>
  );
}
