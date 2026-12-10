import type { Prisma } from "@/generated/prisma/client";

export type AccountType = "Admin" | "Student" | "Regular user";

export interface AccountStudentProfileSummary {
  id: string;
  fullName: string;
  studentNumber: string;
  course: string;
  yearLevel: string;
  isProfileComplete: boolean;
}

export interface AccountListItem {
  id: string;
  name: string;
  email: string;
  emailVerified: boolean;
  role: string | null;
  banned: boolean;
  banReason: string | null;
  banExpires: string | null;
  createdAt: string;
  type: AccountType;
  isBanned: boolean;
  studentProfile: AccountStudentProfileSummary | null;
}

export interface AccountDeletionImpact {
  requestCount: number;
  paidRequestCount: number;
  completedRequestCount: number;
  appointmentCount: number;
  paymentCount: number;
}

export interface AccountDetail extends AccountListItem {
  twoFactorEnabled: boolean;
  adminCount: number;
  deletionImpact: AccountDeletionImpact;
  requests: {
    id: string;
    referenceNumber: string;
    status: string;
    createdAt: string;
  }[];
}

export interface AccountListQuery {
  search?: string;
  type?: "all" | "admin" | "student" | "regular";
  banned?: "all" | "banned" | "active";
  profileIncomplete?: boolean;
  page?: number;
  pageSize?: number;
}

export interface AccountListResult {
  accounts: AccountListItem[];
  total: number;
  page: number;
  pageSize: number;
  adminCount: number;
}

export function deriveAccountType(
  role: string | null | undefined,
  hasStudentProfile: boolean,
): AccountType {
  if (role === "admin") return "Admin";
  return hasStudentProfile ? "Student" : "Regular user";
}

/** Role is a separate fact from having a student profile (F4). */
export function deriveAccountRoleLabel(
  role: string | null | undefined,
): "Admin" | "Regular user" {
  return role === "admin" ? "Admin" : "Regular user";
}

export function isAccountBanned(
  account: { banned: boolean | null; banExpires: string | Date | null },
  now: Date = new Date(),
): boolean {
  if (!account.banned) return false;
  if (!account.banExpires) return true;
  const expires =
    account.banExpires instanceof Date
      ? account.banExpires
      : new Date(account.banExpires);
  return expires.getTime() > now.getTime();
}

export function evaluateAccountGuards(input: {
  actorId: string;
  targetId: string;
  targetIsAdmin: boolean;
  adminCount: number;
}): {
  canPromote: boolean;
  promoteDisabledReason: string | null;
  canDemote: boolean;
  demoteDisabledReason: string | null;
  canBan: boolean;
  banDisabledReason: string | null;
  canDelete: boolean;
  deleteDisabledReason: string | null;
  canImpersonate: boolean;
  impersonateDisabledReason: string | null;
} {
  const isSelf = input.actorId === input.targetId;
  const isLastAdmin = input.targetIsAdmin && input.adminCount <= 1;
  const selfReason = "This is your own account.";
  const lastAdminReason = "This is the last admin account.";

  const promoteDisabledReason = isSelf
    ? selfReason
    : input.targetIsAdmin
      ? "Already an admin."
      : null;
  const demoteDisabledReason = isSelf
    ? selfReason
    : isLastAdmin
      ? lastAdminReason
      : null;
  const banDisabledReason = demoteDisabledReason;
  const deleteDisabledReason = demoteDisabledReason;
  const impersonateDisabledReason = isSelf
    ? selfReason
    : input.targetIsAdmin
      ? "Admin accounts cannot be impersonated."
      : null;

  return {
    canPromote: promoteDisabledReason === null,
    promoteDisabledReason,
    canDemote: demoteDisabledReason === null,
    demoteDisabledReason,
    canBan: banDisabledReason === null,
    banDisabledReason,
    canDelete: deleteDisabledReason === null,
    deleteDisabledReason,
    canImpersonate: impersonateDisabledReason === null,
    impersonateDisabledReason,
  };
}

export function buildAccountWhere(
  query: AccountListQuery,
  now: Date = new Date(),
): Prisma.UserWhereInput {
  const conditions: Prisma.UserWhereInput[] = [];

  const search = query.search?.trim().slice(0, 160);
  if (search) {
    const match = { contains: search, mode: "insensitive" as const };
    conditions.push({
      OR: [
        { name: match },
        { email: match },
        {
          studentProfile: {
            is: {
              OR: [{ studentNumber: match }, { fullName: match }],
            },
          },
        },
      ],
    });
  }

  if (query.type === "admin") {
    conditions.push({ role: "admin" });
  } else if (query.type === "student") {
    conditions.push({
      studentProfile: { isNot: null },
      OR: [{ role: null }, { role: { not: "admin" } }],
    });
  } else if (query.type === "regular") {
    conditions.push({
      studentProfile: { is: null },
      OR: [{ role: null }, { role: { not: "admin" } }],
    });
  }

  if (query.banned === "banned") {
    conditions.push({
      banned: true,
      OR: [{ banExpires: null }, { banExpires: { gt: now } }],
    });
  } else if (query.banned === "active") {
    conditions.push({
      OR: [{ banned: false }, { banned: null }, { banExpires: { lte: now } }],
    });
  }

  // "No profile yet" (regular) can never have an incomplete profile (F5):
  // ignore the contradictory flag instead of returning a permanently empty list.
  if (query.profileIncomplete && query.type !== "regular") {
    conditions.push({
      studentProfile: { is: { isProfileComplete: false } },
    });
  }

  if (conditions.length === 0) return {};
  if (conditions.length === 1) return conditions[0];
  return { AND: conditions };
}
