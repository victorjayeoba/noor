// What a video says out loud. yt-dlp pulls the first 5 minutes of AUDIO only
// (never the picture), Groq's Whisper transcribes it, the temp dir is deleted.
// Originals are never stored. Needs `yt-dlp` and `ffmpeg` on PATH.
// ponytail: Groq free tier. If it changes, whisper.cpp on the box takes audio in and gives text back the same way.

import { execFile } from "node:child_process";
import { promisify } from "node:util";
import { mkdtemp, readdir, rm } from "node:fs/promises";
import { createReadStream } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import OpenAI from "openai";

const exec = promisify(execFile);
const MAX_SECONDS = 300;

/** null on a photo post, a missing key, or any failure — the caption-and-cover reading stands. */
export async function transcribe(url: string): Promise<string | null> {
  const key = process.env.GROQ_API_KEY;
  if (!key) return null; // never let the SDK fall back to another env key

  const dir = await mkdtemp(join(tmpdir(), "noor-"));
  try {
    // Args array, never a template string. `--` so a URL can never be read as a flag.
    await exec("yt-dlp", [
      "-x", "-f", "bestaudio/best", "--no-playlist",
      "--download-sections", `*0-${MAX_SECONDS}`,
      "--max-filesize", "25M",
      "-o", join(dir, "a.%(ext)s"),
      "--", url,
    ], { timeout: 120_000 });

    const file = (await readdir(dir)).find((f) => !f.endsWith(".part"));
    if (!file) return null;

    const groq = new OpenAI({ apiKey: key, baseURL: "https://api.groq.com/openai/v1" });
    const t = await groq.audio.transcriptions.create({ file: createReadStream(join(dir, file)), model: "whisper-large-v3-turbo" });
    return t.text.trim() || null;
  } catch (err) {
    // "no video in this post" on photo posts lands here too, and that's expected.
    console.warn("transcribe skipped:", String(err).split("\n")[0].slice(0, 200));
    return null;
  } finally {
    await rm(dir, { recursive: true, force: true });
  }
}
