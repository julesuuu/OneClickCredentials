import { isTestingPreview, type PreviewEnvironment } from "./testing-preview";

interface AuthEnvironment extends PreviewEnvironment {
  VERCEL_URL?: string;
  VERCEL_BRANCH_URL?: string;
  BETTER_AUTH_URL?: string;
}

export function authOrigins(env: AuthEnvironment) {
  if (env.VERCEL_ENV !== "preview") {
    return {
      baseURL: env.BETTER_AUTH_URL,
      trustedOrigins: [
        "http://localhost:3000",
        "https://oneclickapp.online",
        "https://one-click-credentials.vercel.app",
      ],
    };
  }

  // Only exact hosts, never a shared wildcard.
  const deployment = env.VERCEL_URL;
  const branch = env.VERCEL_BRANCH_URL;
  const host = /^[a-z0-9-]+\.vercel\.app$/i;
  if (!deployment || !host.test(deployment) || (branch && !host.test(branch))) {
    throw new Error("Invalid Vercel preview authentication host");
  }

  const allowedHosts = branch ? [deployment, branch] : [deployment];
  const testing = isTestingPreview(env);
  if (testing) allowedHosts.push("testing.oneclickapp.online");
  return {
    baseURL: {
      allowedHosts,
      protocol: "https" as const,
      // Internal calls such as sending an OTP may have no request headers.
      fallback: testing ? "https://testing.oneclickapp.online" : `https://${deployment}`,
    },
    trustedOrigins: [],
  };
}
