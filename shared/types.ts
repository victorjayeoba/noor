// The API contract, imported by both the Next.js app and the server. Types plus
// one constant list — nothing here may need a build step.

/** product.md open question 1, answered: fixed. Its one job is a WHERE clause. */
export const INTERESTS = [
  "career", "study", "money", "fitness", "cooking",
  "travel", "tech", "style", "music", "home",
] as const;
export type Interest = (typeof INTERESTS)[number];

export type Door = "watch" | "do" | "know";
export type Status = "pending" | "reading" | "ready" | "failed";
export type Filter = "all" | "deadlines" | "do" | "watch" | "know";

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
  summary: string | null;
  tags: string[] | null;
  door: Door | null;        // null = degraded read; render as know
  action: string | null;
  dueAt: string | null;
  dateConfidence: string | null;
  dateLabel: string | null;
  sourceUrl: string | null;
  requirements: string[] | null;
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

export type TodayDTO = { items: ItemDTO[]; streak: number; backlog: number };
