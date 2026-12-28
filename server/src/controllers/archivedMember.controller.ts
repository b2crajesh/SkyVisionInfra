import { NextFunction, Request, Response } from "express";
import { Prisma } from "@prisma/client";
import { prisma } from "../utils/prisma";
import { ApiError } from "../middleware/errorHandler";
import { deleteProfilePhoto } from "../services/profilePhotoStorage";
import { logInfo } from "../utils/logger";

const archivedMemberSummarySelect = {
  id: true,
  originalMemberId: true,
  memberCode: true,
  name: true,
  deletionReason: true,
  deletedByUserId: true,
  deletedByLogin: true,
  deletedAt: true,
  profilePhotoWasPresent: true,
  profilePhotoCleanupPending: true,
} satisfies Prisma.ArchivedMemberSelect;

export async function listArchivedMembers(
  req: Request<
    unknown,
    unknown,
    unknown,
    { search?: string; page?: string | number; pageSize?: string | number }
  >,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const search = req.query.search?.trim();
    const page = Number(req.query.page) || 1;
    const pageSize = Math.min(Number(req.query.pageSize) || 25, 100);
    const where: Prisma.ArchivedMemberWhereInput = search
      ? {
          OR: [
            { name: { contains: search, mode: "insensitive" } },
            { memberCode: { contains: search, mode: "insensitive" } },
          ],
        }
      : {};

    const [archivedMembers, total] = await Promise.all([
      prisma.archivedMember.findMany({
        where,
        orderBy: { deletedAt: "desc" },
        skip: (page - 1) * pageSize,
        take: pageSize,
        select: archivedMemberSummarySelect,
      }),
      prisma.archivedMember.count({ where }),
    ]);

    res.json({
      archivedMembers,
      pagination: { page, pageSize, total, totalPages: Math.ceil(total / pageSize) },
    });
  } catch (err) {
    next(err);
  }
}

export async function getArchivedMember(
  req: Request<{ id: string }>,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const archivedMember = await prisma.archivedMember.findUnique({
      where: { id: req.params.id },
      select: { ...archivedMemberSummarySelect, snapshot: true },
    });
    if (!archivedMember) {
      throw new ApiError(404, "Archived associate not found");
    }

    res.json({ archivedMember });
  } catch (err) {
    next(err);
  }
}

export async function retryArchivedProfilePhotoCleanup(
  req: Request<{ id: string }>,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const archivedMember = await prisma.archivedMember.findUnique({
      where: { id: req.params.id },
      select: { id: true, profilePhotoKey: true, profilePhotoCleanupPending: true },
    });
    if (!archivedMember) {
      throw new ApiError(404, "Archived associate not found");
    }
    if (!archivedMember.profilePhotoKey || !archivedMember.profilePhotoCleanupPending) {
      res.json({ profilePhotoCleanupPending: false });
      return;
    }

    await deleteProfilePhoto(archivedMember.profilePhotoKey);
    await prisma.archivedMember.update({
      where: { id: archivedMember.id },
      data: { profilePhotoKey: null, profilePhotoCleanupPending: false },
    });
    logInfo("associate_archive.profile_photo_cleanup_completed", {
      archivedMemberId: archivedMember.id,
    });
    res.json({ profilePhotoCleanupPending: false });
  } catch (err) {
    next(err);
  }
}
