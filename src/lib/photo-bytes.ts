import sharp from "sharp";
import { photoFileError, PROFILE_PHOTO_BYTES, PROFILE_PHOTO_MEGAPIXELS } from "./profile-photo";

// Bound both browser uploads and storage reads even without Content-Length.
export async function readPhotoBytes(
  body: ReadableStream<Uint8Array>,
  limit = PROFILE_PHOTO_BYTES,
) {
  const reader = body.getReader();
  const chunks: Uint8Array[] = [];
  let length = 0;
  try {
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      length += value.byteLength;
      if (length > limit) return null;
      chunks.push(value);
    }
    return length ? Buffer.concat(chunks, length) : null;
  } finally {
    await reader.cancel();
  }
}

// Decode before any provider write. A static avatar never needs EXIF or animation.
export async function preparePhoto(bytes: Buffer, type: string) {
  if (photoFileError({ type, size: bytes.length })) return null;
  try {
    const options = { failOn: "warning", limitInputPixels: PROFILE_PHOTO_MEGAPIXELS * 1e6 } as const;
    const image = sharp(bytes, { ...options, animated: true });
    const info = await image.metadata();
    if (`image/${info.format}` !== type) return null;
    if ((info.pages ?? 1) > 1) await image.stats();
    return await sharp(bytes, options)
      .rotate()
      .resize(512, 512, { fit: "inside", withoutEnlargement: true })
      .webp({ quality: 90 })
      .toBuffer();
  } catch {
    return null;
  }
}
