// M0 stub for users.voice_enabled (docs/trd.md §3). Becomes a column in M1;
// lib/voice.ts reads it to decide whether to open the Cartesia TTS socket.

const KEY = "noor.voice";

export function getVoiceEnabled(): boolean {
  if (typeof window === "undefined") return true;
  try {
    return window.localStorage.getItem(KEY) !== "off";
  } catch {
    return true;
  }
}

export function setVoiceEnabled(on: boolean) {
  try {
    window.localStorage.setItem(KEY, on ? "on" : "off");
  } catch {
    // non-fatal — the conversation works in text either way
  }
}
