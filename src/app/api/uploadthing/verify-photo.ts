import sharp from "sharp";
import { photoFileError, PROFILE_PHOTO_MEGAPIXELS } from "@/lib/profile-photo";

interface UploadedPhoto {
  name: string;
  size: number;
  type: string;
  ufsUrl: string;
  key: string;
}

const signatures = new Map([
  ["image/jpeg", Buffer.from("ffd8ff", "hex")],
  ["image/png", Buffer.from("89504e470d0a1a0a", "hex")],
  ["image/webp", Buffer.from("RIFF")],
]);

export async function verifyPhoto(file: UploadedPhoto): Promise<boolean> {
  if (photoFileError(file)) return false;
  const url = new URL(file.ufsUrl);
  if (
    !/^https:\/\/[a-z0-9-]+\.ufs\.sh$/.test(url.origin) ||
    url.pathname !== `/f/${file.key}` || url.search || url.hash
  ) return false;

  const response = await fetch(url, {
    cache: "no-store",
    redirect: "error",
    signal: AbortSignal.timeout(8000),
  });
  if (response.status !== 200 || !response.body) throw new Error("Photo unavailable");

  // Bound the download even when the CDN omits Content-Length.
  const bytes = Buffer.alloc(file.size);
  let offset = 0;
  const reader = response.body.getReader();
  try {
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      if (offset + value.length > bytes.length) return false;
      bytes.set(value, offset);
      offset += value.length;
    }
  } finally {
    await reader.cancel();
  }

  const prefix = signatures.get(file.type);
  if (offset !== file.size || !prefix || !bytes.subarray(0, prefix.length).equals(prefix)) {
    return false;
  }
  if (file.type === "image/webp" && bytes.toString("latin1", 8, 12) !== "WEBP") {
    return false;
  }

  try {
    // Decode pixels, including animated WebP frames, without retaining a raw bitmap.
    const image = sharp(bytes, {
      animated: true,
      failOn: "warning",
      limitInputPixels: PROFILE_PHOTO_MEGAPIXELS * 1_000_000,
    });
    const { format } = await image.metadata();
    if (`image/${format}` !== file.type) return false;
    await image.stats();
    return true;
  } catch {
    return false;
  }
}
