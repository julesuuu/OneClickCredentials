"use server";

import prisma from "@/lib/prisma";
import { requireAdmin } from "@/lib/auth-guards";
import {
  buildAccountWhere,
  deriveAccountType,
  deriveMissingProfileFields,
  isAccountBanned,
  type AccountListItem,
  type AccountListQuery,
  type AccountListResult,
  type AccountDetail,
  type AccountStudentProfileSummary,
} from "./account-types";

interface MappableUser {
  id: string;
  name: string;
  email: string;
  emailVerified: boolean;
  role: string | null;
  banned: boolean | null;
  banReason: string | null;
  banExpires: Date | string | null;
  createdAt: Date | string;
  studentProfile: AccountStudentProfileSummary | null;
}

const studentProfileSelect = {
  id: true,
  fullName: true,
  studentNumber: true,
  course: true,
  yearLevel: true,
  isProfileComplete: true,
} as const;

const accountSelect = {
  id: true,
  name: true,
  email: true,
  emailVerified: true,
  role: true,
  banned: true,
  banReason: true,
  banExpires: true,
  createdAt: true,
  studentProfile: { select: studentProfileSelect },
} as const;

function toISOString(value: Date | string): string {
  return value instanceof Date
    ? value.toISOString()
    : new Date(value).toISOString();
}

function toISOStringOrNull(
  value: Date | string | null | undefined,
): string | null {
  return value == null ? null : toISOString(value);
}

function mapAccount(user: MappableUser): AccountListItem {
  return {
    id: user.id,
    name: user.name,
    email: user.email,
    emailVerified: user.emailVerified,
    role: user.role ?? null,
    banned: user.banned ?? false,
    banReason: user.banReason ?? null,
    banExpires: toISOStringOrNull(user.banExpires),
    createdAt: toISOString(user.createdAt),
    type: deriveAccountType(user.role, Boolean(user.studentProfile)),
    isBanned: isAccountBanned({
      banned: user.banned,
      banExpires: user.banExpires,
    }),
    studentProfile: user.studentProfile
      ? {
          id: user.studentProfile.id,
          fullName: user.studentProfile.fullName,
          studentNumber: user.studentProfile.studentNumber,
          course: user.studentProfile.course,
          yearLevel: user.studentProfile.yearLevel,
          isProfileComplete: user.studentProfile.isProfileComplete,
        }
      : null,
  };
}

export async function listAccounts(
  query: AccountListQuery = {},
): Promise<AccountListResult> {
  await requireAdmin();

  const requestedPage = query.page ?? 1;
  const page = Number.isFinite(requestedPage)
    ? Math.max(1, Math.floor(requestedPage))
    : 1;
  const requestedPageSize = query.pageSize ?? 25;
  const pageSize = Number.isFinite(requestedPageSize)
    ? Math.min(100, Math.max(1, Math.floor(requestedPageSize)))
    : 25;

  const where = buildAccountWhere(query);
  const orderBy =
    query.sort === "oldest"
      ? ({ createdAt: "asc" } as const)
      : query.sort === "nameAsc"
        ? ({ name: "asc" } as const)
        : query.sort === "nameDesc"
          ? ({ name: "desc" } as const)
          : ({ createdAt: "desc" } as const);

  const [users, total, adminCount] = await Promise.all([
    prisma.user.findMany({
      where,
      select: accountSelect,
      orderBy,
      skip: (page - 1) * pageSize,
      take: pageSize,
    }),
    prisma.user.count({ where }),
    prisma.user.count({ where: { role: "admin" } }),
  ]);

  return {
    accounts: users.map(mapAccount),
    total,
    page,
    pageSize,
    adminCount,
  };
}

export async function getAccountDetail(
  userId: string,
): Promise<AccountDetail | null> {
  await requireAdmin();

  const user = await prisma.user.findUnique({
    where: { id: userId },
    select: {
      ...accountSelect,
      studentProfile: {
        select: {
          ...studentProfileSelect,
          firstName: true,
          middleName: true,
          lastName: true,
          citizenship: true,
          civilStatus: true,
          address: true,
          contactEmail: true,
          gender: true,
          birthDate: true,
          phoneNumber: true,
        },
      },
      twoFactorEnabled: true,
      documentRequests: {
        select: {
          id: true,
          referenceNumber: true,
          status: true,
          createdAt: true,
        },
        orderBy: { createdAt: "desc" },
        take: 10,
      },
    },
  });

  if (!user) return null;

  const [
    adminCount,
    requestCount,
    paidRequestCount,
    completedRequestCount,
    appointmentCount,
    paymentCount,
  ] = await Promise.all([
    prisma.user.count({ where: { role: "admin" } }),
    prisma.documentRequest.count({ where: { userId } }),
    prisma.documentRequest.count({
      where: { userId, payment: { is: { status: "Paid" } } },
    }),
    prisma.documentRequest.count({
      where: { userId, status: "Completed" },
    }),
    prisma.appointment.count({
      where: { documentRequest: { is: { userId } } },
    }),
    prisma.payment.count({
      where: { documentRequest: { is: { userId } } },
    }),
  ]);

  return {
    ...mapAccount(user),
    twoFactorEnabled: user.twoFactorEnabled ?? false,
    adminCount,
    deletionImpact: {
      requestCount,
      paidRequestCount,
      completedRequestCount,
      appointmentCount,
      paymentCount,
    },
    missingProfileFields: user.studentProfile?.isProfileComplete
      ? []
      : deriveMissingProfileFields(user.studentProfile),
    onboardingProfile: user.studentProfile
      ? {
          firstName: user.studentProfile.firstName,
          middleName: user.studentProfile.middleName,
          lastName: user.studentProfile.lastName,
          citizenship: user.studentProfile.citizenship,
          civilStatus: user.studentProfile.civilStatus,
          address: user.studentProfile.address,
          contactEmail: user.studentProfile.contactEmail,
          gender: user.studentProfile.gender,
          birthDate: user.studentProfile.birthDate,
          phoneNumber: user.studentProfile.phoneNumber,
          course: user.studentProfile.course,
          yearLevel: user.studentProfile.yearLevel,
        }
      : null,
    requests: (user.documentRequests ?? []).map((request) => ({
      id: request.id,
      referenceNumber: request.referenceNumber,
      status: request.status,
      createdAt: toISOString(request.createdAt),
    })),
  };
}

export async function resolveStudentProfileUserId(
  profileId: string,
): Promise<string | null> {
  await requireAdmin();

  const profile = await prisma.studentProfile.findUnique({
    where: { id: profileId },
    select: { userId: true },
  });

  return profile?.userId ?? null;
}
