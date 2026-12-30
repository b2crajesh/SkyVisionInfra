import { createHash } from "node:crypto";
import { NextFunction, Request, Response } from "express";
import { prisma } from "../utils/prisma";
import { logWarning } from "../utils/logger";

const LOGIN_WINDOW_MS = 15 * 60 * 1000;
const CONTACT_WINDOW_MS = 10 * 60 * 1000;

function bucketKey(scope: string, value: string): string {
  return createHash("sha256").update(`${scope}\0${value}`).digest("hex");
}

async function consumeBucket(key: string, windowMs: number, maxHits: number): Promise<boolean> {
  const resetAt = new Date(Date.now() + windowMs);
  const rows = await prisma.$queryRaw<Array<{ count: number }>>`
    INSERT INTO "RateLimitBucket" ("keyHash", "count", "resetAt", "updatedAt")
    VALUES (${key}, 1, ${resetAt}, NOW())
    ON CONFLICT ("keyHash") DO UPDATE SET
      "count" = CASE
        WHEN "RateLimitBucket"."resetAt" <= NOW() THEN 1
        ELSE LEAST("RateLimitBucket"."count" + 1, ${maxHits + 1})
      END,
      "resetAt" = CASE
        WHEN "RateLimitBucket"."resetAt" <= NOW() THEN EXCLUDED."resetAt"
        ELSE "RateLimitBucket"."resetAt"
      END,
      "updatedAt" = NOW()
    RETURNING "count"
  `;
  return (rows[0]?.count ?? maxHits + 1) <= maxHits;
}

function getClientAddress(req: Request): string {
  return req.ip || req.socket.remoteAddress || "unknown";
}

export async function limitLoginAttempts(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const address = getClientAddress(req);
    const userId = typeof req.body?.userId === "string" ? req.body.userId.trim().toLowerCase() : "";
    const ipAllowed = await consumeBucket(bucketKey("login-ip", address), LOGIN_WINDOW_MS, 20);
    if (!ipAllowed) {
      logWarning("auth.login.rate_limited");
      res.status(429).json({ message: "Too many sign-in attempts. Please try again later." });
      return;
    }
    const accountAllowed = await consumeBucket(
      bucketKey("login-account-ip", `${address}\0${userId}`),
      LOGIN_WINDOW_MS,
      8
    );
    if (!accountAllowed) {
      logWarning("auth.login.rate_limited");
      res.status(429).json({ message: "Too many sign-in attempts. Please try again later." });
      return;
    }
    next();
  } catch (error) {
    next(error);
  }
}

export async function limitContactSubmissions(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const key = bucketKey("contact-ip", getClientAddress(req));
    if (!(await consumeBucket(key, CONTACT_WINDOW_MS, 5))) {
      res.status(429).json({ message: "Too many submissions. Please try again later." });
      return;
    }
    next();
  } catch (error) {
    next(error);
  }
}

export async function purgeExpiredRateLimitBuckets(): Promise<void> {
  await prisma.$executeRaw`DELETE FROM "RateLimitBucket" WHERE "resetAt" < NOW()`;
}
