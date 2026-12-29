import { Prisma } from "@prisma/client";
import { NextFunction, Request, Response } from "express";
import { ApiError } from "../middleware/errorHandler";
import { prisma } from "../utils/prisma";
import type { AuditLogsQuery } from "../validators/audit.validators";

const DEFAULT_PAGE_SIZE = 25;

export async function listAuditLogs(
  req: Request<unknown, unknown, unknown, AuditLogsQuery>,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    if (!req.user) {
      throw new ApiError(401, "Not authenticated");
    }

    const page = req.query.page ?? 1;
    const pageSize = req.query.pageSize ?? DEFAULT_PAGE_SIZE;
    const search = req.query.search;
    const { dateFrom, dateBefore } = req.query;

    if (dateFrom && dateBefore && new Date(dateFrom) >= new Date(dateBefore)) {
      throw new ApiError(400, "The audit log date range is invalid");
    }

    const where: Prisma.AuditLogWhereInput = {};
    if (req.user.role === "MEMBER") {
      where.actorUserId = req.user.id;
    }
    if (dateFrom || dateBefore) {
      where.createdAt = {
        ...(dateFrom ? { gte: new Date(dateFrom) } : {}),
        ...(dateBefore ? { lt: new Date(dateBefore) } : {}),
      };
    }
    if (search) {
      where.OR = [
        { actorName: { contains: search, mode: "insensitive" } },
        { actorLogin: { contains: search, mode: "insensitive" } },
        { actorMemberCode: { contains: search, mode: "insensitive" } },
        { action: { contains: search, mode: "insensitive" } },
        { resourceType: { contains: search, mode: "insensitive" } },
        { resourceId: { contains: search, mode: "insensitive" } },
        { ipAddress: { contains: search, mode: "insensitive" } },
        { location: { contains: search, mode: "insensitive" } },
      ];
    }

    const [logs, total] = await prisma.$transaction([
      prisma.auditLog.findMany({
        where,
        orderBy: [{ createdAt: "desc" }, { id: "desc" }],
        skip: (page - 1) * pageSize,
        take: pageSize,
      }),
      prisma.auditLog.count({ where }),
    ]);

    res.json({
      logs: logs.map((log) => ({
        id: log.id,
        actorUserId: log.actorUserId,
        actorRole: log.actorRole,
        actorLogin: log.actorLogin,
        actorName: log.actorName,
        actorMemberId: log.actorMemberId,
        actorMemberCode: log.actorMemberCode,
        eventType: log.eventType,
        action: log.action,
        resourceType: log.resourceType,
        resourceId: log.resourceId,
        httpMethod: log.httpMethod,
        requestPath: log.requestPath,
        statusCode: log.statusCode,
        outcome: log.outcome,
        changedFields: log.changedFields,
        ipAddress: log.ipAddress,
        location: log.location,
        userAgent: log.userAgent,
        deviceType: log.deviceType,
        createdAt: log.createdAt.toISOString(),
      })),
      pagination: {
        page,
        pageSize,
        total,
        totalPages: Math.ceil(total / pageSize) || 1,
      },
    });
  } catch (error) {
    next(error);
  }
}
