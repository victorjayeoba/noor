// Caption, author and image for a public post. No account, no key, no vendor.
// Instagram's endpoint is the undocumented one embed.js uses — it powers every
// public Instagram embed, which is why it keeps working, but it has no contract.

import { execFile } from "node:child_process";
import { promisify } from "node:util";

const exec = promisify(execFile);

export type Acquired = {
  caption: string;
  author: string | null;
  thumbnail: string | null;
  mediaType: "photo" | "video" | "text";
};

export function detectPlatform(url: string): string {
  try {
    const h = new URL(url).hostname.replace(/^www\./, "");
    if (/(^|\.)instagram\.com$/.test(h)) return "instagram";
    if (/(^|\.)tiktok\.com$/.test(h)) return "tiktok";
    if (/(^|\.)(x\.com|twitter\.com)$/.test(h)) return "x";
    return "web";
  } catch {
    return "web";
  }
}

/**
 * Social share links carry a per-share tracking code (?igsh=…, ?s=20), so the
 * same post shared twice would save twice. Web links keep their query: it can
 * be the page itself (YouTube's ?v=).
 */
export function canonicalUrl(url: string): string {
  if (detectPlatform(url) === "web") return url;
  const u = new URL(url);
  u.search = "";
  u.hash = "";
  return u.toString();
}

/** X returns no `title` — the text is inside the blockquote's first <p>. */
export function tweetTextFromHtml(html: string): string | null {
  const m = html.match(/<p[^>]*>([\s\S]*?)<\/p>/);
  if (!m) return null;
  const text = m[1]
    .replace(/<br\s*\/?>/gi, "\n")
    .replace(/<[^>]+>/g, "")
    .replace(/&amp;/g, "&").replace(/&lt;/g, "<").replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"').replace(/&#39;/g, "'")
    .trim();
  return text || null;
}

async function fetchJson(url: string): Promise<Record<string, unknown>> {
  const res = await fetch(url, { signal: AbortSignal.timeout(10_000), headers: { "user-agent": "noor/1.0" } });
  if (!res.ok) throw new Error(`oembed ${res.status}`); // never an empty caption
  return (await res.json()) as Record<string, unknown>;
}

const str = (v: unknown): string | null => (typeof v === "string" && v.trim() ? v.trim() : null);

export async function acquire(url: string, platform: string): Promise<Acquired> {
  const q = encodeURIComponent(url);

  if (platform === "instagram") {
    const j = await fetchJson(`https://www.instagram.com/api/v1/oembed/?url=${q}`);
    const caption = str(j.title);
    if (!caption) throw new Error("instagram: no caption in response");
    return {
      caption, author: str(j.author_name), thumbnail: str(j.thumbnail_url),
      mediaType: /\/reels?\//.test(url) ? "video" : "photo",
    };
  }

  if (platform === "tiktok") {
    const j = await fetchJson(`https://www.tiktok.com/oembed?url=${q}`);
    const caption = str(j.title);
    if (!caption) return tiktokViaYtDlp(url);
    return { caption, author: str(j.author_name), thumbnail: str(j.thumbnail_url), mediaType: "video" };
  }

  if (platform === "x") {
    const j = await fetchJson(`https://publish.x.com/oembed?url=${q}`);
    const caption = tweetTextFromHtml(String(j.html ?? ""));
    if (!caption) throw new Error("x: no text in blockquote");
    return { caption, author: str(j.author_name), thumbnail: null, mediaType: "text" };
  }

  throw new Error(`no oembed path for ${platform}`);
}

/** TikTok's oEmbed stopped returning title, author and thumbnail (2026-12-03). yt-dlp reads the same public post. */
async function tiktokViaYtDlp(url: string): Promise<Acquired> {
  // Args array, never a template string. `--` so a URL can never be read as a flag.
  const { stdout } = await exec("yt-dlp", ["-j", "--skip-download", "--no-playlist", "--", url], {
    timeout: 60_000,
    maxBuffer: 20 * 1024 * 1024,
  });
  const j = JSON.parse(stdout) as Record<string, unknown>;
  const caption = str(j.description) ?? str(j.title);
  if (!caption) throw new Error("tiktok: no caption in response");
  return { caption, author: str(j.uploader), thumbnail: str(j.thumbnail), mediaType: "video" };
}
