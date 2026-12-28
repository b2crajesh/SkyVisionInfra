import sharp from "sharp";
import { ApiError } from "../middleware/errorHandler";
import {
  createProfilePhotoUrl,
  deleteProfilePhoto,
  storeProfilePhoto,
  verifyProfilePhotoReadAccess,
} from "./profilePhotoStorage";
import { logError } from "../utils/logger";

export async function uploadProfilePhoto(
  key: string,
  contentTypeHeader: string | undefined,
  image: unknown,
  cleanupOnFailure = false
): Promise<string> {
  const contentType = contentTypeHeader?.split(";")[0].trim().toLowerCase();
  if (!contentType || !["image/jpeg", "image/png", "image/webp"].includes(contentType)) {
    throw new ApiError(415, "Choose a JPEG, PNG, or WebP image");
  }
  if (!Buffer.isBuffer(image) || image.length === 0) {
    throw new ApiError(400, "The uploaded photo is empty or invalid");
  }

  let optimizedImage: Buffer;
  try {
    const metadata = await sharp(image, { limitInputPixels: 40_000_000 }).metadata();
    if (!["jpeg", "png", "webp"].includes(metadata.format ?? "")) {
      throw new ApiError(415, "Choose a JPEG, PNG, or WebP image");
    }
    optimizedImage = await sharp(image, { limitInputPixels: 40_000_000 })
      .rotate()
      .resize(512, 512, { fit: "inside", withoutEnlargement: true })
      .webp({ quality: 82 })
      .toBuffer();
  } catch (error) {
    if (error instanceof ApiError) throw error;
    throw new ApiError(400, "The uploaded file is not a valid image");
  }

  await storeProfilePhoto(key, optimizedImage);
  try {
    await verifyProfilePhotoReadAccess(key);
    return await createProfilePhotoUrl(key);
  } catch (error) {
    if (cleanupOnFailure) {
      try {
        await deleteProfilePhoto(key);
      } catch (cleanupError) {
        logError("profile_photo.upload.cleanup_failed", cleanupError);
      }
    }
    throw error;
  }
}
