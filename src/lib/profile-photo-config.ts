export function cloudinaryReady(): boolean {
  const target = process.env.VERCEL_ENV ?? 'local';
  return process.env.CLOUDINARY_ENVIRONMENT === target &&
    /^cloudinary:\/\/[\w-]+:[\w-]+@[a-z0-9_-]+\/?$/i.test(process.env.CLOUDINARY_URL ?? '');
}

export function photoUploadsEnabled(): boolean {
  // A disabled or obsolete setting must not enable writes on an existing deployment.
  return (process.env.PROFILE_PHOTO_PROVIDER ?? 'cloudinary') === 'cloudinary' && cloudinaryReady();
}
