import { createUploadthing, type FileRouter } from "uploadthing/next";
import { UploadThingError, UTApi } from "uploadthing/server";
import { isAuthError, requireFreshSession } from "@/lib/auth-guards";
import prisma from "@/lib/prisma";
import { photoFileError, PROFILE_PHOTO_MB, PROFILE_PHOTO_TYPES } from "@/lib/profile-photo";
import { verifyPhoto } from "./verify-photo";

const f = createUploadthing();
const photoConfig = Object.fromEntries(
  PROFILE_PHOTO_TYPES.map((type) => [
    type, { maxFileSize: `${PROFILE_PHOTO_MB}MB`, maxFileCount: 1 } as const,
  ]),
);

export const ourFileRouter = {
  profileImage: f(photoConfig)
    .middleware(async ({ files }) => {
      const session = await requireFreshSession().catch((error: unknown) => {
        if (!isAuthError(error)) throw error;
        throw new UploadThingError({
          code: "FORBIDDEN",
          message: error.message,
        });
      });

      // UploadThing applies maxFileCount separately to each MIME type.
      const problem = files.length === 1 ? photoFileError(files[0]) : "Choose one photo.";
      if (problem) throw new UploadThingError({ code: "BAD_REQUEST", message: problem });

      const studentProfile = await prisma.studentProfile.findUnique({
        where: { userId: session.user.id },
        select: { id: true },
      });

      if (!studentProfile) {
        throw new Error("Complete your profile before uploading a photo.");
      }

      return { studentProfileId: studentProfile.id };
    })
    .onUploadComplete(async ({ metadata, file }) => {
      const verified = await verifyPhoto(file).catch((error) => {
        console.error("Profile photo download failed", error);
        return false;
      });
      if (!verified) {
        try {
          const result = await new UTApi().deleteFiles(file.key);
          if (!result.success || !result.deletedCount) throw new Error("File not deleted");
        } catch (error) {
          console.error("Failed to delete unverified profile photo", file.key, error);
        }
        return { error: "We couldn’t verify this photo. Try again or choose another image." };
      }
      const upload = await prisma.upload.create({
        data: {
          name: file.name,
          url: file.ufsUrl,
          fileKey: file.key,
          fileType: file.type,
          fileSize: file.size,
          category: "profileImage",
          studentProfileId: metadata.studentProfileId,
        },
      });
      return { url: file.ufsUrl, uploadId: upload.id };
    }),
} satisfies FileRouter;

export type OurFileRouter = typeof ourFileRouter;
