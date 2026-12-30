// Unconfigured deployments retain the existing upload flow during rollout.
// Never fall back to a public upload after an explicit provider selection.
export function photoProvider(): "uploadthing" | "cloudinary" | "disabled" {
  const provider = process.env.PROFILE_PHOTO_PROVIDER ?? "uploadthing";
  if (provider === "uploadthing" || provider === "cloudinary") return provider;
  return "disabled";
}
