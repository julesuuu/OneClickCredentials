import { z } from "zod";
import {
  IncompleteStudentProfileError, isAuthError, requireCompleteStudentProfile, requireStudent,
} from "@/lib/auth-guards";
import { cloudinaryReady } from "@/lib/cloudinary-photos";
import { preparePhoto, readPhotoBytes } from "@/lib/photo-bytes";
import { photoProvider } from "@/lib/photo-provider";
import { currentPhoto, savePhoto } from "@/lib/private-profile-photo";
import { PROFILE_PHOTO_BYTES, PROFILE_PHOTO_TYPES } from "@/lib/profile-photo";

const headers = {
  "Cache-Control": "private, no-store, max-age=0",
  "Cross-Origin-Resource-Policy": "same-origin",
  "X-Content-Type-Options": "nosniff",
  Vary: "Cookie",
};

const empty = (status: number) => new Response(null, { status, headers });

function failure(error: unknown) {
  if (isAuthError(error)) return empty(401);
  if (error instanceof IncompleteStudentProfileError) return empty(403);
  console.error("Profile photo operation failed");
  return empty(503);
}

export async function GET(request: Request) {
  try {
    const { user } = await requireStudent();
    const id = z.uuid().safeParse(new URL(request.url).searchParams.get("id"));
    if (!id.success) return empty(404);
    const bytes = await currentPhoto(user.id, id.data);
    if (!bytes) return empty(404);
    return new Response(new Uint8Array(bytes), {
      headers: { ...headers, "Content-Type": "image/webp" },
    });
  } catch (error) {
    return failure(error);
  }
}

export async function POST(request: Request) {
  try {
    const base = process.env.NEXT_PUBLIC_BASE_URL;
    if (!base || request.headers.get("origin") !== new URL(base).origin) return empty(403);
    if (photoProvider() !== "cloudinary" || !cloudinaryReady()) return empty(503);
    const { session, profile } = await requireCompleteStudentProfile();
    const type = request.headers.get("content-type") ?? "";
    if (!PROFILE_PHOTO_TYPES.includes(type)) return empty(415);
    if (Number(request.headers.get("content-length")) > PROFILE_PHOTO_BYTES) return empty(413);
    if (!request.body) return empty(400);
    const input = await readPhotoBytes(request.body);
    if (!input) return empty(400);
    const bytes = await preparePhoto(input, type);
    if (!bytes) return empty(400);
    const saved = await savePhoto({
      userId: session.user.id, profileId: profile.id, image: session.user.image ?? null,
    }, bytes);
    return empty(saved ? 204 : 409);
  } catch (error) {
    return failure(error);
  }
}
