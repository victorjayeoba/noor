// The voice seam — docs/trd.md §8.
//
// M0 uses the browser's own SpeechRecognition for the transcript. M3 replaces
// the body of `startListening` with a Cartesia STT WebSocket, which is why
// browser support does not matter long-term. Nothing outside this file changes.
//
// The level meter is NOT stubbed. It reads real amplitude off the mic through
// an AnalyserNode, so the "you are talking" indicator is honest from day one
// even where transcription is unavailable.

export type Listener = { stop: () => void };

type Recognition = {
  continuous: boolean;
  interimResults: boolean;
  lang: string;
  start: () => void;
  stop: () => void;
  onresult: ((e: SpeechResultEvent) => void) | null;
  onerror: ((e: { error: string }) => void) | null;
  onend: (() => void) | null;
};

type SpeechResultEvent = {
  resultIndex: number;
  results: ArrayLike<
    ArrayLike<{ transcript: string }> & { isFinal: boolean }
  >;
};

function recognitionCtor(): (new () => Recognition) | null {
  if (typeof window === "undefined") return null;
  const w = window as unknown as {
    SpeechRecognition?: new () => Recognition;
    webkitSpeechRecognition?: new () => Recognition;
  };
  return w.SpeechRecognition ?? w.webkitSpeechRecognition ?? null;
}

/** Transcription available in this browser. The level meter works regardless. */
export function canTranscribe(): boolean {
  return recognitionCtor() !== null;
}

export async function startListening(opts: {
  onLevel: (level: number) => void;
  onPartial: (text: string) => void;
  onFinal: (text: string) => void;
  onError: (message: string) => void;
}): Promise<Listener> {
  let stream: MediaStream | null = null;
  let ctx: AudioContext | null = null;
  let raf = 0;
  let recog: Recognition | null = null;
  let stopped = false;

  try {
    stream = await navigator.mediaDevices.getUserMedia({ audio: true });
  } catch {
    opts.onError("Noor needs microphone access to listen.");
    return { stop: () => {} };
  }

  // --- real amplitude, for the indicator -----------------------------------
  ctx = new AudioContext();
  const source = ctx.createMediaStreamSource(stream);
  const analyser = ctx.createAnalyser();
  analyser.fftSize = 512;
  source.connect(analyser);
  const buf = new Uint8Array(analyser.frequencyBinCount);

  const tick = () => {
    analyser.getByteTimeDomainData(buf);
    // RMS around the 128 midpoint, scaled into a usable 0..1
    let sum = 0;
    for (let i = 0; i < buf.length; i++) {
      const v = (buf[i] - 128) / 128;
      sum += v * v;
    }
    const rms = Math.sqrt(sum / buf.length);
    opts.onLevel(Math.min(1, rms * 3.2));
    raf = requestAnimationFrame(tick);
  };
  raf = requestAnimationFrame(tick);

  // --- transcript, where the browser offers one ----------------------------
  const Ctor = recognitionCtor();
  if (Ctor) {
    recog = new Ctor();
    recog.continuous = true;
    recog.interimResults = true;
    recog.lang = "en-US";
    recog.onresult = (e) => {
      let partial = "";
      for (let i = e.resultIndex; i < e.results.length; i++) {
        const r = e.results[i];
        const text = r[0].transcript;
        if (r.isFinal) opts.onFinal(text.trim());
        else partial += text;
      }
      if (partial) opts.onPartial(partial.trim());
    };
    recog.onerror = (e) => {
      if (e.error !== "aborted" && e.error !== "no-speech")
        opts.onError("Couldn't catch that.");
    };
    // Chrome ends the session on its own; restart until we say stop
    recog.onend = () => {
      if (!stopped) {
        try {
          recog?.start();
        } catch {}
      }
    };
    try {
      recog.start();
    } catch {
      recog = null;
    }
  }

  return {
    stop: () => {
      stopped = true;
      cancelAnimationFrame(raf);
      try {
        recog?.stop();
      } catch {}
      stream?.getTracks().forEach((t) => t.stop());
      void ctx?.close();
      opts.onLevel(0);
    },
  };
}

// --- speaking out ---------------------------------------------------------
// M0 stand-in for Cartesia TTS (docs/trd.md §8). speechSynthesis is free and
// ships today; M3 swaps this body for the Cartesia socket, which also returns
// word-level timestamps so captions can land with the audio instead of guessing.

export function canSpeak(): boolean {
  return typeof window !== "undefined" && "speechSynthesis" in window;
}

export function cancelSpeech() {
  if (canSpeak()) window.speechSynthesis.cancel();
}

export function speak(text: string): Promise<void> {
  if (!canSpeak()) return Promise.resolve();
  return new Promise((resolve) => {
    window.speechSynthesis.cancel();
    const u = new SpeechSynthesisUtterance(text);
    u.rate = 1.02;
    u.pitch = 1;
    u.onend = () => resolve();
    u.onerror = () => resolve();       // never strand the flow on a TTS failure
    window.speechSynthesis.speak(u);
  });
}
