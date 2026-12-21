import { NextResponse } from "next/server";
import prisma from "@/lib/prisma";
import { getNotificationProfile } from "../profile";

export async function PATCH() {
  const studentProfile = await getNotificationProfile();
  if (studentProfile instanceof NextResponse) return studentProfile;

  if (!studentProfile) {
    return NextResponse.json({ error: "Student profile not found" }, { status: 404 });
  }

  const result = await prisma.notification.updateMany({
    where: { studentProfileId: studentProfile.id, isRead: false },
    data: { isRead: true },
  });

  return NextResponse.json({ count: result.count });
}
