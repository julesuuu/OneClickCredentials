export const PROFILE_PHOTO_MB = 4;

export function photoFileError(file: Pick<File, "type" | "size">) {
  if (!file.type.startsWith("image/") || !file.size) {
    return "Choose an image file, such as a JPG or PNG.";
  }
  if (file.size > PROFILE_PHOTO_MB * 1024 * 1024) {
    return `This photo is too large. Choose a photo up to ${PROFILE_PHOTO_MB} MB.`;
  }
  return null;
}
