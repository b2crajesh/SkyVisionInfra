import jwt, { SignOptions } from "jsonwebtoken";
import { env } from "./env";

export interface JwtPayload {
  id: string; // User.id
  userId: string; // User.userId (login id)
  role: "ADMIN" | "MEMBER";
  memberId?: string;
  sessionVersion: number;
}

export function signToken(payload: JwtPayload): string {
  const options: SignOptions = {
    expiresIn: env.JWT_EXPIRES_IN as SignOptions["expiresIn"],
  };
  return jwt.sign(payload, env.JWT_SECRET, options);
}

export function verifyToken(token: string): JwtPayload {
  const payload = jwt.verify(token, env.JWT_SECRET);
  if (
    !payload || typeof payload !== "object" ||
    typeof payload.id !== "string" ||
    typeof payload.userId !== "string" ||
    (payload.role !== "ADMIN" && payload.role !== "MEMBER") ||
    !Number.isInteger(payload.sessionVersion)
  ) {
    throw new Error("Invalid session token");
  }
  return payload as JwtPayload;
}
