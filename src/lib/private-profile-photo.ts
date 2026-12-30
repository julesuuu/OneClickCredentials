import { randomUUID } from "node:crypto";
import prisma from "@/lib/prisma";
import { destroyPhoto, downloadPhoto, photoKey, uploadPhoto } from "./cloudinary-photos";
import { PRIVATE_PHOTO_PATH } from "./profile-photo";

const ACTIVE = "cloudinaryProfile";
const PENDING = "cloudinaryPending";
const CLEANUP = "cloudinaryCleanup";

export interface PhotoOwner {
  userId: string;
  profileId: string;
  image: string | null;
}

export async function currentPhoto(userId: string, id: string) {
  const url = PRIVATE_PHOTO_PATH + id;
  const photo = await prisma.upload.findFirst({
    where: {
      id, url, fileKey: photoKey(id), category: ACTIVE, fileType: "image/webp",
      studentProfile: { userId, isProfileComplete: true, user: { image: url } },
    },
    select: { fileSize: true },
  });
  return photo ? downloadPhoto(id, photo.fileSize) : null;
}

async function cleanup(id: string) {
  try {
    await destroyPhoto(id);
    await prisma.upload.delete({ where: { id, category: CLEANUP } });
  } catch {
    // Retain the reference for reconciliation; the active image is already committed.
    console.error("Failed to delete inactive profile photo");
  }
}

export async function savePhoto(owner: PhotoOwner, bytes: Buffer) {
  const { userId, profileId, image } = owner;
  const id = randomUUID();
  const url = PRIVATE_PHOTO_PATH + id;
  // A timeout can leave a remote object even if the SDK never acknowledged it.
  await prisma.upload.create({
    data: {
      id, url, fileKey: photoKey(id), name: "avatar.webp", category: PENDING,
      fileType: "image/webp", fileSize: bytes.length, studentProfileId: profileId,
    },
  });
  await uploadPhoto(id, bytes);
  const result = await prisma.$transaction(async (tx) => {
    const saved = await tx.user.updateMany({
      where: {
        id: userId, image,
        studentProfile: { id: profileId, isProfileComplete: true },
      },
      data: { image: url },
    });
    await tx.upload.update({
      where: { id, category: PENDING },
      data: { category: saved.count ? ACTIVE : CLEANUP },
    });
    if (!saved.count) return { saved: false, remove: id };

    // Keep the legacy provider's records intact until a reviewed migration.
    if (image?.startsWith(PRIVATE_PHOTO_PATH)) {
      const previous = image.slice(PRIVATE_PHOTO_PATH.length);
      await tx.upload.update({
        where: {
          id: previous, studentProfileId: profileId, category: ACTIVE,
          url: image, fileKey: photoKey(previous),
        },
        data: { category: CLEANUP },
      });
      return { saved: true, remove: previous };
    }
    return { saved: true, remove: null };
  });
  // Never delete on an ambiguous transaction error.
  if (result.remove) await cleanup(result.remove);
  return result.saved;
}
