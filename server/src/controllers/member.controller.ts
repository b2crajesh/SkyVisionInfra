import { Request, Response, NextFunction } from "express";
import { Prisma } from "@prisma/client";
import { prisma } from "../utils/prisma";
import { ApiError } from "../middleware/errorHandler";
import {
  serializeAdminMember,
  serializeMember,
  serializeOwnMember,
} from "../services/memberSerializer";
import {
  createProfilePhotoUrl,
  deleteProfilePhoto,
  getProfilePhoto,
} from "../services/profilePhotoStorage";
import { uploadProfilePhoto } from "../services/profilePhotoUpload";
import { registerMember } from "../services/memberRegistration";
import {
  calculateCommissionAmount,
  calculateCommissionBreakdown,
  JOINING_COMMISSION_PERCENTAGE,
} from "../services/commission";
import { generateTempPassword } from "../utils/password";
import { hashPassword } from "../utils/hash";
import { sendMemberCredentialsWhatsApp } from "../services/whatsapp";
import { sendMemberCredentialsEmail } from "../services/memberCredentialsEmail";
import { syncCommissionLedgerEntry } from "../services/commissionLedger";
import { createAssociateIdCardPdf } from "../services/associateIdCard";
import { logError, logInfo, logWarning } from "../utils/logger";
import {
  CreateMemberInput,
  UpdateMemberInput,
} from "../validators/member.validators";
import { DeleteMemberInput } from "../validators/archive.validators";

const memberInclude = {
  rank: true,
  sponsor: true,
  user: true,
} satisfies Prisma.MemberInclude;

const memberDetailInclude = {
  ...memberInclude,
  sales: { orderBy: { saleDate: "desc" } },
} satisfies Prisma.MemberInclude;

interface JsonSerializableObject {
  [key: string]: JsonSerializable;
}

type JsonSerializable =
  | null
  | string
  | number
  | boolean
  | JsonSerializable[]
  | JsonSerializableObject;

function toJsonSerializable(value: unknown): JsonSerializable {
  if (value === null) return null;
  if (typeof value === "string" || typeof value === "number" || typeof value === "boolean") {
    return value;
  }
  if (Array.isArray(value)) {
    const result: JsonSerializable[] = [];
    for (const item of value) {
      result.push(toJsonSerializable(item));
    }
    return result;
  }
  if (typeof value === "object") {
    const result: Record<string, JsonSerializable> = {};
    for (const [key, item] of Object.entries(value)) {
      result[key] = toJsonSerializable(item);
    }
    return result;
  }
  throw new ApiError(500, "Associate archive contains unsupported data");
}

function toPrismaInputJsonObject(value: object): Prisma.InputJsonObject {
  const serialized = JSON.stringify(value);
  if (!serialized) {
    throw new ApiError(500, "Unable to serialize associate archive data");
  }
  const parsed: unknown = JSON.parse(serialized);
  if (parsed === null || typeof parsed !== "object" || Array.isArray(parsed)) {
    throw new ApiError(500, "Unable to serialize associate archive data");
  }
  const result = toJsonSerializable(parsed);
  if (result === null || Array.isArray(result) || typeof result !== "object") {
    throw new ApiError(500, "Unable to serialize associate archive data");
  }
  return result;
}

interface NetworkMemberRecord {
  id: string;
  name: string;
  memberCode: string;
  sponsorMemberId: string | null;
  profilePhotoKey: string | null;
  status: string;
  rankName: string;
}

interface NetworkQueryRecord extends NetworkMemberRecord {
  relation: "downline" | "upline";
  depth: number;
}

interface NetworkNode {
  id: string;
  name: string;
  memberCode: string;
  status: string;
  rank: string;
  profilePhotoUrl: string | null;
  sponsoredMembers: NetworkNode[];
}

function toNetworkNode(member: NetworkMemberRecord): NetworkNode {
  return {
    id: member.id,
    name: member.name,
    memberCode: member.memberCode,
    status: member.status,
    rank: member.rankName,
    profilePhotoUrl: null,
    sponsoredMembers: [],
  };
}

export async function listMembers(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const {
      search,
      status,
      createdFrom,
      createdBefore,
      sortBy,
      sortOrder,
      page,
      pageSize,
      forSponsor,
    } = req.query as Record<string, string | undefined>;

    const isSponsorLookup = forSponsor === "true";

    if (
      createdFrom &&
      createdBefore &&
      new Date(createdFrom).getTime() >= new Date(createdBefore).getTime()
    ) {
      throw new ApiError(400, "The associate created-date range is invalid");
    }

    const where: Prisma.MemberWhereInput = {};
    if (status) {
      where.status = status as Prisma.MemberWhereInput["status"];
    }
    if (createdFrom || createdBefore) {
      where.createdAt = {
        ...(createdFrom ? { gte: new Date(createdFrom) } : {}),
        ...(createdBefore ? { lt: new Date(createdBefore) } : {}),
      };
    }
    if (isSponsorLookup) {
      where.status = "ACTIVE";
    }
    if (search) {
      where.OR = [
        { name: { contains: search, mode: "insensitive" } },
        { memberCode: { contains: search, mode: "insensitive" } },
      ];
    }

    const take = isSponsorLookup ? 50 : Math.min(Number(pageSize) || 20, 100);
    const currentPage = Math.max(Number(page) || 1, 1);
    const skip = isSponsorLookup ? 0 : (currentPage - 1) * take;

    const orderBy: Prisma.MemberOrderByWithRelationInput = sortBy
      ? { [sortBy]: sortOrder === "desc" ? "desc" : "asc" }
      : { createdAt: "desc" };

    const [members, total] = await Promise.all([
      prisma.member.findMany({
        where,
        include: memberInclude,
        orderBy,
        take,
        skip,
      }),
      prisma.member.count({ where }),
    ]);

    if (isSponsorLookup) {
      res.json({
        members: members.map((m) => ({ id: m.id, name: m.name, memberCode: m.memberCode })),
      });
      return;
    }

    res.json({
      members: members.map((m) => serializeMember(m, m.user.userId)),
      pagination: { page: currentPage, pageSize: take, total, totalPages: Math.ceil(total / take) || 1 },
    });
  } catch (err) {
    next(err);
  }
}

export async function getMyMember(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    if (!req.user?.memberId) {
      throw new ApiError(404, "No associate profile linked to this account");
    }
    const member = await prisma.member.findUnique({
      where: { id: req.user.memberId },
      include: memberInclude,
    });
    if (!member) {
      throw new ApiError(404, "Associate not found");
    }
    res.json({ member: serializeOwnMember(member, member.user.userId) });
  } catch (err) {
    next(err);
  }
}

export async function getMyNetwork(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    if (!req.user?.memberId) {
      throw new ApiError(404, "No associate profile linked to this account");
    }

    const records = await prisma.$queryRaw<NetworkQueryRecord[]>`
      WITH RECURSIVE downline AS (
        SELECT member."id", member."name", member."memberCode", member."sponsorMemberId",
          member."profilePhotoKey", member."status", rank."name" AS "rankName",
          0::int AS "depth", ARRAY[member."id"]::text[] AS "path"
        FROM "Member" AS member
        JOIN "Rank" AS rank ON rank."id" = member."rankId"
        WHERE member."id" = ${req.user.memberId}
        UNION ALL
        SELECT child."id", child."name", child."memberCode", child."sponsorMemberId",
          child."profilePhotoKey", child."status", rank."name" AS "rankName",
          parent."depth" + 1, parent."path" || child."id"
        FROM downline AS parent
        JOIN "Member" AS child ON child."sponsorMemberId" = parent."id"
        JOIN "Rank" AS rank ON rank."id" = child."rankId"
        WHERE NOT child."id" = ANY(parent."path")
      ), upline AS (
        SELECT sponsor."id", sponsor."name", sponsor."memberCode", sponsor."sponsorMemberId",
          sponsor."profilePhotoKey", sponsor."status", rank."name" AS "rankName",
          1::int AS "depth", ARRAY[current."id", sponsor."id"]::text[] AS "path"
        FROM "Member" AS current
        JOIN "Member" AS sponsor ON sponsor."id" = current."sponsorMemberId"
        JOIN "Rank" AS rank ON rank."id" = sponsor."rankId"
        WHERE current."id" = ${req.user.memberId}
        UNION ALL
        SELECT sponsor."id", sponsor."name", sponsor."memberCode", sponsor."sponsorMemberId",
          sponsor."profilePhotoKey", sponsor."status", rank."name" AS "rankName",
          parent."depth" + 1, parent."path" || sponsor."id"
        FROM upline AS parent
        JOIN "Member" AS sponsor ON sponsor."id" = parent."sponsorMemberId"
        JOIN "Rank" AS rank ON rank."id" = sponsor."rankId"
        WHERE NOT sponsor."id" = ANY(parent."path")
      )
      SELECT 'downline'::text AS "relation", "id", "name", "memberCode", "sponsorMemberId",
        "profilePhotoKey", "status", "rankName", "depth" FROM downline
      UNION ALL
      SELECT 'upline'::text AS "relation", "id", "name", "memberCode", "sponsorMemberId",
        "profilePhotoKey", "status", "rankName", "depth" FROM upline
    `;
    const member = records.find((record) => record.relation === "downline" && record.depth === 0);
    if (!member) {
      throw new ApiError(404, "Associate not found");
    }

    const sponsorChain = records
      .filter((record) => record.relation === "upline")
      .sort((left, right) => right.depth - left.depth)
      .map(toNetworkNode);
    const profilePhotoKeys = new Map<string, string | null>([
      [member.id, member.profilePhotoKey],
    ]);
    const visited = new Set([member.id]);
    for (const sponsor of sponsorChain) {
      visited.add(sponsor.id);
      const record = records.find((item) => item.relation === "upline" && item.id === sponsor.id);
      profilePhotoKeys.set(sponsor.id, record?.profilePhotoKey ?? null);
    }

    const tree = toNetworkNode(member);
    const nodes = new Map([[member.id, tree]]);
    const descendants = records
      .filter((record) => record.relation === "downline" && record.depth > 0)
      .sort((left, right) => left.depth - right.depth || left.name.localeCompare(right.name) || left.memberCode.localeCompare(right.memberCode));
    for (const child of descendants) {
      if (visited.has(child.id) || !child.sponsorMemberId) continue;
      visited.add(child.id);
      profilePhotoKeys.set(child.id, child.profilePhotoKey);
      const childNode = toNetworkNode(child);
      nodes.get(child.sponsorMemberId)?.sponsoredMembers.push(childNode);
      nodes.set(child.id, childNode);
    }

    await Promise.all(
      [...sponsorChain, ...nodes.values()].map(async (node) => {
        const key = profilePhotoKeys.get(node.id);
        node.profilePhotoUrl = key ? await createProfilePhotoUrl(key) : null;
      })
    );

    res.json({ sponsorChain, member: tree });
  } catch (err) {
    next(err);
  }
}

export async function getMemberById(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const { id } = req.params;
    const member = await prisma.member.findUnique({
      where: { id },
      include: memberInclude,
    });
    if (!member) {
      throw new ApiError(404, "Associate not found");
    }
    res.json({ member: serializeAdminMember(member, member.user.userId) });
  } catch (err) {
    next(err);
  }
}

async function sendProfilePhotoUrl(
  memberId: string,
  source: "member" | "admin",
  res: Response
): Promise<void> {
  logInfo("profile_photo.fetch.started", { source });
  const member = await prisma.member.findUnique({
    where: { id: memberId },
    select: { profilePhotoKey: true },
  });
  if (!member) {
    logWarning("profile_photo.fetch.member_not_found", { source });
    throw new ApiError(404, "Associate not found");
  }
  if (!member.profilePhotoKey) {
    logInfo("profile_photo.fetch.no_photo_key", { source });
    throw new ApiError(404, "No profile photo has been uploaded");
  }
  logInfo("profile_photo.fetch.key_found", { source });
  const url = await createProfilePhotoUrl(member.profilePhotoKey);
  logInfo("profile_photo.fetch.completed", { source });
  res.json({ url });
}

export async function getMyProfilePhoto(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    if (!req.user?.memberId) {
      throw new ApiError(404, "No associate profile linked to this account");
    }
    await sendProfilePhotoUrl(req.user.memberId, "member", res);
  } catch (err) {
    next(err);
  }
}

export async function getMemberProfilePhoto(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    await sendProfilePhotoUrl(req.params.id, "admin", res);
  } catch (err) {
    next(err);
  }
}

async function sendAssociateIdCard(memberId: string, res: Response): Promise<void> {
  const member = await prisma.member.findUnique({
    where: { id: memberId },
    select: {
      name: true,
      phone: true,
      memberCode: true,
      status: true,
      createdAt: true,
      profilePhotoKey: true,
      rank: { select: { name: true } },
    },
  });
  if (!member) {
    throw new ApiError(404, "Associate not found");
  }

  const photo = member.profilePhotoKey ? await getProfilePhoto(member.profilePhotoKey) : null;
  const pdf = await createAssociateIdCardPdf(member, photo);

  res.setHeader("Content-Type", "application/pdf");
  res.setHeader(
    "Content-Disposition",
    `attachment; filename="${member.memberCode}-id-card.pdf"`
  );
  res.setHeader("Cache-Control", "private, no-store");
  res.send(pdf);
}

export async function downloadMyAssociateIdCard(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    if (!req.user?.memberId) {
      throw new ApiError(404, "No associate profile linked to this account");
    }
    await sendAssociateIdCard(req.user.memberId, res);
  } catch (err) {
    next(err);
  }
}

export async function downloadAssociateIdCard(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    await sendAssociateIdCard(req.params.id, res);
  } catch (err) {
    next(err);
  }
}

async function saveProfilePhoto(
  memberId: string,
  req: Request,
  res: Response
): Promise<void> {
  const member = await prisma.member.findUnique({
    where: { id: memberId },
    select: { id: true },
  });
  if (!member) {
    throw new ApiError(404, "Associate not found");
  }

  const key = `member-photos/${memberId}/profile.webp`;
  const url = await uploadProfilePhoto(key, req.header("content-type"), req.body);
  await prisma.member.update({
    where: { id: memberId },
    data: { profilePhotoKey: key },
  });
  res.json({ url, hasProfilePhoto: true });
}

export async function uploadMyProfilePhoto(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    if (!req.user?.memberId) {
      throw new ApiError(404, "No associate profile linked to this account");
    }
    await saveProfilePhoto(req.user.memberId, req, res);
  } catch (err) {
    next(err);
  }
}

export async function uploadMemberProfilePhoto(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    await saveProfilePhoto(req.params.id, req, res);
  } catch (err) {
    next(err);
  }
}

export async function createMember(
  req: Request<unknown, unknown, CreateMemberInput>,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const input = req.body;
    const createdByUserId = req.user?.id;
    if (!createdByUserId) {
      throw new ApiError(401, "Not authenticated");
    }
    const result = await registerMember(input, createdByUserId);

    res.status(201).json({
      member: serializeMember(result.member, result.user.userId),
      credentials: result.credentials,
      delivery: result.delivery,
    });
  } catch (err) {
    next(err);
  }
}

export async function updateMember(
  req: Request<{ id: string }, unknown, UpdateMemberInput>,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const { id } = req.params;
    const input = req.body;

    const existing = await prisma.member.findUnique({ where: { id }, include: { rank: true } });
    if (!existing) {
      throw new ApiError(404, "Associate not found");
    }
    const bookingAmountChanged =
      input.bookingAmount !== undefined &&
      !new Prisma.Decimal(input.bookingAmount).equals(existing.bookingAmount);
    const updatedByUserId = req.user?.id;
    if (bookingAmountChanged && !updatedByUserId) {
      throw new ApiError(401, "Not authenticated");
    }

    const sponsorMemberId =
      input.sponsorMemberId !== undefined ? input.sponsorMemberId : existing.sponsorMemberId;
    let sponsorCommissionPercentage: number | null = null;
    if (sponsorMemberId) {
      if (input.sponsorMemberId && sponsorMemberId === id) {
        throw new ApiError(400, "An associate cannot sponsor themselves");
      }
      const sponsor = await prisma.member.findUnique({
        where: { id: sponsorMemberId },
        include: { rank: true },
      });
      if (!sponsor || (input.sponsorMemberId && sponsor.status !== "ACTIVE")) {
        throw new ApiError(400, "The selected sponsor must be an existing active associate");
      }
      sponsorCommissionPercentage = sponsor.rank.commissionPercentage;
    }

    const rank = input.rankId
      ? await prisma.rank.findUnique({ where: { id: input.rankId } })
      : existing.rank;
    if (!rank) {
      throw new ApiError(400, "rankId does not reference an existing rank");
    }
    if (
      sponsorCommissionPercentage !== null &&
      rank.commissionPercentage > sponsorCommissionPercentage
    ) {
      throw new ApiError(
        400,
        "An associate's rank cannot be higher than their sponsor's rank",
        "RANK_HIERARCHY"
      );
    }

    const member = await prisma.$transaction(async (tx) => {
      const updatedMember = await tx.member.update({
        where: { id },
        data: {
          ...(input.name !== undefined ? { name: input.name } : {}),
          ...(input.phone !== undefined ? { phone: input.phone } : {}),
          ...(input.email !== undefined ? { email: input.email } : {}),
          ...(input.address !== undefined ? { address: input.address } : {}),
          ...(input.dateOfBirth !== undefined ? { dateOfBirth: new Date(input.dateOfBirth) } : {}),
          ...(input.aadhaarNumber !== undefined ? { aadhaarNumber: input.aadhaarNumber } : {}),
          ...(input.panNumber !== undefined ? { panNumber: input.panNumber } : {}),
          ...(input.bookingAmount !== undefined ? { bookingAmount: input.bookingAmount } : {}),
          ...(input.nomineeName !== undefined ? { nomineeName: input.nomineeName } : {}),
          ...(input.relationship !== undefined ? { relationship: input.relationship } : {}),
          ...(input.rankId !== undefined ? { rankId: input.rankId } : {}),
          ...(input.sponsorMemberId !== undefined ? { sponsorMemberId: input.sponsorMemberId } : {}),
        },
        include: memberDetailInclude,
      });

      if (bookingAmountChanged && input.bookingAmount !== undefined) {
        const openingBalance = await tx.memberLedgerEntry.findFirst({
          where: { memberId: id, source: "OPENING_BALANCE" },
          orderBy: { createdAt: "asc" },
          select: { id: true },
        });
        if (openingBalance) {
          await tx.memberLedgerEntry.update({
            where: { id: openingBalance.id },
            data: { amount: input.bookingAmount },
          });
        } else {
          await tx.memberLedgerEntry.create({
            data: {
              memberId: id,
              createdByUserId: updatedByUserId,
              direction: "CREDIT",
              source: "OPENING_BALANCE",
              amount: input.bookingAmount,
              description: "Opening balance from booking amount",
            },
          });
        }

        const commissionAmount = calculateCommissionAmount(
          input.bookingAmount,
          JOINING_COMMISSION_PERCENTAGE
        );
        const joiningCommissions = await tx.commission.findMany({
          where: { type: "JOINING", sourceMemberId: id },
          select: { id: true },
        });
        for (const joiningCommission of joiningCommissions) {
          const commission = await tx.commission.update({
            where: { id: joiningCommission.id },
            data: {
              baseAmount: input.bookingAmount,
              percentage: JOINING_COMMISSION_PERCENTAGE,
              ...calculateCommissionBreakdown(commissionAmount),
            },
          });
          await syncCommissionLedgerEntry(
            tx,
            commission,
            `Joining commission from associate ${updatedMember.memberCode}`
          );
        }
      }

      return updatedMember;
    });

    res.json({ member: serializeMember(member, member.user.userId) });
  } catch (err) {
    next(err);
  }
}

export async function deleteMember(
  req: Request<{ id: string }, unknown, DeleteMemberInput>,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const { id } = req.params;
    const deletedByUserId = req.user?.id;
    const deletedByLogin = req.user?.userId;
    if (!deletedByUserId || !deletedByLogin) {
      throw new ApiError(401, "Not authenticated");
    }

    const archivedMember = await prisma.$transaction(async (tx) => {
      const member = await tx.member.findUnique({
        where: { id },
        include: {
          user: {
            select: {
              id: true,
              userId: true,
              role: true,
              status: true,
              mustChangePassword: true,
              createdAt: true,
              updatedAt: true,
            },
          },
          rank: true,
          sponsor: { select: { id: true, name: true, memberCode: true } },
          sponsees: {
            select: { id: true, name: true, memberCode: true, sponsorMemberId: true },
          },
        },
      });
      if (!member) {
        throw new ApiError(404, "Associate not found");
      }

      const [
        sales,
        ledgerEntries,
        ledgerEntriesCreatedByAccount,
        submittedReferrals,
        convertedReferrals,
        referralsReviewedByAccount,
      ] = await Promise.all([
        tx.sale.findMany({
          where: { OR: [{ memberId: id }, { createdByUserId: member.userId }] },
        }),
        tx.memberLedgerEntry.findMany({ where: { memberId: id } }),
        tx.memberLedgerEntry.findMany({
          where: { createdByUserId: member.userId, memberId: { not: id } },
        }),
        tx.memberReferral.findMany({
          where: { referrerMemberId: id },
          include: {
            reviewedBy: { select: { id: true, userId: true } },
            convertedMember: { select: { id: true, name: true, memberCode: true } },
          },
        }),
        tx.memberReferral.findMany({
          where: { convertedMemberId: id },
          include: {
            referrer: { select: { id: true, name: true, memberCode: true } },
            reviewedBy: { select: { id: true, userId: true } },
          },
        }),
        tx.memberReferral.findMany({
          where: { reviewedByUserId: member.userId },
        }),
      ]);
      const saleIds = sales.map((sale) => sale.id);
      const commissions = await tx.commission.findMany({
        where: {
          OR: [
            { memberId: id },
            { sourceMemberId: id },
            ...(saleIds.length > 0 ? [{ saleId: { in: saleIds } }] : []),
          ],
        },
      });

      const photoKey = member.profilePhotoKey;
      const archive = await tx.archivedMember.create({
        data: {
          originalMemberId: member.id,
          memberCode: member.memberCode,
          name: member.name,
          deletionReason: req.body.reason,
          deletedByUserId,
          deletedByLogin,
          snapshot: toPrismaInputJsonObject({
            member,
            sales,
            commissions,
            ledgerEntries,
            ledgerEntriesCreatedByAccount,
            submittedReferrals,
            convertedReferrals,
            reviewedReferrals: referralsReviewedByAccount,
          }),
          profilePhotoKey: photoKey,
          profilePhotoWasPresent: Boolean(photoKey),
          profilePhotoCleanupPending: Boolean(photoKey),
        },
        select: { id: true },
      });

      await tx.commission.deleteMany({
        where: { id: { in: commissions.map((commission) => commission.id) } },
      });
      await tx.memberLedgerEntry.deleteMany({ where: { memberId: id } });
      await tx.memberReferral.deleteMany({
        where: { OR: [{ referrerMemberId: id }, { convertedMemberId: id }] },
      });
      await tx.member.updateMany({
        where: { sponsorMemberId: id },
        data: { sponsorMemberId: null },
      });
      await tx.sale.deleteMany({ where: { id: { in: saleIds } } });
      await tx.member.delete({ where: { id } });
      await tx.user.delete({ where: { id: member.userId } });
      return { id: archive.id, photoKey };
    }, { timeout: 30_000 });

    let profilePhotoCleanupPending = Boolean(archivedMember.photoKey);
    if (archivedMember.photoKey) {
      try {
        await deleteProfilePhoto(archivedMember.photoKey);
        await prisma.archivedMember.update({
          where: { id: archivedMember.id },
          data: { profilePhotoKey: null, profilePhotoCleanupPending: false },
        });
        profilePhotoCleanupPending = false;
      } catch (err) {
        logError("associate_archive.profile_photo_cleanup_pending", err, {
          archivedMemberId: archivedMember.id,
        });
      }
    }

    res.json({
      message: "Associate archived and deleted",
      archiveId: archivedMember.id,
      profilePhotoCleanupPending,
    });
  } catch (err) {
    next(err);
  }
}

export async function resetMemberPassword(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const { id } = req.params;

    const member = await prisma.member.findUnique({ where: { id }, include: { user: true } });
    if (!member) {
      throw new ApiError(404, "Associate not found");
    }

    const tempPassword = generateTempPassword();
    const passwordHash = await hashPassword(tempPassword);

    await prisma.$transaction(async (tx) => {
      await tx.user.update({
        where: { id: member.userId },
        data: { passwordHash, mustChangePassword: true },
      });
      await tx.$executeRaw`UPDATE "User" SET "sessionVersion" = "sessionVersion" + 1 WHERE "id" = ${member.userId}`;
    });

    const [email, whatsapp] = await Promise.all([
      sendMemberCredentialsEmail(
        member.email,
        member.name,
        member.user.userId,
        tempPassword
      ),
      sendMemberCredentialsWhatsApp(member.phone, member.user.userId, tempPassword),
    ]);

    res.json({
      credentials: {
        userId: member.user.userId,
        tempPassword,
      },
      delivery: { email, whatsapp },
    });
  } catch (err) {
    next(err);
  }
}
