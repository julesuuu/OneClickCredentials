import "@/lib/browser-validation";
import { createAuthClient } from "better-auth/react";
import {
  adminClient,
  twoFactorClient,
  emailOTPClient,
} from "better-auth/client/plugins";
import { ac, roles } from "@/lib/auth-access-control";

export const authClient = createAuthClient({
  baseURL: process.env.NEXT_PUBLIC_BASE_URL!,
  plugins: [
    twoFactorClient(),
    adminClient({ ac, roles }),
    emailOTPClient(),
  ],
});
