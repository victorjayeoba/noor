// Every table. Mirrors docs/product.md "Schema", plus the auth tables it implies.

import { sql } from "drizzle-orm";
import {
  pgTable, uuid, text, integer, bigint, boolean, date, timestamp, index, uniqueIndex, unique, jsonb,
} from "drizzle-orm/pg-core";

export const users = pgTable("users", {
  id: uuid("id").primaryKey().defaultRandom(),
  email: text("email").notNull().unique(),            // always lowercased on write
  passwordHash: text("password_hash"),
  name: text("name"),
  timezone: text("timezone").notNull().default("UTC"), // streaks and reminders live in THIS zone
  interests: text("interests").array().notNull().default(sql`'{}'`),
  captureTokenHash: text("capture_token_hash").notNull().unique(), // sha256 — the plain token is shown once
  onboardedAt: timestamp("onboarded_at", { withTimezone: true }),
  streakCount: integer("streak_count").notNull().default(0),
  streakOn: date("streak_on"),                        // last day accounted for, user's zone
  streakAdvanced: boolean("streak_advanced").notNull().default(false), // did streak_on advance, or only hold?
  capturesToday: integer("captures_today").notNull().default(0),
  capturesOn: date("captures_on"),
  chatsToday: integer("chats_today").notNull().default(0), // Ask noor messages, same reset as captures
  chatsOn: date("chats_on"),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

export const sessions = pgTable("sessions", {
  id: text("id").primaryKey(), // sha256 of the cookie value — a DB leak is not a session leak
  userId: uuid("user_id").notNull().references(() => users.id, { onDelete: "cascade" }),
  expiresAt: timestamp("expires_at", { withTimezone: true }).notNull(),
});

export const passwordResets = pgTable("password_resets", {
  id: text("id").primaryKey(), // sha256 of the emailed token
  userId: uuid("user_id").notNull().references(() => users.id, { onDelete: "cascade" }),
  expiresAt: timestamp("expires_at", { withTimezone: true }).notNull(),
  usedAt: timestamp("used_at", { withTimezone: true }),
});

export const items = pgTable(
  "items",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    userId: uuid("user_id").notNull().references(() => users.id, { onDelete: "cascade" }),

    // capture
    kind: text("kind").notNull(),            // link | note
    source: text("source").notNull(),        // instagram | tiktok | x | web | note
    mediaType: text("media_type"),           // photo | video | text
    url: text("url"),
    thumbnail: text("thumbnail"),            // API path to the stored image, or null
    author: text("author"),
    caption: text("caption"),                // the platform's words
    transcript: text("transcript"),          // what the video says, first 5 minutes
    userNote: text("user_note"),             // yours. weighted highest in search.

    // what the AI found
    status: text("status").notNull().default("pending"), // pending | reading | ready | failed
    title: text("title").notNull().default(""),
    summary: text("summary"),                // why it matters, one sentence
    keyPoints: text("key_points").array(),   // up to 3 takeaways, so the video never needs rewatching
    tags: text("tags").array(),
    door: text("door"),                      // do | know — null only on a degraded read. (watch retired 2026-10-25)
    action: text("action"),                  // null when door = 'know'
    actionAi: text("action_ai"),             // what the model wrote. diff vs action = extraction error.

    // the deadline, only when the source states one
    dueAt: timestamp("due_at", { withTimezone: true }),
    dateConfidence: text("date_confidence"), // high | medium | low | none
    dateLabel: text("date_label"),           // the exact source phrase
    sourceUrl: text("source_url"),           // the official page the deadline was confirmed on
    requirements: text("requirements").array(),
    // what you need to act: [{ label, url, foundBy: "post" | "search" }]. A
    // "search" link was found on the web, never stated by the post — shown as such.
    links: jsonb("links").$type<{ label: string; url: string; foundBy: "post" | "search" }[]>(),
    effort: text("effort"),                  // quick (≤15 min) | medium (≤2 h) | big — for Today's quick wins

    // what you did about it
    doneAt: timestamp("done_at", { withTimezone: true }),
    useful: boolean("useful"),               // null = skipped
    dismissedAt: timestamp("dismissed_at", { withTimezone: true }), // "not for me"
    demotedAt: timestamp("demoted_at", { withTimezone: true }),     // the 14-day drain

    // the queue — docs/infrastructure.md §7
    attempts: integer("attempts").notNull().default(0),
    nextAttemptAt: timestamp("next_attempt_at", { withTimezone: true }).defaultNow(),
    lastError: text("last_error"),

    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    // the same reel shared twice is one save, not two
    uniqueIndex("items_user_url").on(t.userId, t.url).where(sql`url is not null`),
    index("items_user_recent").on(t.userId, t.createdAt.desc()),
    index("items_claim").on(t.status, t.nextAttemptAt),
  ]
);

export const reminders = pgTable(
  "reminders",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    itemId: uuid("item_id").notNull().references(() => items.id, { onDelete: "cascade" }),
    fireAt: timestamp("fire_at", { withTimezone: true }).notNull(),
    sentAt: timestamp("sent_at", { withTimezone: true }),
  },
  (t) => [
    unique("reminders_once").on(t.itemId, t.fireAt), // idempotency at the schema level
    // partial: only unsent rows, so it stays small forever
    index("reminders_due").on(t.fireAt).where(sql`sent_at is null`),
  ]
);

export const pushSubscriptions = pgTable("push_subscriptions", {
  id: uuid("id").primaryKey().defaultRandom(),
  userId: uuid("user_id").notNull().references(() => users.id, { onDelete: "cascade" }),
  endpoint: text("endpoint").notNull().unique(),
  p256dh: text("p256dh").notNull(),
  auth: text("auth").notNull(),
});

/** The global breaker's meter. One row per UTC day. */
export const spend = pgTable("spend", {
  day: date("day").primaryKey(),
  micros: bigint("micros", { mode: "number" }).notNull().default(0), // micro-dollars
});

/** Ask noor. docs/superpowers/specs/2026-10-25-ask-noor-chat-design.md. Kept forever. */
export const chats = pgTable(
  "chats",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    userId: uuid("user_id").notNull().references(() => users.id, { onDelete: "cascade" }),
    title: text("title").notNull().default("New chat"),
    itemId: uuid("item_id").references(() => items.id, { onDelete: "set null" }), // opened from this save's owl button
    summary: text("summary"),                       // rolling recap of turns that left the window
    summarisedThrough: uuid("summarised_through"),  // last chat_messages.id folded into summary
    // Every save the model has been shown in this chat, in order of first
    // appearance. A save's citation number is its position + 1, so [#3] means
    // the same save for the whole life of the chat.
    register: uuid("register").array().notNull().default(sql`'{}'`),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [index("chats_user_recent").on(t.userId, t.updatedAt.desc())]
);

export const chatMessages = pgTable(
  "chat_messages",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    chatId: uuid("chat_id").notNull().references(() => chats.id, { onDelete: "cascade" }),
    userId: uuid("user_id").notNull().references(() => users.id, { onDelete: "cascade" }), // scoped twice, on purpose
    role: text("role").notNull(),                   // user | assistant
    content: text("content").notNull(),             // assistant: [#n] markers kept
    itemIds: uuid("item_ids").array(),              // saves cited, after the citation check
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [index("chat_messages_chat").on(t.chatId, t.createdAt)]
);

export type ItemRow = typeof items.$inferSelect;
export type UserRow = typeof users.$inferSelect;
