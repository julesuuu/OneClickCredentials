interface AuthEnvironment {
  VERCEL_ENV?: string;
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

  // Only Vercel's exact deployment and branch hosts, never a shared wildcard.
  const deployment = env.VERCEL_URL;
  const branch = env.VERCEL_BRANCH_URL;
  const host = /^[a-z0-9-]+\.vercel\.app$/i;
  if (!deployment || !host.test(deployment) || (branch && !host.test(branch))) {
    throw new Error("Invalid Vercel preview authentication host");
  }

  return {
    baseURL: {
      allowedHosts: branch ? [deployment, branch] : [deployment],
      protocol: "https" as const,
      // Internal calls such as sending an OTP may have no request headers.
      fallback: `https://${deployment}`,
    },
    trustedOrigins: [],
  };
}
