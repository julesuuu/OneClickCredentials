// Public UploadThing storage requires an explicit opt-in.
export function photoProvider(): "uploadthing" | "cloudinary" | "disabled" {
  const provider = process.env.PROFILE_PHOTO_PROVIDER ?? "cloudinary";
  if (provider === "uploadthing" || provider === "cloudinary") return provider;
  return "disabled";
}
