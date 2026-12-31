import { randomUUID } from "node:crypto";
import { NextFunction, Request, Response } from "express";
import { Prisma } from "@prisma/client";
import { prisma } from "../utils/prisma";
import { ApiError } from "../middleware/errorHandler";
import { CreateReferralInput, ReviewReferralInput } from "../validators/referral.validators";
import { uploadProfilePhoto } from "../services/profilePhotoUpload";
import { createProfilePhotoUrl, deleteProfilePhoto } from "../services/profilePhotoStorage";
import { registerMember } from "../services/memberRegistration";

const publicReferralSelect = {
  id: true,
  name: true,
  phone: true,
  email: true,
  status: true,
  reviewNote: true,
  reviewedAt: true,
  createdAt: true,
  referrer: {
    select: {
      id: true,
      name: true,
      memberCode: true,
      rank: { select: { commissionPercentage: true } },
    },
  },
  convertedMember: { select: { id: true, memberCode: true, profilePhotoKey: true } },
} satisfies Prisma.MemberReferralSelect;

const adminReferralSelect = {
  ...publicReferralSelect,
  address: true,
  dateOfBirth: true,
  aadhaarNumber: true,
  panNumber: true,
  nomineeName: true,
  relationship: true,
  profilePhotoKey: true,
} satisfies Prisma.MemberReferralSelect;

type PublicReferral = Prisma.MemberReferralGetPayload<{ select: typeof publicReferralSelect }>;
type AdminReferral = Prisma.MemberReferralGetPayload<{ select: typeof adminReferralSelect }>;

function serializePublicReferral(referral: PublicReferral) {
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
    convertedMember: referral.convertedMember
      ? {
          id: referral.convertedMember.id,
          memberCode: referral.convertedMember.memberCode,
          hasProfilePhoto: Boolean(referral.convertedMember.profilePhotoKey),
        }
      : null,
  };
}

function serializeAdminReferral(referral: AdminReferral) {
  const canAutoConvert = Boolean(
    referral.email &&
      referral.address &&
      referral.dateOfBirth &&
      referral.aadhaarNumber &&
      referral.panNumber &&
      referral.nomineeName &&
      referral.relationship
  );
  return {
    ...serializePublicReferral(referral),
    address: referral.address,
    dateOfBirth: referral.dateOfBirth?.toISOString() ?? null,
    aadhaarNumber: referral.aadhaarNumber,
    panNumber: referral.panNumber,
    nomineeName: referral.nomineeName,
    relationship: referral.relationship,
    hasProfilePhoto: Boolean(
      referral.profilePhotoKey || referral.convertedMember?.profilePhotoKey
    ),
    canAutoConvert,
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
        email: req.body.email,
        address: req.body.address,
        dateOfBirth: new Date(req.body.dateOfBirth),
        aadhaarNumber: req.body.aadhaarNumber,
        panNumber: req.body.panNumber,
        nomineeName: req.body.nomineeName,
        relationship: req.body.relationship,
        consentConfirmedAt: new Date(),
      },
      select: publicReferralSelect,
    });

    res.status(201).json({ referral: serializePublicReferral(referral) });
  } catch (err) {
    next(err);
  }
}

export async function uploadMyReferralPhoto(
  req: Request<{ id: string }>,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const referrer = await getActiveReferrer(req.user?.id);
    const referral = await prisma.memberReferral.findUnique({
      where: { id: req.params.id },
      select: { id: true, referrerMemberId: true, status: true, profilePhotoKey: true },
    });
    if (!referral || referral.referrerMemberId !== referrer.id) {
      throw new ApiError(404, "Referral request not found");
    }
    if (referral.status !== "PENDING") {
      throw new ApiError(409, "Only pending referrals can receive a profile photo");
    }
    if (referral.profilePhotoKey) {
      throw new ApiError(409, "A profile photo has already been uploaded for this referral");
    }

    const key = `member-referrals/${referral.id}/${randomUUID()}.webp`;
    const url = await uploadProfilePhoto(key, req.header("content-type"), req.body, true);
    const updated = await prisma.memberReferral.updateMany({
      where: {
        id: referral.id,
        referrerMemberId: referrer.id,
        status: "PENDING",
        profilePhotoKey: null,
      },
      data: { profilePhotoKey: key },
    });
    if (updated.count !== 1) {
      await deleteProfilePhoto(key);
      throw new ApiError(409, "The referral changed while the photo was uploading; retry if needed");
    }
    res.json({ url, hasProfilePhoto: true });
  } catch (err) {
    next(err);
  }
}

export async function getReferralPhoto(
  req: Request<{ id: string }>,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const referral = await prisma.memberReferral.findUnique({
      where: { id: req.params.id },
      select: { profilePhotoKey: true },
    });
    if (!referral) throw new ApiError(404, "Referral request not found");
    if (!referral.profilePhotoKey) throw new ApiError(404, "No referral photo has been uploaded");
    res.json({ url: await createProfilePhotoUrl(referral.profilePhotoKey) });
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
        select: publicReferralSelect,
      }),
      prisma.memberReferral.count({ where }),
    ]);
    res.json({
      referrals: referrals.map(serializePublicReferral),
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
        select: adminReferralSelect,
      }),
      prisma.memberReferral.count({ where }),
    ]);

    res.json({
      referrals: referrals.map(serializeAdminReferral),
      pagination: { page, pageSize, total, totalPages: Math.ceil(total / pageSize) },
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
      select: {
        id: true,
        status: true,
        name: true,
        phone: true,
        email: true,
        address: true,
        dateOfBirth: true,
        aadhaarNumber: true,
        panNumber: true,
        nomineeName: true,
        relationship: true,
        referrerMemberId: true,
      },
    });
    if (!existing) throw new ApiError(404, "Referral request not found");
    if (existing.status !== "PENDING") {
      throw new ApiError(409, "Only pending referrals can be reviewed");
    }
    if (
      req.body.status === "APPROVED" &&
      Boolean(req.body.rankId) !== (req.body.bookingAmount !== undefined)
    ) {
      throw new ApiError(400, "Select a rank and enter a booking amount together");
    }

    if (req.body.status === "REJECTED") {
      const updated = await prisma.memberReferral.updateMany({
        where: { id: existing.id, status: "PENDING" },
        data: {
          status: "REJECTED",
          reviewNote: req.body.reviewNote?.trim() || null,
          reviewedByUserId: reviewerUserId,
          reviewedAt: new Date(),
        },
      });
      if (updated.count !== 1) throw new ApiError(409, "This referral was already reviewed");
    } else {
      const complete =
        existing.email &&
        existing.address &&
        existing.dateOfBirth &&
        existing.aadhaarNumber &&
        existing.panNumber &&
        existing.nomineeName &&
        existing.relationship;

      if (complete && (!req.body.rankId || req.body.bookingAmount === undefined)) {
        throw new ApiError(400, "Select a rank and enter a booking amount to approve this referral");
      }

      if (complete && req.body.rankId && req.body.bookingAmount !== undefined) {
        const registration = await registerMember(
          {
            name: existing.name,
            phone: existing.phone,
            email: existing.email!,
            address: existing.address!,
            dateOfBirth: existing.dateOfBirth!.toISOString().slice(0, 10),
            aadhaarNumber: existing.aadhaarNumber!,
            panNumber: existing.panNumber!,
            nomineeName: existing.nomineeName!,
            relationship: existing.relationship!,
            sponsorMemberId: existing.referrerMemberId,
            rankId: req.body.rankId,
            bookingAmount: req.body.bookingAmount,
          },
          reviewerUserId,
          {
            id: existing.id,
            expectedStatus: "PENDING",
            reviewedByUserId: reviewerUserId,
            reviewNote: req.body.reviewNote,
          }
        );
        const referral = await prisma.memberReferral.findUniqueOrThrow({
          where: { id: existing.id },
          select: adminReferralSelect,
        });
        res.json({
          referral: serializeAdminReferral(referral),
          credentials: registration.credentials,
          delivery: registration.delivery,
        });
        return;
      }

      const updated = await prisma.memberReferral.updateMany({
        where: { id: existing.id, status: "PENDING" },
        data: {
          status: "APPROVED",
          reviewNote: req.body.reviewNote?.trim() || null,
          reviewedByUserId: reviewerUserId,
          reviewedAt: new Date(),
        },
      });
      if (updated.count !== 1) throw new ApiError(409, "This referral was already reviewed");
    }

    const referral = await prisma.memberReferral.findUniqueOrThrow({
      where: { id: req.params.id },
      select: adminReferralSelect,
    });
    res.json({
      referral: serializeAdminReferral(referral),
      manualRegistrationRequired: referral.status === "APPROVED",
    });
  } catch (err) {
    next(err);
  }
}
