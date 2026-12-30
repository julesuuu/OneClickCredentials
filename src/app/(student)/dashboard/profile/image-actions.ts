"use server";

import { UTApi } from "uploadthing/server";
import { isAuthError, logAndRethrowAuthError, requireStudent } from "@/lib/auth-guards";
import prisma from "@/lib/prisma";
import { PRIVATE_PHOTO_PATH, PROFILE_PHOTO_BYTES, PROFILE_PHOTO_TYPES } from "@/lib/profile-photo";
import { photoProvider } from "@/lib/photo-provider";

export async function updateProfileImage(imageUrl: string) {
  if (photoProvider() !== "uploadthing") {
    return { success: false, error: "Refresh your profile before changing your photo." };
  }
  let session;
  try {
    session = await requireStudent();
  } catch (error) {
    if (!isAuthError(error)) {
      logAndRethrowAuthError("Profile photo guard failed", error);
    }
    return { success: false, error: "Unauthorized" };
  }

  if (typeof imageUrl !== "string" || !imageUrl.trim()) {
    return { success: false, error: "Upload a photo to continue." };
  }

  const user = await prisma.user.findUnique({
    where: { id: session.user.id },
    select: {
      image: true,
      studentProfile: { select: { id: true } },
    },
  });

  if (!user?.studentProfile) {
    return { success: false, error: "Complete your profile first." };
  }
  if (user.image?.startsWith(PRIVATE_PHOTO_PATH)) {
    return { success: false, error: "Private photo uploads are temporarily unavailable." };
  }

  // Only accept a file this student uploaded through the profile endpoint.
  const upload = await prisma.upload.findFirst({
    where: {
      url: imageUrl,
      category: "profileImage",
      fileType: { in: PROFILE_PHOTO_TYPES },
      fileSize: { gt: 0, lte: PROFILE_PHOTO_BYTES },
      studentProfileId: user.studentProfile.id,
    },
    select: { id: true },
  });

  if (!upload) {
    return { success: false, error: "Upload a photo from this page." };
  }

  const previous =
    user.image && user.image !== imageUrl
      ? await prisma.upload.findFirst({
          where: {
            url: user.image,
            category: "profileImage",
            studentProfileId: user.studentProfile.id,
          },
          select: { id: true, fileKey: true },
        })
      : null;

  const saved = await prisma.$transaction(async (tx) => {
    const result = await tx.user.updateMany({
      where: { id: session.user.id, image: user.image },
      data: { image: imageUrl },
    });
    if (!result.count) return false;
    if (previous) {
      await tx.upload.update({
        where: { id: previous.id },
        data: { category: "profileCleanup" },
      });
    }
    return true;
  });
  if (!saved) return { success: false, error: "Your profile changed. Refresh and try again." };

  if (previous) {
    try {
      if (!previous.fileKey) throw new Error("Missing file key");
      const result = await new UTApi().deleteFiles(previous.fileKey);
      if (!result.success || result.deletedCount !== 1) throw new Error("Unconfirmed deletion");
      await prisma.upload.delete({ where: { id: previous.id } });
    } catch {
      console.error("Failed to delete previous profile image");
    }
  }

  return { success: true };
}
