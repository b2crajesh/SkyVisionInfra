import { NextFunction, Request, Response } from "express";
import { randomUUID } from "node:crypto";
import sharp from "sharp";
import { prisma } from "../utils/prisma";
import { ApiError } from "../middleware/errorHandler";
import { PropertyInput } from "../validators/property.validators";
import { createProfilePhotoUrl, deleteProfilePhoto, storeProfilePhoto, verifyProfilePhotoReadAccess } from "../services/profilePhotoStorage";

async function serialize(property: { id: string; title: string; location: string; description: string; size: string; price: string | null; status: string; imageKey: string | null; createdAt: Date; updatedAt: Date }) {
  return {
    id: property.id,
    title: property.title,
    location: property.location,
    description: property.description,
    size: property.size,
    price: property.price,
    status: property.status,
    imageUrl: property.imageKey ? await createProfilePhotoUrl(property.imageKey) : null,
    createdAt: property.createdAt.toISOString(),
    updatedAt: property.updatedAt.toISOString(),
  };
}

export async function listPublicProperties(_req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const properties = await prisma.property.findMany({
      where: { status: { in: ["AVAILABLE", "RESERVED", "SOLD"] } },
      orderBy: { updatedAt: "desc" },
    });
    res.json({ properties: await Promise.all(properties.map(serialize)) });
  } catch (error) { next(error); }
}

export async function listAdminProperties(_req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const properties = await prisma.property.findMany({ orderBy: { updatedAt: "desc" } });
    res.json({ properties: await Promise.all(properties.map(serialize)) });
  } catch (error) { next(error); }
}

export async function createProperty(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const input = req.body as PropertyInput;
    const property = await prisma.property.create({ data: { ...input, price: input.price || null } });
    res.status(201).json({ property: await serialize(property) });
  } catch (error) { next(error); }
}

export async function updateProperty(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const input = req.body as PropertyInput;
    const property = await prisma.property.update({
      where: { id: req.params.id },
      data: { ...input, price: input.price || null },
    });
    res.json({ property: await serialize(property) });
  } catch (error) { next(error); }
}

export async function deleteProperty(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const property = await prisma.property.findUniqueOrThrow({ where: { id: req.params.id } });
    if (property.imageKey) await deleteProfilePhoto(property.imageKey);
    await prisma.property.delete({ where: { id: property.id } });
    res.json({ message: "Property deleted" });
  } catch (error) { next(error); }
}

export async function uploadPropertyImage(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const property = await prisma.property.findUniqueOrThrow({ where: { id: req.params.id } });
    const contentType = req.header("content-type")?.split(";")[0].trim().toLowerCase();
    if (!contentType || !["image/jpeg", "image/png", "image/webp"].includes(contentType)) {
      throw new ApiError(415, "Choose a JPEG, PNG, or WebP image");
    }
    if (!Buffer.isBuffer(req.body) || req.body.length === 0) throw new ApiError(400, "The uploaded image is empty or invalid");
    let optimizedImage: Buffer;
    try {
      const metadata = await sharp(req.body, { limitInputPixels: 40_000_000 }).metadata();
      if (!["jpeg", "png", "webp"].includes(metadata.format ?? "")) throw new ApiError(415, "Choose a JPEG, PNG, or WebP image");
      optimizedImage = await sharp(req.body, { limitInputPixels: 40_000_000 }).rotate().resize(1600, 1200, { fit: "inside", withoutEnlargement: true }).webp({ quality: 84 }).toBuffer();
    } catch (error) {
      if (error instanceof ApiError) throw error;
      throw new ApiError(400, "The uploaded file is not a valid image");
    }
    const key = `properties/${property.id}/${randomUUID()}.webp`;
    await storeProfilePhoto(key, optimizedImage);
    let imageUrl: string;
    try {
      await verifyProfilePhotoReadAccess(key);
      imageUrl = await createProfilePhotoUrl(key);
    } catch (error) {
      try { await deleteProfilePhoto(key); } catch { /* The upload failure remains the useful error. */ }
      throw error;
    }
    const updated = await prisma.property.update({ where: { id: property.id }, data: { imageKey: key } });
    if (property.imageKey) {
      try { await deleteProfilePhoto(property.imageKey); } catch { /* Keep the newly uploaded image usable. */ }
    }
    res.json({ property: await serialize(updated), imageUrl });
  } catch (error) { next(error); }
}

export function rejectInvalidImage(req: Request, _res: Response, next: NextFunction): void {
  if (!Buffer.isBuffer(req.body)) { next(new ApiError(400, "Choose a JPEG, PNG, or WebP image")); return; }
  next();
}
