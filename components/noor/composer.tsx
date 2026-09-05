"use client";

import { useEffect, useRef, useState } from "react";
import { PlusIcon, ArrowUpIcon, XMarkIcon } from "@heroicons/react/24/outline";
import { MicrophoneIcon } from "@heroicons/react/24/solid";
import { startListening, canTranscribe, type Listener } from "@/lib/voice";
import { Orb } from "./orb";
import { CommandMenu } from "./command-menu";
import type { Command, Intent } from "@/lib/commands";

// One box for everything. Paste a link and it saves; type a thought and it
// saves; ask a question and it answers; hold the mic and talk instead. That
// replaces the capture bar, the ask screen and the separate note field —
// docs/screens.md.

/** `intent` is set only when a command armed it — otherwise the pipeline
 *  falls back to inferring. lib/commands.ts */
export type Draft = { text: string; imageUrl?: string; intent?: Intent };

export function Composer({
  onSend,
  onVoice,
  fillRef,
}: {
  onSend: (d: Draft) => void;
  /** open the hands-free conversation — distinct from the mic, which dictates */
  onVoice?: () => void;
  /** lets the page drop a suggestion straight into the box */
  fillRef?: React.RefObject<((text: string, photo?: boolean) => void) | null>;
}) {
  const [text, setText] = useState("");
  const [image, setImage] = useState<string | null>(null);
  const [listening, setListening] = useState(false);
  const [level, setLevel] = useState(0);
  const [micReady, setMicReady] = useState(false);
  const [menu, setMenu] = useState(false);
  const [armed, setArmed] = useState<Command | null>(null);

  const field = useRef<HTMLTextAreaElement>(null);
  const file = useRef<HTMLInputElement>(null);
  const listener = useRef<Listener | null>(null);
  const committed = useRef("");

  useEffect(() => setMicReady(canTranscribe()), []);
  useEffect(() => () => listener.current?.stop(), []);

  useEffect(() => {
    if (!fillRef) return;
    fillRef.current = (t: string, photo?: boolean) => {
      if (photo) return file.current?.click();
      setText(t);
      field.current?.focus();
    };
  }, [fillRef]);

  // grow with the content, but never eat the screen
  useEffect(() => {
    const el = field.current;
    if (!el) return;
    el.style.height = "auto";
    el.style.height = `${Math.min(el.scrollHeight, 140)}px`;
  }, [text]);

  // a screenshot should never require finding a button first
  useEffect(() => {
    const onPaste = (e: ClipboardEvent) => {
      const img = Array.from(e.clipboardData?.files ?? []).find((f) =>
        f.type.startsWith("image/")
      );
      if (img) {
        e.preventDefault();
        setImage(URL.createObjectURL(img));
      }
    };
    window.addEventListener("paste", onPaste);
    return () => window.removeEventListener("paste", onPaste);
  }, []);

  async function toggleMic() {
    if (listening) {
      listener.current?.stop();
      listener.current = null;
      setListening(false);
      setLevel(0);
      return;
    }
    committed.current = text.trim() ? text.trim() + " " : "";
    setListening(true);
    listener.current = await startListening({
      onLevel: setLevel,
      // finals commit; partials render on top, so a revision replaces the
      // guess instead of stacking on it
      onPartial: (t) => setText((committed.current + t).trim()),
      onFinal: (t) => {
        committed.current = committed.current + t + " ";
        setText(committed.current.trim());
      },
      onError: () => {
        listener.current?.stop();
        listener.current = null;
        setListening(false);
        setLevel(0);
      },
    });
  }

  const canSend = !!text.trim() || !!image;

  function send() {
    if (!canSend) return;
    if (listening) toggleMic();
    onSend({ text: text.trim(), imageUrl: image ?? undefined, intent: armed?.intent });
    setText("");
    setImage(null);
    setArmed(null);
    committed.current = "";
  }

  function pick(c: Command) {
    setMenu(false);
    if (c.photo) return file.current?.click();
    setArmed(c);
    field.current?.focus();
  }

  return (
    <div className="relative rounded-[22px] bg-raised p-2">
      {menu && <CommandMenu onPick={pick} onClose={() => setMenu(false)} />}

      {/* An armed command is visible and removable — a hidden mode that
          silently changes what Send does is worse than no mode at all. */}
      {armed && (
        <button
          type="button"
          onClick={() => setArmed(null)}
          className="mb-2 ml-1 flex items-center gap-1.5 rounded-full bg-citron px-3 py-1 text-[13px] font-medium text-ink"
        >
          {armed.label}
          <XMarkIcon className="size-3.5 stroke-2" />
        </button>
      )}
      {image && (
        <div className="mb-2 flex items-center gap-3 rounded-[16px] bg-line px-3 py-2">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={image} alt="" className="size-10 rounded-md object-cover" />
          <span className="flex-1 text-[14px] text-paper">Screenshot</span>
          <button type="button" onClick={() => setImage(null)} aria-label="Remove">
            <XMarkIcon className="size-5 text-muted" />
          </button>
        </div>
      )}

      <div className="flex items-end gap-1.5">
        <button
          type="button"
          onClick={() => setMenu((m) => !m)}
          aria-label="Commands"
          aria-expanded={menu}
          aria-haspopup="menu"
          className="grid size-10 shrink-0 place-items-center rounded-full text-muted transition-transform duration-[120ms]"
          style={{ transform: menu ? "rotate(45deg)" : "none" }}
        >
          <PlusIcon className="size-[23px] stroke-2" />
        </button>

        <textarea
          ref={field}
          value={text}
          onChange={(e) => setText(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter" && !e.shiftKey) {
              e.preventDefault();
              send();
            }
          }}
          rows={1}
          placeholder={listening ? "Listening…" : (armed?.placeholder ?? "Message noor")}
          className="max-h-[140px] min-h-[40px] flex-1 resize-none bg-transparent py-2 text-[16px] leading-[1.4] text-paper outline-none placeholder:text-muted"
        />

        {micReady && !canSend && (
          <button
            type="button"
            onClick={toggleMic}
            aria-label={listening ? "Stop listening" : "Dictate"}
            aria-pressed={listening}
            className="grid size-10 shrink-0 place-items-center rounded-full transition-colors"
            style={{
              background: listening ? "var(--color-citron)" : "transparent",
              // driven by real amplitude — it only moves when you actually speak
              boxShadow: listening
                ? `0 0 0 ${2 + level * 10}px color-mix(in srgb, var(--color-citron) 20%, transparent)`
                : "none",
            }}
          >
            <MicrophoneIcon
              className={`size-[21px] ${listening ? "text-ink" : "text-muted"}`}
            />
          </button>
        )}

        {/* The orb is the button for the mode it opens — a miniature of the
            thing that fills the screen when you tap it. */}
        {onVoice && !canSend && (
          <button
            type="button"
            onClick={onVoice}
            aria-label="Talk to noor"
            className="grid size-10 shrink-0 place-items-center rounded-full"
          >
            <Orb level={0} state="speaking" className="size-[26px]" />
          </button>
        )}

        {canSend && (
          <button
            type="button"
            onClick={send}
            aria-label="Send"
            className="grid size-10 shrink-0 place-items-center rounded-full bg-citron"
          >
            <ArrowUpIcon className="size-5 stroke-2 text-ink" />
          </button>
        )}
      </div>

      <input
        ref={file}
        type="file"
        accept="image/*"
        hidden
        onChange={(e) => {
          const f = e.target.files?.[0];
          if (f) setImage(URL.createObjectURL(f));
          e.target.value = "";
        }}
      />
    </div>
  );
}
