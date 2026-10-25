"use client";

import { use, useState, useSyncExternalStore } from "react";
import { useRouter } from "next/navigation";
import NumberFlow from "@number-flow/react";
import { ArrowUpRightIcon, CheckIcon, ChevronLeftIcon } from "@heroicons/react/24/outline";
import ScrambleIn from "@/components/fancy/text/scramble-in";
import { DOOR_LABEL } from "@/components/noor/item-card";
import { UsefulPrompt } from "@/components/noor/useful-prompt";
import { Empty } from "@/components/noor/empty";
import {
  dismiss,
  editAction,
  getError,
  getItem,
  refresh,
  remindMe,
  removeItem,
  setDue,
  setNote,
  setUseful,
  subscribe,
  tick,
} from "@/lib/db";
import { thumbSrc } from "@/lib/api";
import { daysUntil, formatDate } from "@shared/date";
import type { Door } from "@shared/types";

// Item — one save. product.md "The action is editable", "A wrong KNOW is
// invisible"; plan Task 14 row 7.
//
// Push notifications deep-link here, so this must stand on a cold load: it
// reads only getItem(id), never Today's cache. The action is the product, so it
// is edited in place — tap the words, change them, leave. Primary action: the
// tick on watch/do; "remind me" on a know once the user asks for it.

const TICK_LABEL = { watch: "done", do: "done" } as const; // watch retired 2026-10-25

/** Text that is also its own editor. Commits on blur or Enter; Escape reverts. */
function Editable({
  value,
  placeholder,
  label,
  className,
  optional = false,
  onCommit,
}: {
  value: string;
  /** may be cleared; otherwise an empty edit reverts */
  optional?: boolean;
  placeholder: string;
  label: string;
  className: string;
  onCommit: (v: string) => void;
}) {
  return (
    <textarea
      key={value} // a new value from the store resets the draft
      defaultValue={value}
      placeholder={placeholder}
      aria-label={label}
      rows={1}
      onBlur={(e) => {
        const v = e.target.value.trim();
        if (!v && !optional) e.target.value = value;
        else if (v !== value) onCommit(v);
      }}
      onKeyDown={(e) => {
        if (e.key === "Enter" && !e.shiftKey) {
          e.preventDefault();
          e.currentTarget.blur();
        }
        if (e.key === "Escape") {
          e.currentTarget.value = value;
          e.currentTarget.blur();
        }
      }}
      className={`w-full resize-none rounded-sm bg-transparent outline-none [field-sizing:content] placeholder:text-muted focus:bg-raised ${className}`}
    />
  );
}

/** yyyy-mm-dd in the browser's zone, for <input type="date">. */
const localDay = (d: Date) =>
  `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;

function host(url: string) {
  try {
    return new URL(url).hostname.replace(/^www\./, "");
  } catch {
    return url;
  }
}

export default function ItemPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = use(params);
  const router = useRouter();
  const item = useSyncExternalStore(subscribe, () => getItem(id), () => undefined);
  const error = useSyncExternalStore(subscribe, getError, () => null);
  const [asking, setAsking] = useState(false); // "was it useful?" after a tick here
  const [reminding, setReminding] = useState(false);
  const [remindText, setRemindText] = useState("");
  const [dating, setDating] = useState(false);

  // A deep link has no history to go back to.
  const back = () => (window.history.length > 1 ? router.back() : router.push("/app"));

  const top = (
    <button type="button" onClick={back} aria-label="Back" className="-ml-1 p-1">
      <ChevronLeftIcon className="size-6 text-muted" />
    </button>
  );
  const frame = "mx-auto max-w-[640px] px-5 pt-[max(1rem,env(safe-area-inset-top))] pb-10";

  if (item === undefined)
    return (
      <div className={frame}>
        {top}
        {error && (
          <div className="mt-24 flex flex-col items-center gap-3 text-center">
            <p className="text-[15px] text-muted">Can&apos;t load this save right now.</p>
            <button type="button" onClick={refresh} className="text-[15px] text-paper underline underline-offset-4">
              Try again
            </button>
          </div>
        )}
      </div>
    );

  if (item === null)
    return (
      <div className={frame}>
        {top}
        <Empty
          title="not here"
          line="This save doesn't exist, or it was deleted."
          action={{ label: "Back to Up next", href: "/app" }}
        />
      </div>
    );

  const door: Door = item.door ?? "know";
  const reading = item.status === "pending" || item.status === "reading";
  const failed = item.status === "failed";
  const owed = (door === "watch" || door === "do") && !reading && !failed;
  const thumb = thumbSrc(item.thumbnail);
  const days = item.dueAt ? daysUntil(new Date(item.dueAt)) : null;

  return (
    <div className={frame}>
      {top}

      {thumb && (
        // eslint-disable-next-line @next/next/no-img-element -- cookie-authed API path, not optimisable
        <img src={thumb} alt="" className="mt-3 max-h-[56svh] w-full rounded-lg bg-raised object-cover" />
      )}

      <p className="mt-5 text-[13px] text-muted">
        {DOOR_LABEL[door]}
        {item.author && ` · ${item.author}`}
      </p>
      <h1 className="mt-1 text-[22px] leading-[1.35] text-paper">{item.title}</h1>

      {reading ? (
        <p className="mt-4 text-[15px] text-muted">
          <ScrambleIn text="reading…" scrambleSpeed={50} scrambledLetterCount={8} scrambledClassName="text-muted" />
        </p>
      ) : failed ? (
        <p className="mt-4 text-[15px] text-alert">couldn&apos;t read this one</p>
      ) : owed ? (
        <section className="mt-6">
          <p className="text-[13px] text-muted">the action · tap to edit</p>
          <Editable
            value={item.action ?? ""}
            placeholder="what's the one thing to do?"
            label="The action"
            className="-mx-2 mt-1 px-2 py-1 text-[18px] leading-[1.4] text-paper"
            onCommit={(v) => void editAction(item.id, v)}
          />
        </section>
      ) : null}

      {/* What noor pulled out so you never need to rewatch it: why it matters, then the key points. */}
      {!reading && !failed && (item.summary || (item.keyPoints?.length ?? 0) > 0) && (
        <section className="mt-6">
          {item.summary && (
            <>
              <p className="text-[13px] text-muted">why it matters</p>
              <p className="mt-1 text-[15px] leading-[1.5] text-paper/90">{item.summary}</p>
            </>
          )}
          {item.keyPoints && item.keyPoints.length > 0 && (
            <>
              <p className={`text-[13px] text-muted ${item.summary ? "mt-4" : ""}`}>key points</p>
              <ul className="mt-1 space-y-1.5">
                {item.keyPoints.map((k) => (
                  <li key={k} className="flex gap-2.5 text-[15px] leading-[1.45] text-paper/90">
                    <span aria-hidden className="mt-[0.6em] size-1 shrink-0 rounded-full bg-muted" />
                    {k}
                  </li>
                ))}
              </ul>
            </>
          )}
        </section>
      )}

      {/* What you need to act: the page to do it on, and what that page asks for.
          A link found by web search says so — it was never stated by the post. */}
      {!reading && !failed && ((item.links?.length ?? 0) > 0 || (item.requirements?.length ?? 0) > 0) && (
        <section className="mt-6">
          <p className="text-[13px] text-muted">what you need</p>
          {item.links?.map((l) => (
            <a
              key={l.url}
              href={l.url}
              target="_blank"
              rel="noopener noreferrer"
              className="mt-2 flex items-center gap-3 rounded-lg bg-raised px-4 py-3"
            >
              <span className="min-w-0 flex-1">
                <span className="block truncate text-[15px] text-paper">{l.label}</span>
                <span className="block truncate text-[13px] text-muted">
                  {host(l.url)}
                  {l.foundBy === "search" && " · found by search"}
                </span>
              </span>
              <ArrowUpRightIcon aria-hidden className="size-4 shrink-0 text-muted" />
            </a>
          ))}
          {item.requirements && item.requirements.length > 0 && (
            <ul className="mt-3 space-y-1.5">
              {item.requirements.map((r) => (
                <li key={r} className="flex gap-2.5 text-[15px] leading-[1.45] text-paper/90">
                  <span aria-hidden className="mt-[0.6em] size-1 shrink-0 rounded-full bg-muted" />
                  {r}
                </li>
              ))}
            </ul>
          )}
        </section>
      )}

      {/* The deadline, with where it came from. Only ever a date the source — or the user — stated. */}
      {item.dueAt && days !== null && (
        <section className="mt-6 rounded-lg bg-raised px-4 py-3">
          <div className="flex items-baseline justify-between gap-3">
            <p className="text-[15px] text-paper">closes {formatDate(new Date(item.dueAt))}</p>
            <p className="tabular text-[15px] text-paper">
              {days < 0 ? (
                "closed"
              ) : days === 0 ? (
                "today"
              ) : days === 1 ? (
                "tomorrow"
              ) : (
                <NumberFlow value={days} prefix="in " suffix=" days" />
              )}
            </p>
          </div>
          {item.dateLabel && <p className="mt-1 text-[14px] text-muted">&ldquo;{item.dateLabel}&rdquo;</p>}
          {item.sourceUrl && (
            <a
              href={item.sourceUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="mt-2 inline-flex items-center gap-1 text-[14px] text-paper underline underline-offset-4"
            >
              confirmed at {host(item.sourceUrl)}
              <ArrowUpRightIcon className="size-3.5" />
            </a>
          )}
        </section>
      )}
      {/* The user is a source too: a date they set is a real date (rule 9). */}
      {owed && (
        <div className="mt-3">
          {dating ? (
            <form
              className="flex items-center gap-4"
              onSubmit={(e) => {
                e.preventDefault();
                const v = new FormData(e.currentTarget).get("due");
                if (typeof v !== "string" || !v) return;
                const [y, m, d] = v.split("-").map(Number);
                void setDue(item.id, new Date(y, m - 1, d, 23, 59).toISOString()); // end of that day, local
                setDating(false);
              }}
            >
              <input
                type="date"
                name="due"
                required
                autoFocus
                defaultValue={item.dueAt ? localDay(new Date(item.dueAt)) : ""}
                aria-label="Deadline"
                className="rounded-sm bg-raised px-3 py-2 text-[15px] text-paper outline-none [color-scheme:dark]"
              />
              <button type="submit" className="text-[14px] text-paper underline-offset-4 hover:underline">
                save
              </button>
              <button
                type="button"
                onClick={() => setDating(false)}
                className="text-[14px] text-muted underline-offset-4 hover:underline"
              >
                cancel
              </button>
            </form>
          ) : (
            <div className="flex items-center gap-4 text-[14px]">
              <button
                type="button"
                onClick={() => setDating(true)}
                className="text-paper underline-offset-4 hover:underline"
              >
                {item.dueAt ? "change" : "set a date"}
              </button>
              {item.dueAt && (
                <button
                  type="button"
                  onClick={() => void setDue(item.id, null)}
                  className="text-muted underline-offset-4 hover:underline"
                >
                  remove date
                </button>
              )}
            </div>
          )}
        </div>
      )}

      {/* The one primary action, or the record of having taken it. */}
      <div className="mt-6">
        {owed && !item.doneAt && !item.dismissedAt && (
          <button
            type="button"
            onClick={() => {
              void tick(item.id);
              setAsking(true);
            }}
            className="btn-pill min-h-14 w-full bg-chalk text-[17px] text-ink"
          >
            <CheckIcon aria-hidden className="size-[18px]" strokeWidth={2.5} />
            {TICK_LABEL[door as "watch" | "do"]}
          </button>
        )}
        {item.doneAt && <p className="text-[14px] text-muted">done · {formatDate(new Date(item.doneAt))}</p>}
        {item.dismissedAt && !item.doneAt && <p className="text-[14px] text-muted">not for you · off Up next</p>}
        {asking && (
          <div className="mt-3">
            <UsefulPrompt
              onAnswer={(useful) => {
                void setUseful(item.id, useful);
                setAsking(false);
              }}
              onSkip={() => setAsking(false)}
            />
          </div>
        )}
      </div>

      {/* A wrong know is invisible — this is the only way it gets corrected. */}
      {door === "know" && !reading && !failed && (
        <div className="mt-2">
          {reminding ? (
            <form
              onSubmit={(e) => {
                e.preventDefault();
                const a = remindText.trim();
                if (!a) return;
                void remindMe(item.id, a);
                setReminding(false);
                setRemindText("");
              }}
            >
              <input
                autoFocus
                value={remindText}
                onChange={(e) => setRemindText(e.target.value)}
                placeholder="what's the one thing to do?"
                aria-label="The action"
                className="w-full rounded-md bg-raised px-4 py-3 text-[16px] text-paper outline-none placeholder:text-muted"
              />
              <button type="submit" disabled={!remindText.trim()} className="btn-pill mt-3 min-h-14 w-full bg-chalk text-[17px] text-ink">
                remind me
              </button>
              <button
                type="button"
                onClick={() => setReminding(false)}
                className="mt-3 text-[14px] text-muted underline-offset-4 hover:underline"
              >
                cancel
              </button>
            </form>
          ) : (
            <button
              type="button"
              onClick={() => setReminding(true)}
              className="text-[14px] text-paper underline-offset-4 hover:underline"
            >
              actually, remind me
            </button>
          )}
        </div>
      )}

      {item.caption && (
        <section className="mt-8">
          <p className="text-[13px] text-muted">caption</p>
          <p className="mt-1 whitespace-pre-line text-[15px] leading-[1.55] text-paper/85">{item.caption}</p>
        </section>
      )}

      {/* Native <details>: up to 5 minutes of speech would bury the page, so it
          starts closed. No kit component covers a disclosure. */}
      {item.transcript && (
        <details className="group mt-6">
          <summary className="cursor-pointer list-none text-[13px] text-muted">
            <span className="underline underline-offset-4">what&apos;s said in the video</span>
            <span className="ml-1 group-open:hidden">· show</span>
            <span className="ml-1 hidden group-open:inline">· hide</span>
          </summary>
          <p className="mt-2 whitespace-pre-line text-[15px] leading-[1.55] text-paper/85">{item.transcript}</p>
        </details>
      )}

      {item.url && (
        <a
          href={item.url}
          target="_blank"
          rel="noopener noreferrer"
          className="mt-4 inline-flex items-center gap-1 text-[14px] text-paper underline underline-offset-4"
        >
          open the original on {item.source === "x" ? "X" : item.source}
          <ArrowUpRightIcon className="size-3.5" />
        </a>
      )}

      <section className="mt-8">
        <p className="text-[13px] text-muted">your note</p>
        <Editable
          value={item.userNote ?? ""}
          placeholder="add a note"
          label="Your note"
          optional
          className="-mx-2 mt-1 px-2 py-1 text-[15px] leading-[1.5] text-paper"
          onCommit={(v) => void setNote(item.id, v || null)}
        />
      </section>

      <div className="mt-10 flex items-center gap-6 border-t border-line pt-5">
        {owed && !item.doneAt && !item.dismissedAt && (
          <button
            type="button"
            onClick={() => void dismiss(item.id)}
            className="text-[14px] text-muted underline-offset-4 hover:underline"
          >
            not for me
          </button>
        )}
        <button
          type="button"
          onClick={() => {
            if (!window.confirm("Delete this save? This can't be undone.")) return;
            void removeItem(item.id);
            router.replace("/app");
          }}
          className="text-[14px] text-alert underline-offset-4 hover:underline"
        >
          delete
        </button>
      </div>
    </div>
  );
}
