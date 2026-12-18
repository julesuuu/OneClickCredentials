"use server";

import prisma from "@/lib/prisma";
import { requireAdmin } from "@/lib/auth-guards";
import {
  normalizeRole,
  type AccountActor,
} from "@/lib/account-permissions";
import {
  earliestBookableDate,
  todayKeyInManila,
} from "@/lib/appointment-rules";
import { buildAdminActivity } from "./activity";
import { upcomingTimeSlots } from "./today-pickups";

export async function getAdminDashboardData() {
  const session = await requireAdmin();
  // Server-verified viewer for the lookup card, so the client never has to
  // re-derive the session (which caused a loading flash + layout shift).
  const viewer: AccountActor = {
    id: session.user.id,
    role:
      normalizeRole(session.user.role) === "superadmin"
        ? "superadmin"
        : "admin",
    impersonatedBy: session.session.impersonatedBy ?? null,
  };

  const firstOfMonth = new Date(
    `${todayKeyInManila().slice(0, 7)}-01T00:00:00+08:00`,
  );
  const startOfToday = earliestBookableDate();
  const startOfTomorrow = new Date(startOfToday);
  startOfTomorrow.setUTCDate(startOfTomorrow.getUTCDate() + 1);
  const upcomingSlots = upcomingTimeSlots(new Date());

  const [
    totalStudents,
    newStudentsThisMonth,
    todaysAppointments,
    pickups,
    pendingPaymentAggregate,
    activeDocumentTypes,
    inactiveDocumentTypes,
    requestsByStatus,
    recentRequests,
    recentPayments,
    recentAppointments,
    recentStudents,
  ] = await Promise.all([
    prisma.studentProfile.count(),
    prisma.studentProfile.count({
      where: { createdAt: { gte: firstOfMonth } },
    }),
    prisma.appointment.count({
      where: {
        status: "Scheduled",
        date: { gte: startOfToday, lt: startOfTomorrow },
      },
    }),
    prisma.appointment.findMany({
      where: {
        status: "Scheduled",
        date: { gte: startOfToday, lt: startOfTomorrow },
        timeSlot: { in: upcomingSlots },
      },
      orderBy: [{ date: "asc" }, { timeSlot: "asc" }],
      take: 5,
      select: {
        id: true,
        status: true,
        date: true,
        timeSlot: true,
        documentRequest: {
          select: {
            referenceNumber: true,
            items: { select: { documentType: { select: { name: true } } } },
            user: {
              select: {
                name: true,
                studentProfile: { select: { fullName: true } },
              },
            },
          },
        },
      },
    }),
    prisma.payment.aggregate({
      where: { status: "Pending" },
      _count: true,
      _sum: { amount: true },
    }),
    prisma.documentType.count({
      where: { isActive: true },
    }),
    prisma.documentType.count({
      where: { isActive: false },
    }),
    prisma.documentRequest.groupBy({
      by: ["status"],
      _count: true,
    }),
    prisma.documentRequest.findMany({
      orderBy: { updatedAt: "desc" },
      take: 10,
      select: {
        id: true,
        status: true,
        updatedAt: true,
        referenceNumber: true,
        items: { select: { documentType: { select: { name: true } } } },
        user: {
          select: {
            name: true,
            studentProfile: { select: { fullName: true } },
          },
        },
      },
    }),
    prisma.payment.findMany({
      orderBy: { updatedAt: "desc" },
      take: 10,
      select: {
        id: true,
        amount: true,
        status: true,
        updatedAt: true,
        documentRequest: {
          select: {
            referenceNumber: true,
            items: { select: { documentType: { select: { name: true } } } },
            user: {
              select: {
                name: true,
                studentProfile: { select: { fullName: true } },
              },
            },
          },
        },
      },
    }),
    prisma.appointment.findMany({
      orderBy: { updatedAt: "desc" },
      take: 10,
      select: {
        id: true,
        date: true,
        timeSlot: true,
        status: true,
        updatedAt: true,
        documentRequest: {
          select: {
            referenceNumber: true,
            items: { select: { documentType: { select: { name: true } } } },
            user: {
              select: {
                name: true,
                studentProfile: { select: { fullName: true } },
              },
            },
          },
        },
      },
    }),
    prisma.studentProfile.findMany({
      orderBy: { updatedAt: "desc" },
      take: 10,
      select: {
        id: true,
        fullName: true,
        isProfileComplete: true,
        updatedAt: true,
      },
    }),
  ]);

  const statusBreakdown = Object.fromEntries(
    requestsByStatus.map((s) => [s.status, s._count]),
  );

  const pendingRequests = statusBreakdown.Pending ?? 0;
  const readyForPickup = statusBreakdown.Ready ?? 0;
  const activeRequests =
    pendingRequests + (statusBreakdown.Processing ?? 0);

  // Per-source take: 10 above is deliberate: buildAdminActivity merges four
  // sources into a global top 10 by timestamp, so trimming per-source limits
  // could drop legitimately newest items. Revisit only with a DB-level union.
  const recentActivity = buildAdminActivity({
    requests: recentRequests,
    payments: recentPayments,
    appointments: recentAppointments,
    students: recentStudents,
  });

  return {
    totalStudents,
    newStudentsThisMonth,
    activeRequests,
    pendingRequests,
    readyForPickup,
    todaysAppointments,
    pickups,
    pendingPayments: pendingPaymentAggregate._count,
    pendingPaymentTotal: pendingPaymentAggregate._sum.amount ?? 0,
    viewer,
    activeDocumentTypes,
    inactiveDocumentTypes,
    statusBreakdown,
    recentActivity,
  };
}
