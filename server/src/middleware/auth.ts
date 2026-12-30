import { NextFunction, Request, Response } from "express";
import { verifyToken, JwtPayload } from "../utils/jwt";
import { prisma } from "../utils/prisma";

declare global {
  // eslint-disable-next-line @typescript-eslint/no-namespace
  namespace Express {
    interface Request {
      user?: JwtPayload;
    }
  }
}

const TOKEN_COOKIE = "svi_token";

async function loadValidSession(token: string): Promise<JwtPayload | null> {
  let payload: JwtPayload;
  try {
    payload = verifyToken(token);
  } catch {
    return null;
  }
  const rows = await prisma.$queryRaw<Array<{
    role: string;
    status: string;
    sessionVersion: number;
    memberStatus: string | null;
  }>>`
    SELECT u."role"::text AS "role", u."status"::text AS "status",
      u."sessionVersion" AS "sessionVersion", member."status"::text AS "memberStatus"
    FROM "User" AS u
    LEFT JOIN "Member" AS member ON member."userId" = u."id"
    WHERE u."id" = ${payload.id}
    LIMIT 1
  `;
  const user = rows[0];
  if (
    !user || user.status !== "ACTIVE" || user.role !== payload.role ||
    user.sessionVersion !== payload.sessionVersion ||
    (user.role === "MEMBER" && user.memberStatus !== "ACTIVE")
  ) {
    return null;
  }
  return payload;
}

export async function authenticate(req: Request, res: Response, next: NextFunction): Promise<void> {
  const token = req.cookies?.[TOKEN_COOKIE];
  if (!token) {
    res.status(401).json({ message: "Not authenticated" });
    return;
  }
  try {
    const payload = await loadValidSession(token);
    if (!payload) {
      res.clearCookie(TOKEN_COOKIE, { path: "/" });
      res.clearCookie("svi_csrf", { path: "/" });
      res.status(401).json({ message: "Invalid or expired session" });
      return;
    }
    req.user = payload;
    next();
  } catch (error) {
    next(error);
  }
}

export async function authenticateIfPresent(req: Request, res: Response, next: NextFunction): Promise<void> {
  const token = req.cookies?.[TOKEN_COOKIE];
  if (!token) {
    next();
    return;
  }
  try {
    const payload = await loadValidSession(token);
    if (!payload) {
      res.clearCookie(TOKEN_COOKIE, { path: "/" });
      res.clearCookie("svi_csrf", { path: "/" });
    } else {
      req.user = payload;
    }
    next();
  } catch (error) {
    next(error);
  }
}

export function authorize(...roles: Array<"ADMIN" | "MEMBER">) {
  return (req: Request, res: Response, next: NextFunction): void => {
    if (!req.user) {
      res.status(401).json({ message: "Not authenticated" });
      return;
    }
    if (!roles.includes(req.user.role)) {
      res.status(403).json({ message: "Forbidden" });
      return;
    }
    next();
  };
}

export const TOKEN_COOKIE_NAME = TOKEN_COOKIE;
