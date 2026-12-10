"use server";

import { requireAdmin } from "@/lib/auth-guards";
import prisma from "@/lib/prisma";

export async function searchAdminWorkspace(query: string) {
  await requireAdmin();
  const text = query.trim().slice(0, 160);
  if (!text) return [];
  const match = { contains: text, mode: "insensitive" as const };
  const [students, requests] = await Promise.all([
    prisma.studentProfile.findMany({
      where: {
        OR: [
          { fullName: match },
          { studentNumber: match },
          { user: { email: match } },
        ],
      },
      select: { id: true, fullName: true, studentNumber: true, userId: true },
      take: 10,
      orderBy: { fullName: "asc" },
    }),
    prisma.documentRequest.findMany({
      where: { referenceNumber: match },
      select: { id: true, referenceNumber: true, status: true },
      take: 10,
      orderBy: { createdAt: "desc" },
    }),
  ]);
  return [
    ...students.map((s) => ({
      kind: "student" as const,
      id: s.id,
      label: s.fullName,
      description: s.studentNumber,
      userId: s.userId,
    })),
    ...requests.map((r) => ({
      kind: "request" as const,
      id: r.id,
      label: r.referenceNumber,
      description: r.status,
    })),
  ];
}
