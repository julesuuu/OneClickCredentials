import { NextResponse } from "next/server";
import prisma from "@/lib/prisma";
import { getNotificationProfile } from "./profile";

export async function GET() {
  const studentProfile = await getNotificationProfile();
  if (studentProfile instanceof NextResponse) return studentProfile;

  if (!studentProfile) {
    return NextResponse.json({ notifications: [], unreadCount: 0 });
  }

  const where = { studentProfileId: studentProfile.id };
  const [notifications, unreadCount] = await Promise.all([
    prisma.notification.findMany({
      where,
      orderBy: [{ createdAt: "desc" }, { id: "desc" }],
      take: 20,
    }),
    prisma.notification.count({ where: { ...where, isRead: false } }),
  ]);

  return NextResponse.json({ notifications, unreadCount });
}
