import { Prisma } from "@prisma/client";
import type { CreateMemberInput } from "../validators/member.validators";
import { ApiError } from "../middleware/errorHandler";
import { prisma } from "../utils/prisma";
import { generateNextMemberCode } from "./memberIdGenerator";
import { calculateCommissionAmount, calculateCommissionBreakdown, JOINING_COMMISSION_PERCENTAGE } from "./commission";
import { hashPassword } from "../utils/hash";
import { generateTempPassword } from "../utils/password";
import { sendMemberCredentialsEmail } from "./memberCredentialsEmail";
import { sendMemberCredentialsWhatsApp } from "./whatsapp";
import { syncCommissionLedgerEntry } from "./commissionLedger";

const memberInclude = {
  rank: true,
  sponsor: true,
  user: true,
} satisfies Prisma.MemberInclude;

interface ReferralConversion {
  id: string;
  expectedStatus: "PENDING" | "APPROVED";
  reviewedByUserId?: string;
  reviewNote?: string | null;
}

export async function registerMember(
  input: CreateMemberInput,
  createdByUserId: string,
  conversion?: ReferralConversion
) {
  const referralId = conversion?.id ?? input.referralRequestId;
  const referral = referralId
    ? await prisma.memberReferral.findUnique({
        where: { id: referralId },
        select: { id: true, status: true, referrerMemberId: true },
      })
    : null;
  if (referralId && !referral) {
    throw new ApiError(404, "Referral request not found");
  }
  const expectedStatus = conversion?.expectedStatus ?? "APPROVED";
  if (referral && referral.status !== expectedStatus) {
    throw new ApiError(409, `The referral must be ${expectedStatus.toLowerCase()} before member creation`);
  }
  if (referral && input.sponsorMemberId !== referral.referrerMemberId) {
    throw new ApiError(400, "The sponsor must match the referral associate");
  }

  const sponsor = input.sponsorMemberId
    ? await prisma.member.findUnique({
        where: { id: input.sponsorMemberId },
        include: { rank: true },
      })
    : null;
  if (input.sponsorMemberId && (!sponsor || sponsor.status !== "ACTIVE")) {
    throw new ApiError(400, "The selected sponsor must be an existing active associate");
  }

  const rank = await prisma.rank.findUnique({ where: { id: input.rankId } });
  if (!rank) {
    throw new ApiError(400, "rankId does not reference an existing rank");
  }
  if (sponsor && rank.commissionPercentage > sponsor.rank.commissionPercentage) {
    throw new ApiError(
      400,
      "An associate's rank cannot be higher than their sponsor's rank",
      "RANK_HIERARCHY"
    );
  }

  const tempPassword = generateTempPassword();
  const passwordHash = await hashPassword(tempPassword);
  const result = await prisma.$transaction(async (tx) => {
    const memberCode = await generateNextMemberCode(tx);
    const user = await tx.user.create({
      data: {
        userId: memberCode,
        passwordHash,
        role: "MEMBER",
        mustChangePassword: true,
      },
    });

    let profilePhotoKey: string | null = null;
    if (referral) {
      const converted = await tx.memberReferral.updateMany({
        where: {
          id: referral.id,
          status: expectedStatus,
          referrerMemberId: referral.referrerMemberId,
        },
        data: {
          status: "CONVERTED",
          ...(conversion?.reviewedByUserId
            ? {
                reviewedByUserId: conversion.reviewedByUserId,
                reviewedAt: new Date(),
                reviewNote: conversion.reviewNote?.trim() || null,
              }
            : {}),
        },
      });
      if (converted.count !== 1) {
        throw new ApiError(409, "This referral was already reviewed or converted");
      }
      const convertedReferral = await tx.memberReferral.findUniqueOrThrow({
        where: { id: referral.id },
        select: { profilePhotoKey: true },
      });
      profilePhotoKey = convertedReferral.profilePhotoKey;
    }

    const member = await tx.member.create({
      data: {
        userId: user.id,
        memberCode,
        name: input.name,
        phone: input.phone,
        email: input.email,
        profilePhotoKey,
        address: input.address,
        dateOfBirth: new Date(input.dateOfBirth),
        aadhaarNumber: input.aadhaarNumber,
        panNumber: input.panNumber,
        bookingAmount: input.bookingAmount,
        nomineeName: input.nomineeName,
        relationship: input.relationship,
        rankId: input.rankId,
        sponsorMemberId: input.sponsorMemberId ?? null,
      },
      include: memberInclude,
    });

    await tx.memberLedgerEntry.create({
      data: {
        memberId: member.id,
        createdByUserId,
        direction: "CREDIT",
        source: "OPENING_BALANCE",
        amount: input.bookingAmount,
        description: "Opening balance from booking amount",
      },
    });

    if (sponsor) {
      const commission = await tx.commission.create({
        data: {
          type: "JOINING",
          memberId: sponsor.id,
          sourceMemberId: member.id,
          baseAmount: input.bookingAmount,
          percentage: JOINING_COMMISSION_PERCENTAGE,
          ...calculateCommissionBreakdown(
            calculateCommissionAmount(input.bookingAmount, JOINING_COMMISSION_PERCENTAGE)
          ),
        },
      });
      await syncCommissionLedgerEntry(
        tx,
        commission,
        `Joining commission from associate ${member.memberCode}`
      );
    }

    if (referral) {
      await tx.memberReferral.update({
        where: { id: referral.id },
        data: { convertedMemberId: member.id, profilePhotoKey: null },
      });
    }

    return { member, user };
  });

  const [email, whatsapp] = await Promise.all([
    sendMemberCredentialsEmail(
      result.member.email,
      result.member.name,
      result.user.userId,
      tempPassword
    ),
    sendMemberCredentialsWhatsApp(result.member.phone, result.user.userId, tempPassword),
  ]);

  return {
    ...result,
    credentials: { userId: result.user.userId, tempPassword },
    delivery: { email, whatsapp },
  };
}
