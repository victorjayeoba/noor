// The API contract, imported by both the Next.js app and the server. Types plus
// one constant list — nothing here may need a build step.

/** product.md open question 1, answered: fixed. Its one job is a WHERE clause. */
export const INTERESTS = [
  "career", "study", "money", "fitness", "cooking",
  "travel", "tech", "style", "music", "home",
] as const;
export type Interest = (typeof INTERESTS)[number];

// "watch" is retired (2026-10-25): a video becomes a do with its key points, or
// a know. It stays in the type only so a row read before the change still renders.
export type Door = "watch" | "do" | "know";
export type Status = "pending" | "reading" | "ready" | "failed";
export type Filter = "all" | "deadlines" | "do" | "watch" | "know";
/** quick ≤ 15 min · medium ≤ 2 h · big */
export type Effort = "quick" | "medium" | "big";

export type ItemDTO = {
  id: string;
  kind: "link" | "note";
  source: string;
  mediaType: "photo" | "video" | "text" | null;
  url: string | null;
  thumbnail: string | null; // API path; prefix with NEXT_PUBLIC_API_URL
  author: string | null;
  caption: string | null;
  transcript: string | null; // what the video says, first 5 minutes
  userNote: string | null;
  status: Status;
  title: string;
  summary: string | null;   // why it matters, one sentence
  keyPoints: string[] | null; // up to 3 takeaways
  tags: string[] | null;
  door: Door | null;        // null = degraded read; render as know
  action: string | null;
  dueAt: string | null;
  dateConfidence: string | null;
  dateLabel: string | null;
  sourceUrl: string | null;
  requirements: string[] | null;
  /** where to act. foundBy "search": found on the web, not stated by the post — always shown as such */
  links: { label: string; url: string; foundBy: "post" | "search" }[] | null;
  effort: Effort | null;
  doneAt: string | null;
  useful: boolean | null;
  dismissedAt: string | null;
  demotedAt: string | null;
  createdAt: string;
};

export type Me = {
  id: string;
  email: string;
  name: string | null;
  timezone: string;
  interests: Interest[];
  onboarded: boolean;
  streak: number;
};

/** items: the ranked open action points (up to 30); the screen groups them. */
export type TodayDTO = { items: ItemDTO[]; streak: number; backlog: number; interests: Interest[] };

// --- Ask noor -----------------------------------------------------------------
// docs/superpowers/specs/2026-10-25-ask-noor-chat-design.md §7

export type ChatSummaryDTO = { id: string; title: string; updatedAt: string };

/** content keeps [#n] citation markers; `items` are the cited saves, in order. */
export type ChatMessageDTO = {
  id: string;
  role: "user" | "assistant";
  content: string;
  createdAt: string;
  items: ItemDTO[];
};

/** origin: the save this chat is about, when opened from a card's owl button. */
export type ChatDTO = { id: string; title: string; origin: ItemDTO | null; messages: ChatMessageDTO[] };
