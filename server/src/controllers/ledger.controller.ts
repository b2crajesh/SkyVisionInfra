import { Prisma } from "@prisma/client";
import { NextFunction, Request, Response } from "express";
import { ApiError } from "../middleware/errorHandler";
import { prisma } from "../utils/prisma";
import {
  CreateLedgerEntryInput,
  UpdateLedgerEntryInput,
} from "../validators/ledger.validators";

const DEFAULT_PAGE_SIZE = 50;

function getPagination(req: Request) {
  const page = Math.max(Number(req.query.page) || 1, 1);
  const pageSize = Math.min(Number(req.query.pageSize) || DEFAULT_PAGE_SIZE, 100);
  const dateFrom = typeof req.query.dateFrom === "string" ? req.query.dateFrom : undefined;
  const dateBefore = typeof req.query.dateBefore === "string" ? req.query.dateBefore : undefined;
  return { page, pageSize, skip: (page - 1) * pageSize, dateFrom, dateBefore };
}

async function getLedger(
  memberId: string,
  page: number,
  pageSize: number,
  skip: number,
  dateFrom?: string,
  dateBefore?: string
) {
  if (dateFrom && dateBefore && new Date(dateFrom) >= new Date(dateBefore)) {
    throw new ApiError(400, "The ledger date range is invalid");
  }

  const where: Prisma.MemberLedgerEntryWhereInput = { memberId };
  if (dateFrom || dateBefore) {
    where.createdAt = {
      ...(dateFrom ? { gte: new Date(dateFrom) } : {}),
      ...(dateBefore ? { lt: new Date(dateBefore) } : {}),
    };
  }
  const [entries, total, totals, allTimeTotals] = await prisma.$transaction([
    prisma.memberLedgerEntry.findMany({
      where,
      include: { createdBy: { select: { userId: true } } },
      orderBy: [{ createdAt: "desc" }, { id: "desc" }],
      skip,
      take: pageSize,
    }),
    prisma.memberLedgerEntry.count({ where }),
    prisma.memberLedgerEntry.groupBy({
      by: ["direction"],
      where,
      _sum: { amount: true },
    }),
    prisma.memberLedgerEntry.groupBy({
      by: ["direction"],
      where: { memberId },
      _sum: { amount: true },
    }),
  ]);
  const creditTotal =
    totals.find((item) => item.direction === "CREDIT")?._sum.amount ?? new Prisma.Decimal(0);
  const debitTotal =
    totals.find((item) => item.direction === "DEBIT")?._sum.amount ?? new Prisma.Decimal(0);
  const allTimeCreditTotal =
    allTimeTotals.find((item) => item.direction === "CREDIT")?._sum.amount ??
    new Prisma.Decimal(0);
  const allTimeDebitTotal =
    allTimeTotals.find((item) => item.direction === "DEBIT")?._sum.amount ??
    new Prisma.Decimal(0);

  return {
    entries: entries.map((entry) => ({
      id: entry.id,
      direction: entry.direction,
      source: entry.source,
      amount: entry.amount.toFixed(2),
      description: entry.description,
      createdAt: entry.createdAt.toISOString(),
      createdBy:
        entry.createdBy?.userId ??
        (entry.source === "OPENING_BALANCE"
          ? "System opening balance"
          : entry.source === "COMMISSION"
            ? "System commission"
            : "Admin account deleted"),
    })),
    totalCredits: creditTotal.toFixed(2),
    totalDebits: debitTotal.toFixed(2),
    balance: creditTotal.minus(debitTotal).toFixed(2),
    currentBalance: allTimeCreditTotal.minus(allTimeDebitTotal).toFixed(2),
    pagination: {
      page,
      pageSize,
      total,
      totalPages: Math.ceil(total / pageSize) || 1,
    },
  };
}

export async function getMyLedger(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    if (!req.user?.memberId) {
      throw new ApiError(404, "No associate profile linked to this account");
    }
    const pagination = getPagination(req);
    res.json(
      await getLedger(
        req.user.memberId,
        pagination.page,
        pagination.pageSize,
        pagination.skip,
        pagination.dateFrom,
        pagination.dateBefore
      )
    );
  } catch (error) {
    next(error);
  }
}

export async function getMemberLedger(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const member = await prisma.member.findUnique({
      where: { id: req.params.id },
      select: { id: true },
    });
    if (!member) {
      throw new ApiError(404, "Associate not found");
    }
    const pagination = getPagination(req);
    res.json(
      await getLedger(
        member.id,
        pagination.page,
        pagination.pageSize,
        pagination.skip,
        pagination.dateFrom,
        pagination.dateBefore
      )
    );
  } catch (error) {
    next(error);
  }
}

export async function createMemberLedgerEntry(
  req: Request<{ id: string }, unknown, CreateLedgerEntryInput>,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    if (!req.user?.id) {
      throw new ApiError(401, "Not authenticated");
    }
    const member = await prisma.member.findUnique({
      where: { id: req.params.id },
      select: { id: true },
    });
    if (!member) {
      throw new ApiError(404, "Associate not found");
    }

    const entry = await prisma.memberLedgerEntry.create({
      data: {
        memberId: member.id,
        createdByUserId: req.user.id,
        direction: req.body.direction,
        source: "ADMIN_ADJUSTMENT",
        amount: new Prisma.Decimal(req.body.amount),
        description: req.body.description,
      },
      include: { createdBy: { select: { userId: true } } },
    });

    res.status(201).json({
      entry: {
        id: entry.id,
        direction: entry.direction,
        source: entry.source,
        amount: entry.amount.toFixed(2),
        description: entry.description,
        createdAt: entry.createdAt.toISOString(),
        createdBy: entry.createdBy?.userId ?? "Admin account deleted",
      },
    });
  } catch (error) {
    next(error);
  }
}

export async function updateMemberLedgerEntry(
  req: Request<{ id: string; entryId: string }, unknown, UpdateLedgerEntryInput>,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const existing = await prisma.memberLedgerEntry.findFirst({
      where: { id: req.params.entryId, memberId: req.params.id },
      select: { source: true },
    });
    if (!existing) {
      throw new ApiError(404, "Ledger entry not found");
    }
    if (existing.source !== "ADMIN_ADJUSTMENT") {
      throw new ApiError(409, "Only admin adjustment entries can be edited");
    }

    const entry = await prisma.memberLedgerEntry.update({
      where: { id: req.params.entryId },
      data: {
        direction: req.body.direction,
        amount: new Prisma.Decimal(req.body.amount),
        description: req.body.description,
      },
      include: { createdBy: { select: { userId: true } } },
    });

    res.json({
      entry: {
        id: entry.id,
        direction: entry.direction,
        source: entry.source,
        amount: entry.amount.toFixed(2),
        description: entry.description,
        createdAt: entry.createdAt.toISOString(),
        createdBy: entry.createdBy?.userId ?? "Admin account deleted",
      },
    });
  } catch (error) {
    next(error);
  }
}

export async function deleteMemberLedgerEntry(
  req: Request<{ id: string; entryId: string }>,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const existing = await prisma.memberLedgerEntry.findFirst({
      where: { id: req.params.entryId, memberId: req.params.id },
      select: { source: true },
    });
    if (!existing) {
      throw new ApiError(404, "Ledger entry not found");
    }
    if (existing.source !== "ADMIN_ADJUSTMENT") {
      throw new ApiError(409, "Only admin adjustment entries can be deleted");
    }

    await prisma.memberLedgerEntry.delete({
      where: { id: req.params.entryId },
    });
    res.status(204).send();
  } catch (error) {
    next(error);
  }
}
