export const PROFILE_PHOTO_MB = 4;
export const PROFILE_PHOTO_MEGAPIXELS = 25;
export const PRIVATE_PHOTO_PATH = "/api/profile-photo?id=";
export const PROFILE_PHOTO_BYTES = PROFILE_PHOTO_MB * 1024 * 1024;
const extensions = new Map([
  ["image/jpeg", ["jpg", "jpeg", "jfif"]],
  ["image/png", ["png"]],
  ["image/webp", ["webp"]],
]);
export const PROFILE_PHOTO_TYPES = [...extensions.keys()];

export function photoFileError(file: Pick<File, "type" | "size"> & { name?: string }) {
  const allowed = extensions.get(file.type);
  const suffix = file.name?.split(".").pop()?.toLowerCase();
  if (!allowed || !Number.isSafeInteger(file.size) || file.size <= 0 ||
      (file.name !== undefined && (!file.name.includes(".") || !allowed.includes(suffix ?? "")))) {
    return "Choose a JPG, PNG, or WebP image file.";
  }
  if (file.size > PROFILE_PHOTO_BYTES) {
    return `This photo is too large. Choose a photo up to ${PROFILE_PHOTO_MB} MB.`;
  }
  return null;
}
