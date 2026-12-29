export interface PreviewEnvironment {
  VERCEL_ENV?: string;
  VERCEL_GIT_COMMIT_REF?: string;
}

export function isTestingPreview(env: PreviewEnvironment) {
  return env.VERCEL_ENV === "preview" && env.VERCEL_GIT_COMMIT_REF === "testing";
}

export function neonUrl(value: string | undefined, pooled: boolean) {
  const url = value && URL.canParse(value) ? new URL(value) : null;
  if (!url || !["postgres:", "postgresql:"].includes(url.protocol) ||
      !url.hostname.endsWith(".neon.tech") ||
      url.hostname.split(".")[0].endsWith("-pooler") !== pooled) {
    throw new Error("Missing or invalid Neon testing database URL.");
  }
  return url.href;
}
