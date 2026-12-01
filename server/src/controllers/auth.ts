// /auth — email + password, password reset. Google sign-in is "coming soon".
// When it returns, re-link carefully: a password account's email was never
// verified, so Google proving ownership must drop the password (pre-hijacking).

import { Router } from "express";
import { and, eq, isNull, sql } from "drizzle-orm";
import { z } from "zod";
import { hash, verify } from "@node-rs/argon2";
import { db } from "../models/index.ts";
import { users, sessions, passwordResets } from "../models/schema.ts";
import { startSession, endSession, sha256, randomToken } from "../lib/session.ts";
import { tooMany } from "../lib/rate-limit.ts";
import { isZone } from "../lib/zone.ts";
import { sendMail } from "../services/mail.ts";

const APP = process.env.APP_ORIGIN!;
export const auth = Router();

const Creds = z.object({ email: z.string().email().max(254).transform((s) => s.toLowerCase()), password: z.string().min(8).max(200) });
const DUMMY = await hash("timing-equaliser"); // so "no such user" costs the same as "wrong password"

auth.post("/signup", async (req, res) => {
  const p = Creds.extend({ name: z.string().max(80).optional(), timezone: z.string().refine(isZone) }).safeParse(req.body);
  if (!p.success) { res.status(400).json({ error: "bad input" }); return; }
  if (tooMany(`signup:${req.ip}`, 5)) { res.status(429).json({ error: "slow down" }); return; }
  const [u] = await db.insert(users).values({
    email: p.data.email,
    passwordHash: await hash(p.data.password), // argon2id by default
    name: p.data.name ?? null,
    timezone: p.data.timezone,
    captureTokenHash: sha256(randomToken()), // replaced when onboarding reveals one
  }).onConflictDoNothing().returning({ id: users.id });
  if (!u) { res.status(409).json({ error: "An account with that email exists." }); return; }
  await startSession(res, u.id);
  res.status(201).json({ ok: true });
});

auth.post("/login", async (req, res) => {
  const p = Creds.safeParse(req.body);
  // Per IP first: per IP+email alone lets one IP spray many accounts, and fill the counter map until it resets.
  if (tooMany(`login-ip:${req.ip}`, 30) || !p.success || tooMany(`login:${req.ip}:${p.data.email}`, 10)) { res.status(401).json({ error: "That didn't work." }); return; }
  const [u] = await db.select({ id: users.id, h: users.passwordHash }).from(users).where(eq(users.email, p.data.email));
  const ok = await verify(u?.h ?? DUMMY, p.data.password);
  if (!u?.h || !ok) { res.status(401).json({ error: "That didn't work." }); return; } // never say which half
  await startSession(res, u.id);
  res.json({ ok: true });
});

auth.post("/logout", async (req, res) => { await endSession(req, res); res.json({ ok: true }); });

auth.post("/forgot", async (req, res) => {
  const p = z.object({ email: z.string().email().transform((s) => s.toLowerCase()) }).safeParse(req.body);
  res.json({ ok: true }); // same answer whether or not the account exists
  // Per IP too, or one IP can send reset mail to any number of addresses.
  if (!p.success || tooMany(`forgot-ip:${req.ip}`, 10, 60 * 60_000) || tooMany(`forgot:${p.data.email}`, 3, 60 * 60_000)) return;
  const [u] = await db.select({ id: users.id }).from(users).where(eq(users.email, p.data.email));
  if (!u) return;
  const token = randomToken();
  await db.insert(passwordResets).values({ id: sha256(token), userId: u.id, expiresAt: new Date(Date.now() + 60 * 60_000) });
  await sendMail(p.data.email, "Reset your Noor password", `Reset it here — the link works for an hour:\n\n${APP}/reset?token=${token}`).catch(console.error);
});

auth.post("/reset", async (req, res) => {
  const p = z.object({ token: z.string(), password: z.string().min(8).max(200) }).safeParse(req.body);
  if (!p.success) { res.status(400).json({ error: "bad input" }); return; }
  const [r] = await db.update(passwordResets).set({ usedAt: new Date() })
    .where(and(eq(passwordResets.id, sha256(p.data.token)), isNull(passwordResets.usedAt), sql`${passwordResets.expiresAt} > now()`))
    .returning({ userId: passwordResets.userId });
  if (!r) { res.status(400).json({ error: "That link has expired." }); return; }
  await db.update(users).set({ passwordHash: await hash(p.data.password) }).where(eq(users.id, r.userId));
  await db.delete(sessions).where(eq(sessions.userId, r.userId)); // sign out everywhere
  await startSession(res, r.userId);
  res.json({ ok: true });
});
