"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { getVoiceEnabled, setVoiceEnabled } from "@/lib/prefs";
import { saveProfile } from "@/lib/profile";
import { extract } from "@/lib/extract";
import { VoiceMode } from "./voice-mode";
import { TextMode } from "./text-mode";
import { Reveal } from "./reveal";
import type { Answers } from "./steps";

// Two genuinely different onboardings, chosen back on /hello:
//   voice → an orb-led conversation that moves on by itself
//   text  → one question at a time, typed or tapped
// Both produce the same answers and end in the same reveal.

export default function Talk() {
  const router = useRouter();
  const [mode, setMode] = useState<"voice" | "text" | null>(null);
  const [answers, setAnswers] = useState<Answers | null>(null);

  // read on the client only — prefs live in localStorage, and guessing on the
  // server would flash the wrong mode
  useEffect(() => setMode(getVoiceEnabled() ? "voice" : "text"), []);

  function finish(a: Answers) {
    saveProfile({
      name: a.name ?? "",
      purpose: a.purpose ?? "",
      focusAreas: a.focus ?? "",
    });
    setAnswers(a);
  }

  if (answers) {
    return (
      <Reveal
        answers={answers}
        result={extract(answers.oneThing ?? "")}
        onDone={() => router.push("/app")}
      />
    );
  }

  if (mode === null) return <main className="min-h-[100svh] bg-citron" />;

  return mode === "voice" ? (
    <VoiceMode
      onComplete={finish}
      onSwitchToText={() => {
        setVoiceEnabled(false);
        setMode("text");
      }}
    />
  ) : (
    <TextMode
      onComplete={finish}
      onSwitchToVoice={() => {
        setVoiceEnabled(true);
        setMode("voice");
      }}
    />
  );
}
