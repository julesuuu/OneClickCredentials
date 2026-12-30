import { v2 as cloudinary } from "cloudinary";
import { readPhotoBytes } from "./photo-bytes";
import { PROFILE_PHOTO_BYTES } from "./profile-photo";

export function cloudinaryReady() {
  const target = process.env.VERCEL_ENV ?? "local";
  return process.env.CLOUDINARY_ENVIRONMENT === target &&
    /^cloudinary:\/\/[\w-]+:[\w-]+@[a-z0-9_-]+\/?$/i.test(process.env.CLOUDINARY_URL ?? "");
}

const PHOTO_FOLDER = "occ-profiles";

export function photoKey(id: string) {
  if (!/^[0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12}$/.test(id)) {
    throw new Error("Invalid photo identifier");
  }
  return `${PHOTO_FOLDER}/${id}`;
}

const delivery = { resource_type: "image", type: "authenticated" } as const;

export async function uploadPhoto(id: string, bytes: Buffer) {
  if (!cloudinaryReady()) throw new Error("Photo storage unavailable");
  const key = photoKey(id);
  return new Promise<void>((resolve, reject) => {
    const stream = cloudinary.uploader.upload_stream({
      ...delivery,
      asset_folder: PHOTO_FOLDER,
      public_id: key,
      overwrite: false,
      allowed_formats: ["webp"],
      timeout: 20_000,
    }, (error, asset) => {
      if (error || !asset || asset.public_id !== key || asset.type !== delivery.type ||
          asset.resource_type !== "image" || asset.format !== "webp" ||
          asset.bytes !== bytes.length || asset.existing) {
        reject(new Error("Photo upload unconfirmed"));
        return;
      }
      resolve();
    });
    stream.on("error", () => reject(new Error("Photo upload interrupted")));
    stream.end(bytes);
  });
}

export async function downloadPhoto(id: string, size: number) {
  if (!cloudinaryReady() || size < 1 || size > PROFILE_PHOTO_BYTES) return null;
  // The signed URL must never reach the browser, Next image optimizer or database.
  const url = cloudinary.url(photoKey(id), {
    ...delivery, format: "webp", sign_url: true, secure: true,
    signature_algorithm: "sha256", long_url_signature: false,
  });
  const response = await fetch(url, {
    cache: "no-store", redirect: "error", signal: AbortSignal.timeout(8000),
  });
  const mediaType = response.headers.get("content-type")?.split(";")[0]?.trim().toLowerCase();
  if (response.status !== 200 || mediaType !== "image/webp" || !response.body) return null;
  const bytes = await readPhotoBytes(response.body, size);
  return bytes?.length === size && bytes.toString("ascii", 0, 4) === "RIFF" &&
    bytes.toString("ascii", 8, 12) === "WEBP" ? bytes : null;
}

export async function destroyPhoto(id: string) {
  if (!cloudinaryReady()) throw new Error("Photo storage unavailable");
  const result = await cloudinary.uploader.destroy(photoKey(id), {
    ...delivery, invalidate: true,
  });
  if (result?.result !== "ok") throw new Error("Photo deletion unconfirmed");
}
