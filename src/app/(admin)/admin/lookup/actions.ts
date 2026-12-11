"use server";

import { requireAdmin } from "@/lib/auth-guards";
import prisma from "@/lib/prisma";
import { accountVisibilityWhere } from "@/lib/account-authorization";
import { normalizeRole } from "@/lib/account-permissions";

export async function searchAdminWorkspace(query: string) {
  const session = await requireAdmin();
  const text = query.trim().slice(0, 160);
  if (!text) return [];
  const match = { contains: text, mode: "insensitive" as const };
  // Registrar-only surface: requireAdmin above admits admins only. Student
  // results additionally get the same ordinary-user visibility scope as the
  // account list (staff profiles stay hidden; linked dialogs still enforce
  // their own scope). Request search is intentionally unchanged.
  const actorRole = normalizeRole(session.user.role);
  const visibility = accountVisibilityWhere({
    id: session.user.id,
    role: actorRole === "superadmin" ? "superadmin" : "admin",
  });
  const [students, requests] = await Promise.all([
    prisma.studentProfile.findMany({
      where: {
        user: visibility,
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
