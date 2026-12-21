import { createUploadthing, type FileRouter } from "uploadthing/next";
import { UploadThingError } from "uploadthing/server";
import { isAuthError, requireFreshSession } from "@/lib/auth-guards";
import prisma from "@/lib/prisma";
import { PROFILE_PHOTO_MB } from "@/lib/profile-photo";

const f = createUploadthing();

export const ourFileRouter = {
  profileImage: f({
    image: { maxFileSize: `${PROFILE_PHOTO_MB}MB`, maxFileCount: 1 },
  })
    .middleware(async () => {
      const session = await requireFreshSession().catch((error: unknown) => {
        if (!isAuthError(error)) throw error;
        throw new UploadThingError({
          code: "FORBIDDEN",
          message: error.message,
        });
      });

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
