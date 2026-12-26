import { NextResponse } from "next/server";
import prisma from "@/lib/prisma";
import { getNotificationProfile } from "./profile";

export async function GET(request?: Request) {
  const studentProfile = await getNotificationProfile();
  if (studentProfile instanceof NextResponse) return studentProfile;

  const countOnly = request && new URL(request.url).searchParams.get("countOnly") === "1";
  if (!studentProfile) {
    if (countOnly) return NextResponse.json({ unreadCount: 0 });
    return NextResponse.json({ notifications: [], unreadCount: 0 });
  }

  const where = { studentProfileId: studentProfile.id };
  const count = prisma.notification.count({ where: { ...where, isRead: false } });
  if (countOnly) return NextResponse.json({ unreadCount: await count });
  const [notifications, unreadCount] = await Promise.all([
    prisma.notification.findMany({
      where,
      orderBy: [{ createdAt: "desc" }, { id: "desc" }],
      take: 20,
    }),
    count,
  ]);

  return NextResponse.json({ notifications, unreadCount });
}
