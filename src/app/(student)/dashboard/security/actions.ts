"use server";

import { headers } from "next/headers";
import { auth } from "@/lib/auth";

export type SetPasswordResult =
  | { success: true }
  | { success: false; error: string };

export async function setPassword(
  newPassword: string,
): Promise<SetPasswordResult> {
  if (typeof newPassword !== "string" || newPassword.length < 8) {
    return {
      success: false,
      error: "Password must be at least 8 characters.",
    };
  }

  if (newPassword.length > 128) {
    return {
      success: false,
      error: "Password must be 128 characters or fewer.",
    };
  }

  const requestHeaders = await headers();
  const session = await auth.api.getSession({ headers: requestHeaders });

  if (!session?.user?.id) {
    return { success: false, error: "Unauthorized" };
  }

  try {
    const accounts = await auth.api.listUserAccounts({
      headers: requestHeaders,
    });

    if (accounts.some((account) => account.providerId === "credential")) {
      return {
        success: false,
        error: "A password is already set for this account.",
      };
    }

    await auth.api.setPassword({
      body: { newPassword },
      headers: requestHeaders,
    });

    return { success: true };
  } catch (error) {
    console.error("Failed to set password:", error);
    return {
      success: false,
      error: "Unable to set your password. Please try again.",
    };
  }
}
