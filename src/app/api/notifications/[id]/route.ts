import { NextResponse } from "next/server";
import prisma from "@/lib/prisma";
import { getNotificationProfile } from "../profile";

export async function PATCH(
  _request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const studentProfile = await getNotificationProfile();
  if (studentProfile instanceof NextResponse) return studentProfile;

  if (!studentProfile) {
    return NextResponse.json({ error: "Student profile not found" }, { status: 404 });
  }

  const { id } = await params;

  const notification = await prisma.notification.findFirst({
    where: { id, studentProfileId: studentProfile.id },
  });

  if (!notification) {
    return NextResponse.json({ error: "Notification not found" }, { status: 404 });
  }

  const updated = await prisma.notification.update({
    where: { id, studentProfileId: studentProfile.id },
    data: { isRead: true },
  });

  return NextResponse.json(updated);
}
