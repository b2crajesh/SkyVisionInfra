import type { Request } from "express";
import type { JwtPayload } from "../utils/jwt";
import { prisma } from "../utils/prisma";
import { logError, logInfo } from "../utils/logger";

type AuditRequest = Pick<Request, "method" | "originalUrl" | "get" | "ip" | "socket"> & {
  user?: JwtPayload;
};

export interface AuditActor {
  id: string;
  role: "ADMIN" | "MEMBER";
  login: string;
  memberId?: string | null;
  name?: string | null;
  memberCode?: string | null;
}

export interface AuditEventInput {
  eventType: "MUTATION" | "AUTHENTICATION";
  action: string;
  resourceType: string;
  resourceId?: string | null;
  statusCode: number;
  changedFields?: string[];
  actor?: AuditActor | null;
}

async function getRequestActor(payload: JwtPayload | undefined): Promise<AuditActor | null> {
  if (!payload) return null;

  const user = await prisma.user.findUnique({
    where: { id: payload.id },
    select: {
      userId: true,
      role: true,
      member: { select: { id: true, name: true, memberCode: true } },
    },
  });

  return {
    id: payload.id,
    role: user?.role === "ADMIN" ? "ADMIN" : user?.role === "MEMBER" ? "MEMBER" : payload.role,
    login: user?.userId ?? payload.userId,
    memberId: user?.member?.id ?? payload.memberId ?? null,
    name: user?.member?.name ?? null,
    memberCode: user?.member?.memberCode ?? null,
  };
}

export async function recordAuditEvent(
  req: AuditRequest,
  event: AuditEventInput
): Promise<void> {
  const actor = event.actor === undefined ? await getRequestActor(req.user) : event.actor;
  const userAgent = req.get("user-agent")?.slice(0, 1000) ?? null;
  const statusCode = event.statusCode;

  await prisma.auditLog.create({
    data: {
      actorUserId: actor?.id ?? null,
      actorRole: actor?.role ?? null,
      actorLogin: actor?.login ?? null,
      actorName: actor?.name ?? null,
      actorMemberId: actor?.memberId ?? null,
      actorMemberCode: actor?.memberCode ?? null,
      eventType: event.eventType,
      action: event.action,
      resourceType: event.resourceType,
      resourceId: event.resourceId ?? null,
      httpMethod: req.method,
      requestPath: req.originalUrl.split("?")[0].slice(0, 500),
      statusCode,
      outcome: statusCode >= 400 ? "FAILURE" : "SUCCESS",
      changedFields: event.changedFields?.slice(0, 100) ?? [],
      ipAddress: req.ip || req.socket.remoteAddress || null,
      userAgent,
      deviceType: getDeviceType(userAgent),
    },
  });
}

export async function recordAuditEventSafely(
  req: AuditRequest,
  event: AuditEventInput
): Promise<void> {
  try {
    await recordAuditEvent(req, event);
  } catch (error) {
    logError("audit_log.write_failed", error, {
      eventType: event.eventType,
      action: event.action,
    });
  }
}

export function collectChangedFieldNames(value: unknown): string[] {
  const fields: string[] = [];

  const visit = (item: unknown, prefix = "", depth = 0) => {
    if (depth >= 4 || !item || typeof item !== "object" || Array.isArray(item)) {
      if (prefix) fields.push(prefix);
      return;
    }

    const entries = Object.entries(item);
    if (entries.length === 0 && prefix) fields.push(prefix);
    for (const [key, nestedValue] of entries) {
      const fieldPath = prefix ? `${prefix}.${key}` : key;
      if (
        nestedValue &&
        typeof nestedValue === "object" &&
        !Array.isArray(nestedValue)
      ) {
        visit(nestedValue, fieldPath, depth + 1);
      } else {
        fields.push(fieldPath);
      }
    }
  };

  visit(value);
  return [...new Set(fields)].sort().slice(0, 100);
}

export async function purgeExpiredAuditLogs(): Promise<void> {
  const cutoff = new Date();
  cutoff.setFullYear(cutoff.getFullYear() - 1);
  const result = await prisma.auditLog.deleteMany({
    where: { createdAt: { lt: cutoff } },
  });
  if (result.count > 0) {
    logInfo("audit_log.retention.purged", { deletedCount: result.count });
  }
}

function getDeviceType(userAgent: string | null): string {
  if (!userAgent) return "Unknown";
  if (/ipad|tablet|kindle|silk/i.test(userAgent)) return "Tablet";
  if (/mobile|iphone|ipod|android/i.test(userAgent)) return "Mobile";
  return "Desktop";
}
