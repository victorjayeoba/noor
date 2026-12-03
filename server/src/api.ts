// The API entry point: middleware, routes, error handler. Routes live in controllers/.

import express, { type Request, type Response } from "express";
import cors from "cors";
import cookieParser from "cookie-parser";
import { auth } from "./controllers/auth.ts";
import { me } from "./controllers/me.ts";
import { itemsRouter } from "./controllers/items.ts";
import { chatsRouter } from "./controllers/chats.ts";

const app = express();
app.set("trust proxy", ["loopback", "uniquelocal"]); // the proxy, local or on a Docker network, so req.ip is the client

// The literal origin, never "*" — a wildcard with credentials is rejected by every browser.
app.use(cors({ origin: process.env.APP_ORIGIN!, credentials: true, methods: ["GET", "POST", "PATCH", "DELETE", "OPTIONS"] }));
app.use(express.json({ limit: "1mb" }));
app.use(cookieParser());

// Everything lives under /v1, here and in production: the proxy forwards
// /v1/* as-is, and Next.js never owns that path.
const v1 = express.Router();
v1.get("/health", (_req, res) => { res.json({ ok: true }); });
v1.use("/auth", auth);
v1.use("/me", me);
v1.use("/chats", chatsRouter);
v1.use(itemsRouter);
app.use("/v1", v1);

// Express 5 forwards rejected promises here. Never leak the message, never log item text.
app.use((err: unknown, _req: Request, res: Response, _next: express.NextFunction) => {
  console.error("api error:", err instanceof Error ? err.message : err);
  res.status(500).json({ error: "something broke" });
});

app.listen(Number(process.env.PORT ?? 3001), () => console.log(`api: listening on ${process.env.PORT ?? 3001}`));
