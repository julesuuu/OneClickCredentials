"use server";

import { UTApi } from "uploadthing/server";
import { isAuthError, logAndRethrowAuthError, requireStudent } from "@/lib/auth-guards";
import prisma from "@/lib/prisma";
import { PROFILE_PHOTO_BYTES, PROFILE_PHOTO_TYPES } from "@/lib/profile-photo";

const utapi = new UTApi();

export async function updateProfileImage(imageUrl: string) {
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

  await prisma.$transaction(async (tx) => {
    await tx.user.update({
      where: { id: session.user.id },
      data: { image: imageUrl },
    });

    if (previous) {
      await tx.upload.delete({ where: { id: previous.id } });
    }
  });

  if (previous?.fileKey) {
    try {
      await utapi.deleteFiles(previous.fileKey);
    } catch (error) {
      console.error("Failed to delete previous profile image", error);
    }
  }

  return { success: true };
}
