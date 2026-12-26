import "server-only";

import prisma from "@/lib/prisma";
import {
  normalizeRole,
  type AccountActor,
} from "@/lib/account-permissions";
import { requireAdminForRender } from "./admin-render";
import { buildAdminActivity } from "./activity";
import { getDashboardWork } from "./dashboard-work-data";

/** Return the verified viewer immediately while the cards load. */
export async function getAdminDashboardData() {
  const session = await requireAdminForRender();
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
  const now = new Date();
  return {
    viewer,
    now,
    metrics: getMetrics(),
    work: getDashboardWork(now),
    recentActivity: getAdminDashboardActivity(),
  };
}

async function getMetrics() {
  const [inactiveDocumentTypes, requestsByStatus] = await Promise.all([
    prisma.documentType.count({
      where: { isActive: false },
    }),
    prisma.documentRequest.groupBy({
      by: ["status"],
      _count: true,
    }),
  ]);

  const statusBreakdown = Object.fromEntries(
    requestsByStatus.map((s) => [s.status, s._count]),
  );

  return { inactiveDocumentTypes, statusBreakdown };
}

async function getAdminDashboardActivity() {
  const [recentRequests, recentPayments, recentAppointments, recentStudents] =
    await Promise.all([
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

  // Each source keeps its newest 10 rows so the global top 10 remains correct.
  return buildAdminActivity({
    requests: recentRequests,
    payments: recentPayments,
    appointments: recentAppointments,
    students: recentStudents,
  });
}
