// Ask noor's API calls. Phase 2: answers come back whole; streaming is phase 3.

import { api } from "./api";
import type { ChatDTO, ChatMessageDTO, ChatSummaryDTO } from "@shared/types";

export const listChats = () => api<{ chats: ChatSummaryDTO[] }>("/chats").then((r) => r.chats);
export const getChat = (id: string) => api<ChatDTO>(`/chats/${id}`);
/** A new chat. With itemId it is a chat ABOUT that save (a card's owl button). */
export const createChat = (itemId?: string) =>
  api<{ id: string }>("/chats", { method: "POST", body: JSON.stringify(itemId ? { itemId } : {}) }).then((r) => r.id);
export const sendMessage = (id: string, text: string) =>
  api<{ message: ChatMessageDTO }>(`/chats/${id}/messages`, { method: "POST", body: JSON.stringify({ text }) })
    .then((r) => r.message);

export type Block =
  | { kind: "text"; text: string; suggestion: boolean }
  | { kind: "list"; items: string[] };

const BULLET = /^\s*(?:[-*•]|\d+[.)])\s+/;

/**
 * An answer's text as blocks, citation markers removed (the cited saves show as
 * cards instead). The model is told to write plain prose, but it sometimes
 * writes "* item" bullets anyway, so lines that start with a bullet become a
 * list rather than leaking raw asterisks. A paragraph starting "Suggestion:" is
 * a recommendation and is rendered as one (spec §5, rule 4).
 */
export function blocks(content: string): Block[] {
  const out: Block[] = [];
  const paras = content.replace(/\s*\[#\d{1,4}\]/g, "").split(/\n\s*\n/).map((p) => p.trim()).filter(Boolean);
  for (const p of paras) {
    const lines = p.split("\n").map((l) => l.trim()).filter(Boolean);
    // a run of bullet lines (possibly after a lead-in line) becomes a list
    const firstBullet = lines.findIndex((l) => BULLET.test(l));
    if (firstBullet >= 0 && lines.slice(firstBullet).every((l) => BULLET.test(l))) {
      if (firstBullet > 0) out.push({ kind: "text", text: lines.slice(0, firstBullet).join("\n"), suggestion: false });
      out.push({ kind: "list", items: lines.slice(firstBullet).map((l) => l.replace(BULLET, "")) });
      continue;
    }
    const suggestion = /^suggestion:/i.test(p);
    out.push({ kind: "text", text: suggestion ? p.replace(/^suggestion:\s*/i, "") : p, suggestion });
  }
  return out;
}

/** "**bold**" → segments, so it renders as <strong> without injecting HTML. */
export function inline(text: string): { text: string; bold: boolean }[] {
  return text.split(/(\*\*[^*\n]+\*\*)/g).filter(Boolean).map((s) =>
    s.startsWith("**") && s.endsWith("**") ? { text: s.slice(2, -2), bold: true } : { text: s.replace(/\*\*/g, ""), bold: false },
  );
}
