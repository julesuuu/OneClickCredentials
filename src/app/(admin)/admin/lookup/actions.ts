"use server";

import { requireAdmin } from "@/lib/auth-guards";
import prisma from "@/lib/prisma";
import { accountVisibilityWhere } from "@/lib/account-authorization";
import { normalizeRole } from "@/lib/account-permissions";
import { formatDateOnly, startOfUtcDay } from "@/lib/appointment-rules";
import type { AppointmentWithRelations } from "@/app/(admin)/admin/appointments/actions";
import type {
  LookupAppointmentItem,
  LookupPage,
  AdminLookupResult,
  LookupRequestItem,
} from "./types";

const HISTORY_PAGE_SIZE = 20;

function historyPage<T extends { id: string }>(rows: T[]): LookupPage<T> {
  const items = rows.slice(0, HISTORY_PAGE_SIZE);
  const nextCursor = rows.length > HISTORY_PAGE_SIZE ? items.at(-1)?.id ?? null : null;
  return { items, nextCursor };
}

export async function searchAdminWorkspace(
  query: string,
): Promise<AdminLookupResult[]> {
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
  const [students, requests, appointments] = await Promise.all([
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
      select: {
        id: true,
        referenceNumber: true,
        status: true,
        userId: true,
      },
      take: 10,
      orderBy: { createdAt: "desc" },
    }),
    prisma.appointment.findMany({
      where: {
        documentRequest: {
          is: {
            OR: [
              { referenceNumber: match },
              { user: { email: match } },
              { user: { name: match, studentProfile: { is: null } } },
              {
                user: {
                  studentProfile: {
                    OR: [{ fullName: match }, { studentNumber: match }],
                  },
                },
              },
            ],
          },
        },
      },
      select: {
        id: true,
        date: true,
        timeSlot: true,
        status: true,
        documentRequest: {
          select: {
            user: {
              select: {
                id: true,
                name: true,
                email: true,
                studentProfile: { select: { fullName: true } },
              },
            },
          },
        },
      },
      take: 10,
      orderBy: [{ date: "desc" }, { timeSlot: "asc" }],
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
      userId: r.userId,
    })),
    ...appointments.map((a) => ({
      kind: "appointment" as const,
      id: a.id,
      label:
        a.documentRequest.user.studentProfile?.fullName ??
        a.documentRequest.user.name ??
        a.documentRequest.user.email,
      description: `${formatDateOnly(startOfUtcDay(a.date), {
        month: "short",
        day: "numeric",
        year: "numeric",
      })} · ${a.timeSlot} · ${a.status}`,
      userId: a.documentRequest.user.id,
    })),
  ];
}

export async function getLookupRequestsForUser(
  userId: string,
  cursor?: string,
): Promise<LookupPage<LookupRequestItem>> {
  await requireAdmin();
  if (!userId.trim()) return { items: [], nextCursor: null };
  const requests = await prisma.documentRequest.findMany({
    where: { userId },
    select: { id: true, referenceNumber: true, status: true, createdAt: true },
    orderBy: [{ createdAt: "desc" }, { id: "desc" }],
    take: HISTORY_PAGE_SIZE + 1,
    ...(cursor && { cursor: { id: cursor }, skip: 1 }),
  });
  const page = historyPage(requests);
  return {
    ...page,
    items: page.items.map((request) => ({
      ...request,
      createdAt: request.createdAt.toISOString(),
    })),
  };
}

export async function getLookupAppointmentsForUser(
  userId: string,
  cursor?: string,
): Promise<LookupPage<LookupAppointmentItem>> {
  await requireAdmin();
  if (!userId.trim()) return { items: [], nextCursor: null };
  const appointments = await prisma.appointment.findMany({
    where: { documentRequest: { is: { userId } } },
    select: {
      id: true,
      date: true,
      timeSlot: true,
      status: true,
      documentRequest: { select: { referenceNumber: true } },
    },
    orderBy: [{ date: "desc" }, { timeSlot: "asc" }, { id: "desc" }],
    take: HISTORY_PAGE_SIZE + 1,
    ...(cursor && { cursor: { id: cursor }, skip: 1 }),
  });
  return historyPage(appointments);
}

export async function getLookupAppointment(
  userId: string,
  appointmentId: string,
): Promise<AppointmentWithRelations | null> {
  await requireAdmin();
  return prisma.appointment.findFirst({
    where: { id: appointmentId, documentRequest: { is: { userId } } },
    include: {
      documentRequest: {
        select: {
          id: true,
          status: true,
          payment: { select: { status: true, reviewRequired: true } },
          referenceNumber: true,
          items: { select: { documentType: { select: { name: true } } } },
          user: {
            select: {
              email: true,
              studentProfile: {
                select: {
                  id: true,
                  fullName: true,
                  studentNumber: true,
                  course: true,
                  yearLevel: true,
                },
              },
            },
          },
        },
      },
    },
  });
}
