// Sessions are random tokens. The cookie holds the token; the table holds its
// sha256. Revocable (delete the row), no signing secret to rotate.

import { createHash, randomBytes } from "node:crypto";
import type { Request, Response, NextFunction } from "express";
import { and, eq, gt } from "drizzle-orm";
import { db } from "../models/index.ts";
import { sessions } from "../models/schema.ts";

export const COOKIE = "noor_session";
const TTL_MS = 30 * 24 * 60 * 60 * 1000;

export const sha256 = (s: string) => createHash("sha256").update(s).digest("hex");
export const randomToken = () => randomBytes(32).toString("base64url");

// Secure whenever the app is served over https; locally (http://localhost) it must be off or the cookie never sends.
// COOKIE_DOMAIN stays empty while the app and API share one origin — a host-only cookie covers it.
export const cookieOpts = {
  httpOnly: true,
  secure: process.env.APP_ORIGIN?.startsWith("https://") ?? false,
  sameSite: "lax" as const, // api.x.com and x.com are the same SITE; Lax also blocks cross-site POSTs (CSRF)
  domain: process.env.COOKIE_DOMAIN || undefined,
  path: "/",
};

export async function startSession(res: Response, userId: string) {
  const token = randomToken();
  await db.insert(sessions).values({ id: sha256(token), userId, expiresAt: new Date(Date.now() + TTL_MS) });
  res.cookie(COOKIE, token, { ...cookieOpts, maxAge: TTL_MS }); // ms in Express, not seconds
}

export async function endSession(req: Request, res: Response) {
  const t = req.cookies?.[COOKIE];
  if (typeof t === "string") await db.delete(sessions).where(eq(sessions.id, sha256(t)));
  res.clearCookie(COOKIE, cookieOpts);
}

/** Every browser-facing route. Puts the user id on res.locals — never read it from the request. */
export async function requireUser(req: Request, res: Response, next: NextFunction) {
  const t = req.cookies?.[COOKIE];
  const [s] = typeof t === "string"
    ? await db.select({ userId: sessions.userId }).from(sessions)
        .where(and(eq(sessions.id, sha256(t)), gt(sessions.expiresAt, new Date())))
    : [];
  if (!s) { res.status(401).json({ error: "signed out" }); return; }
  res.locals.userId = s.userId;
  next();
}

/** The signed-in user's id, as set by requireUser. */
export const uid = (res: Response) => res.locals.userId as string;
