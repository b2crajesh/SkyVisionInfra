import { NextFunction, Request, Response } from "express";
import { Prisma } from "@prisma/client";
import { prisma } from "../utils/prisma";
import { ApiError } from "../middleware/errorHandler";
import { CreateReferralInput, ReviewReferralInput } from "../validators/referral.validators";

const referralSelect = {
  id: true,
  name: true,
  phone: true,
  email: true,
  status: true,
  reviewNote: true,
  reviewedAt: true,
  createdAt: true,
  referrer: { select: { id: true, name: true, memberCode: true } },
  convertedMember: { select: { id: true, memberCode: true } },
} satisfies Prisma.MemberReferralSelect;

type ReferralRecord = Prisma.MemberReferralGetPayload<{ select: typeof referralSelect }>;

function serializeReferral(referral: ReferralRecord) {
  return {
    id: referral.id,
    name: referral.name,
    phone: referral.phone,
    email: referral.email,
    status: referral.status,
    reviewNote: referral.reviewNote,
    reviewedAt: referral.reviewedAt?.toISOString() ?? null,
    createdAt: referral.createdAt.toISOString(),
    referrer: referral.referrer,
    convertedMember: referral.convertedMember,
  };
}

async function getActiveReferrer(userId?: string) {
  if (!userId) throw new ApiError(401, "Not authenticated");

  const member = await prisma.member.findUnique({
    where: { userId },
    select: { id: true, status: true, user: { select: { status: true } } },
  });
  if (!member || member.status !== "ACTIVE" || member.user.status !== "ACTIVE") {
    throw new ApiError(403, "Only active associates can submit referrals");
  }
  return member;
}

export async function createMyReferral(
  req: Request<unknown, unknown, CreateReferralInput>,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const referrer = await getActiveReferrer(req.user?.id);
    const existing = await prisma.memberReferral.findFirst({
      where: { referrerMemberId: referrer.id, phone: req.body.phone, status: "PENDING" },
      select: { id: true },
    });
    if (existing) {
      throw new ApiError(409, "A pending referral with this phone number already exists");
    }

    const referral = await prisma.memberReferral.create({
      data: {
        referrerMemberId: referrer.id,
        name: req.body.name,
        phone: req.body.phone,
        email: req.body.email?.trim() || null,
        consentConfirmedAt: new Date(),
      },
      select: referralSelect,
    });

    res.status(201).json({ referral: serializeReferral(referral) });
  } catch (err) {
    next(err);
  }
}

export async function getMyReferrals(
  req: Request<unknown, unknown, unknown, { page?: string; pageSize?: string }>,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const referrer = await getActiveReferrer(req.user?.id);
    const page = Number(req.query.page) || 1;
    const pageSize = Math.min(Number(req.query.pageSize) || 20, 100);
    const where = { referrerMemberId: referrer.id };
    const [referrals, total] = await Promise.all([
      prisma.memberReferral.findMany({
        where,
        orderBy: { createdAt: "desc" },
        skip: (page - 1) * pageSize,
        take: pageSize,
        select: referralSelect,
      }),
      prisma.memberReferral.count({ where }),
    ]);
    res.json({
      referrals: referrals.map(serializeReferral),
      pagination: { page, pageSize, total, totalPages: Math.ceil(total / pageSize) },
    });
  } catch (err) {
    next(err);
  }
}

export async function listReferralRequests(
  req: Request<unknown, unknown, unknown, { status?: string; page?: string; pageSize?: string }>,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const page = Number(req.query.page) || 1;
    const pageSize = Math.min(Number(req.query.pageSize) || 25, 100);
    const where: Prisma.MemberReferralWhereInput = req.query.status
      ? { status: req.query.status as Prisma.MemberReferralWhereInput["status"] }
      : {};

    const [referrals, total] = await Promise.all([
      prisma.memberReferral.findMany({
        where,
        orderBy: { createdAt: "desc" },
        skip: (page - 1) * pageSize,
        take: pageSize,
        select: referralSelect,
      }),
      prisma.memberReferral.count({ where }),
    ]);

    res.json({
      referrals: referrals.map(serializeReferral),
      pagination: {
        page,
        pageSize,
        total,
        totalPages: Math.ceil(total / pageSize),
      },
    });
  } catch (err) {
    next(err);
  }
}

export async function getPendingReferralCount(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const count = await prisma.memberReferral.count({ where: { status: "PENDING" } });
    res.json({ count });
  } catch (err) {
    next(err);
  }
}

export async function reviewReferral(
  req: Request<{ id: string }, unknown, ReviewReferralInput>,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const reviewerUserId = req.user?.id;
    if (!reviewerUserId) throw new ApiError(401, "Not authenticated");

    const existing = await prisma.memberReferral.findUnique({
      where: { id: req.params.id },
      select: { id: true, status: true },
    });
    if (!existing) throw new ApiError(404, "Referral request not found");
    if (existing.status !== "PENDING") {
      throw new ApiError(409, "Only pending referrals can be reviewed");
    }

    const updated = await prisma.memberReferral.updateMany({
      where: { id: req.params.id, status: "PENDING" },
      data: {
        status: req.body.status,
        reviewNote: req.body.reviewNote?.trim() || null,
        reviewedByUserId: reviewerUserId,
        reviewedAt: new Date(),
      },
    });
    if (updated.count !== 1) {
      throw new ApiError(409, "This referral was already reviewed");
    }

    const referral = await prisma.memberReferral.findUniqueOrThrow({
      where: { id: req.params.id },
      select: referralSelect,
    });
    res.json({ referral: serializeReferral(referral) });
  } catch (err) {
    next(err);
  }
}
