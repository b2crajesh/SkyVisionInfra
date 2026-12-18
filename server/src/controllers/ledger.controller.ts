import { Prisma } from "@prisma/client";
import { NextFunction, Request, Response } from "express";
import { ApiError } from "../middleware/errorHandler";
import { prisma } from "../utils/prisma";
import { CreateLedgerEntryInput } from "../validators/ledger.validators";

const DEFAULT_PAGE_SIZE = 50;

function getPagination(req: Request) {
  const page = Math.max(Number(req.query.page) || 1, 1);
  const pageSize = Math.min(Number(req.query.pageSize) || DEFAULT_PAGE_SIZE, 100);
  return { page, pageSize, skip: (page - 1) * pageSize };
}

async function getLedger(memberId: string, page: number, pageSize: number, skip: number) {
  const where = { memberId };
  const [entries, total, totals] = await prisma.$transaction([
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
  ]);
  const creditTotal =
    totals.find((item) => item.direction === "CREDIT")?._sum.amount ?? new Prisma.Decimal(0);
  const debitTotal =
    totals.find((item) => item.direction === "DEBIT")?._sum.amount ?? new Prisma.Decimal(0);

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
        (entry.source === "OPENING_BALANCE" ? "System opening balance" : "Admin account deleted"),
    })),
    totalCredits: creditTotal.toFixed(2),
    totalDebits: debitTotal.toFixed(2),
    balance: creditTotal.minus(debitTotal).toFixed(2),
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
    res.json(await getLedger(req.user.memberId, pagination.page, pagination.pageSize, pagination.skip));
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
    res.json(await getLedger(member.id, pagination.page, pagination.pageSize, pagination.skip));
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
