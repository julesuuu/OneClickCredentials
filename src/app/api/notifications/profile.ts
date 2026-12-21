import { NextResponse } from "next/server";
import { isAuthError, requireFreshSession, UnauthorizedError } from "@/lib/auth-guards";
import prisma from "@/lib/prisma";

export async function getNotificationProfile() {
  try {
    const session = await requireFreshSession();
    return prisma.studentProfile.findUnique({
      where: { userId: session.user.id },
      select: { id: true },
    });
  } catch (error) {
    if (!isAuthError(error)) throw error;
    return NextResponse.json(
      { error: error.message },
      { status: error instanceof UnauthorizedError ? 401 : 403 },
    );
  }
}
