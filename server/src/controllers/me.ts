// /me — the signed-in account. Every route here requires a session.

import { Router } from "express";
import { eq } from "drizzle-orm";
import { z } from "zod";
import { db } from "../models/index.ts";
import { users, pushSubscriptions } from "../models/schema.ts";
import { COOKIE, cookieOpts, requireUser, sha256, randomToken, uid } from "../lib/session.ts";
import { isZone } from "../lib/zone.ts";
import { streakFor } from "../services/streak.ts";
import { INTERESTS } from "../../../shared/types.ts";

export const me = Router();
me.use(requireUser);

me.get("/", async (_req, res) => {
  const { user: u, streak } = await streakFor(uid(res));
  res.json({ id: u.id, email: u.email, name: u.name, timezone: u.timezone, interests: u.interests, onboarded: !!u.onboardedAt, streak: streak.count });
});

me.patch("/", async (req, res) => {
  const p = z.object({
    name: z.string().max(80).nullable().optional(),
    timezone: z.string().refine(isZone).optional(),
    interests: z.array(z.enum(INTERESTS)).max(INTERESTS.length).optional(),
    onboarded: z.literal(true).optional(),
  }).safeParse(req.body);
  if (!p.success) { res.status(400).json({ error: "bad input" }); return; }
  const { onboarded, ...rest } = p.data;
  await db.update(users).set({ ...rest, ...(onboarded ? { onboardedAt: new Date() } : {}) }).where(eq(users.id, uid(res)));
  res.json({ ok: true });
});

/** Shown once. Calling it again rotates — the old Shortcut stops working. */
me.post("/capture-token", async (_req, res) => {
  const token = randomToken();
  await db.update(users).set({ captureTokenHash: sha256(token) }).where(eq(users.id, uid(res)));
  res.json({ token });
});

me.post("/push", async (req, res) => {
  const p = z.object({ endpoint: z.string().url(), keys: z.object({ p256dh: z.string(), auth: z.string() }) }).safeParse(req.body);
  if (!p.success) { res.status(400).json({ error: "bad input" }); return; }
  const row = { userId: uid(res), endpoint: p.data.endpoint, p256dh: p.data.keys.p256dh, auth: p.data.keys.auth };
  await db.insert(pushSubscriptions).values(row).onConflictDoUpdate({ target: pushSubscriptions.endpoint, set: row });
  res.json({ ok: true });
});

me.delete("/", async (_req, res) => {
  await db.delete(users).where(eq(users.id, uid(res))); // cascades to everything
  res.clearCookie(COOKIE, cookieOpts);
  res.status(204).end();
});
