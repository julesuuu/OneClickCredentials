"use server";

import prisma from "@/lib/prisma";
import {
  accountVisibilityWhere,
  requireAccountManager,
} from "@/lib/account-authorization";
import { normalizeRole } from "@/lib/account-permissions";
import type { Prisma } from "@/generated/prisma/client";
import {
  buildAccountWhere,
  deriveAccountCapabilities,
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

function intersectUserWhere(
  requested: Prisma.UserWhereInput,
  visibility: Prisma.UserWhereInput,
): Prisma.UserWhereInput {
  const requestedEmpty = Object.keys(requested).length === 0;
  const visibilityEmpty = Object.keys(visibility).length === 0;
  if (requestedEmpty) return visibility;
  if (visibilityEmpty) return requested;
  // AND at the top level keeps any OR inside either side intact.
  return { AND: [requested, visibility] };
}

/**
 * Temporary transport value for the pre-Task-4 UI (AccountActions still
 * reads account.adminCount). It is never queried from staff rows and must
 * never drive authorization; Task 4 removes the field with that caller.
 */
const TEMPORARY_ADMIN_COUNT = 0;

export async function listAccounts(
  query: AccountListQuery = {},
): Promise<AccountListResult> {
  const actor = await requireAccountManager();

  const requestedPage = query.page ?? 1;
  const page = Number.isFinite(requestedPage)
    ? Math.max(1, Math.floor(requestedPage))
    : 1;
  const requestedPageSize = query.pageSize ?? 25;
  const pageSize = Number.isFinite(requestedPageSize)
    ? Math.min(100, Math.max(1, Math.floor(requestedPageSize)))
    : 25;

  const where = intersectUserWhere(
    buildAccountWhere(query),
    accountVisibilityWhere(actor),
  );
  const orderBy =
    query.sort === "oldest"
      ? ({ createdAt: "asc" } as const)
      : query.sort === "nameAsc"
        ? ({ name: "asc" } as const)
        : query.sort === "nameDesc"
          ? ({ name: "desc" } as const)
          : ({ createdAt: "desc" } as const);

  const [users, total] = await Promise.all([
    prisma.user.findMany({
      where,
      select: accountSelect,
      orderBy,
      skip: (page - 1) * pageSize,
      take: pageSize,
    }),
    prisma.user.count({ where }),
  ]);

  return {
    accounts: users.map(mapAccount),
    total,
    page,
    pageSize,
    adminCount: TEMPORARY_ADMIN_COUNT,
  };
}

export async function getAccountDetail(
  userId: string,
): Promise<AccountDetail | null> {
  const actor = await requireAccountManager();

  // Visibility is part of the initial query, before any sensitive detail or
  // counts are fetched: hidden and absent targets both return null below.
  const user = await prisma.user.findFirst({
    where: intersectUserWhere({ id: userId }, accountVisibilityWhere(actor)),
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
    requestCount,
    paidRequestCount,
    completedRequestCount,
    appointmentCount,
    paymentCount,
  ] = await Promise.all([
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
    capabilities: deriveAccountCapabilities(actor, {
      id: user.id,
      role: normalizeRole(user.role),
      hasStudentProfile: Boolean(user.studentProfile),
    }),
    adminCount: TEMPORARY_ADMIN_COUNT,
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
  const actor = await requireAccountManager();
  const visibility = accountVisibilityWhere(actor);

  const profile = await prisma.studentProfile.findFirst({
    where:
      Object.keys(visibility).length === 0
        ? { id: profileId }
        : { id: profileId, user: visibility },
    select: { userId: true },
  });

  return profile?.userId ?? null;
}
