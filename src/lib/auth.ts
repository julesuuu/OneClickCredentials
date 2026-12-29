import { betterAuth } from "better-auth";
import { createAuthMiddleware } from "better-auth/api";
import { prismaAdapter } from "better-auth/adapters/prisma";
import prisma from "./prisma";
import { nextCookies } from "better-auth/next-js";
import { admin, emailOTP, twoFactor } from "better-auth/plugins";
import { Resend } from "resend";
import ForgotPasswordEmail from "@/components/emails/password-reset";
import ChangeEmailEmail from "@/components/emails/change-email";
import OTPVerificationEmail from "@/components/emails/otp-verification";
import DeleteAccountEmail from "@/components/emails/delete-account";
import { ac, roles } from "@/lib/auth-access-control";
import { authOrigins } from "@/lib/auth-origin";
import { getEmailSender } from "@/lib/email-sender";
import { enforceAdminEndpointPolicy, guardUserDeletion } from "@/lib/auth-admin-policy";

let resend: Resend | null = null;
export function getResendClient(): Resend {
  if (resend) return resend;
  const apiKey = process.env.RESEND_API_KEY;
  if (!apiKey) {
    throw new Error('RESEND_API_KEY is not set. Add it to Vercel environment variables.');
  }
  resend = new Resend(apiKey);
  return resend;
}

async function sendAuthEmail(message: {
  to: string;
  subject: string;
  react: React.ReactElement;
}) {
  const sender = getEmailSender("auth");
  if (!sender) throw new Error("EMAIL_SENDER_ADDRESS is not configured");

  let result;
  try {
    result = await getResendClient().emails.send({
      ...sender,
      ...message,
    });
  } catch {
    console.error("Authentication email submission failed", { type: message.subject });
    throw new Error("Unable to send authentication email");
  }
  if (result.error || !result.data?.id) {
    console.error("Authentication email rejected", {
      type: message.subject,
      code: result.error?.name ?? "missing_message_id",
      status: result.error?.statusCode,
    });
    throw new Error("Unable to send authentication email");
  }
}

function verificationTokenPayload(
  token: string,
): { updateTo?: string } | null {
  try {
    const segment = token.split(".")[1];
    if (!segment) return null;
    const base64 = segment.replace(/-/g, "+").replace(/_/g, "/");
    return JSON.parse(Buffer.from(base64, "base64").toString("utf8")) as {
      updateTo?: string;
    };
  } catch {
    return null;
  }
}

export const auth = betterAuth({
  database: prismaAdapter(prisma, {
    provider: "postgresql",
  }),
  ...authOrigins({
    VERCEL_ENV: process.env.VERCEL_ENV,
    VERCEL_GIT_COMMIT_REF: process.env.VERCEL_GIT_COMMIT_REF,
    VERCEL_URL: process.env.VERCEL_URL,
    VERCEL_BRANCH_URL: process.env.VERCEL_BRANCH_URL,
    BETTER_AUTH_URL: process.env.BETTER_AUTH_URL,
  }),
  secret: process.env.BETTER_AUTH_SECRET,
  socialProviders: {
    google: {
      clientId: process.env.GOOGLE_CLIENT_ID as string,
      clientSecret: process.env.GOOGLE_CLIENT_SECRET as string,
    },
  },
  emailVerification: {
    autoSignInAfterVerification: true,
    // 24 hours, matching the confirm-email template copy.
    expiresIn: 60 * 60 * 24,
    // One callback serves signup/resend verification AND email-change
    // verification, and a user-supplied function here replaces the
    // emailOTP plugin's OTP override (defu merge). Dispatch on the
    // token: email-change tokens carry `updateTo` (the pending new
    // address) and get the confirm-link email; everything else belongs
    // to signup/resend and stays with the plugin's OTP flow.
    sendVerificationEmail: async ({ user, url, token }) => {
      if (verificationTokenPayload(token)?.updateTo) {
        await sendAuthEmail({
          to: user.email,
          subject: "Confirm your new email",
          react: ChangeEmailEmail({
            username: user.name || user.email.split("@")[0],
            newEmail: user.email,
            verifyUrl: url,
          }),
        });
        return;
      }
      await auth.api.sendVerificationOTP({
        body: { email: user.email, type: "email-verification" },
      });
    },
  },
  rateLimit: {
    enabled: true,
    storage: "database",
    modelName: "rateLimit",
    customRules: {
      "/sign-in/email": { window: 60, max: 5 },
      "/sign-up/email": { window: 60, max: 3 },
      "/reset-password/email": { window: 60, max: 3 },
      "/otp/send-verification-otp": { window: 60, max: 3 },
      "/two-factor/send-otp": { window: 60, max: 3 },
    },
  },
  emailAndPassword: {
    enabled: true,
    sendResetPassword: async ({ user, url }) => {
      await sendAuthEmail({
        to: user.email,
        subject: "Reset your password",
        react: ForgotPasswordEmail({
          username: user.name,
          userEmail: user.email,
          resetUrl: url,
        }),
      });
    },
    requireEmailVerification: true,
  },
  user: {
    changeEmail: {
      enabled: true,
    },
    deleteUser: {
      enabled: true,
      async sendDeleteAccountVerification({ user, url }) {
        await sendAuthEmail({
          to: user.email,
          subject: "Confirm Account Deletion",
          react: DeleteAccountEmail({
            userEmail: user.email,
            username: user.name || user.email.split("@")[0],
            deleteUrl: url,
          }),
        });
      },
    },
  },
  session: {
    expiresIn: 3600,
    updateAge: 900,
    cookieCache: {
      enabled: true,
      maxAge: 300,
    },
  },
  advanced: {
    useSecureCookies: process.env.NODE_ENV === "production",
    ipAddress: {
      ipAddressHeaders: ["x-forwarded-for", "x-real-ip"],
    },
  },
  hooks: {
    before: createAuthMiddleware(async (ctx) => {
      await enforceAdminEndpointPolicy({
        path: ctx.path,
        body: ctx.body,
        query: ctx.query,
        headers: ctx.headers ?? new Headers(),
      });
    }),
  },
  databaseHooks: {
    user: {
      delete: {
        before: guardUserDeletion,
      },
    },
  },
  plugins: [
    admin({ ac, roles, adminRoles: ["admin", "superadmin"] }),
    emailOTP({
      storeOTP: "hashed",
      overrideDefaultEmailVerification: true,
      sendVerificationOnSignUp: true,
      otpLength: 6,
      async sendVerificationOTP({ email, otp, type }) {
        await sendAuthEmail({
          to: email,
          subject:
            type === "sign-in"
              ? "Your Sign-In Code"
              : type === "email-verification"
                ? "Verify Your Email Address"
                : "Password Reset Code",
          react: OTPVerificationEmail({
            username: email.split("@")[0],
            otp,
            type,
          }),
        });
      },
    }),
    twoFactor({
      otpOptions: {
        async sendOTP({ user, otp }) {
          await sendAuthEmail({
            to: user.email,
            subject: "Your 2FA Code",
            react: OTPVerificationEmail({
              username: user.name || user.email.split("@")[0],
              otp,
              type: "two-factor",
            }),
          });
        },
      },
    }),
    nextCookies(),
  ],
});
