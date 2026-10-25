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

/**
 * An answer's text split into paragraphs, citation markers removed (the cited
 * saves show as cards instead). A paragraph starting "Suggestion:" is a
 * recommendation, and is rendered as one — the model is told to label every
 * suggestion this way (spec §5, rule 4).
 */
export function paragraphs(content: string): { text: string; suggestion: boolean }[] {
  return content
    .replace(/\s*\[#\d{1,4}\]/g, "")
    .split(/\n\s*\n/)
    .map((p) => p.trim())
    .filter(Boolean)
    .map((p) => {
      const suggestion = /^suggestion:/i.test(p);
      return { text: suggestion ? p.replace(/^suggestion:\s*/i, "") : p, suggestion };
    });
}
