import type { Prisma } from "@/generated/prisma/client";
import {
  canManageAccount,
  normalizeRole,
  type AccountAction,
  type AccountActor,
  type AccountTarget,
} from "@/lib/account-permissions";

export type AccountType =
  | "Admin"
  | "Superadmin"
  | "Student"
  | "Regular user"
  | "Unknown";

export type AccountCapabilities = Record<AccountAction, boolean>;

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
  /** Server-derived from the centralized account policy for this actor/target. */
  capabilities: AccountCapabilities;
  deletionImpact: AccountDeletionImpact;
  /** Required onboarding fields still missing; empty when profile is complete or absent. */
  missingProfileFields: string[];
  /** Raw required-field values for the onboarding-details diagnosis (new F5). */
  onboardingProfile: AccountProfileFields | null;
  requests: {
    id: string;
    referenceNumber: string;
    status: string;
    createdAt: string;
  }[];
}

export interface AccountListQuery {
  search?: string;
  /** Legacy single-axis filter, kept for old shared links; superseded by role+profile. */
  type?: "all" | "admin" | "superadmin" | "student" | "regular";
  /** Independent role dimension (new F2). */
  role?: "all" | "admin" | "superadmin" | "regular";
  /** Independent student-profile dimension (new F2). */
  profile?: "all" | "has" | "none";
  banned?: "all" | "banned" | "active";
  profileIncomplete?: boolean;
  sort?: "newest" | "oldest" | "nameAsc" | "nameDesc";
  page?: number;
  pageSize?: number;
}

export interface AccountListResult {
  accounts: AccountListItem[];
  total: number;
  page: number;
  pageSize: number;
}

export function deriveAccountType(
  role: string | null | undefined,
  hasStudentProfile: boolean,
): AccountType {
  const normalized = normalizeRole(role);
  if (normalized === "superadmin") return "Superadmin";
  if (normalized === "admin") return "Admin";
  // Unknown persisted roles are read-only for managers and must not be
  // presented as ordinary students/regular users.
  if (normalized === null) return "Unknown";
  return hasStudentProfile ? "Student" : "Regular user";
}

/** Role is a separate fact from having a student profile (F4). */
export function deriveAccountRoleLabel(
  role: string | null | undefined,
): "Admin" | "Superadmin" | "Regular user" | "Unknown role" {
  const normalized = normalizeRole(role);
  if (normalized === "superadmin") return "Superadmin";
  if (normalized === "admin") return "Admin";
  if (normalized === null) return "Unknown role";
  return "Regular user";
}

/** Server-derived capabilities for one actor/target pair, via the centralized policy. */
export function deriveAccountCapabilities(
  actor: AccountActor,
  target: AccountTarget,
): AccountCapabilities {
  return {
    view: canManageAccount(actor, target, "view"),
    create: canManageAccount(actor, target, "create"),
    ban: canManageAccount(actor, target, "ban"),
    unban: canManageAccount(actor, target, "unban"),
    revoke: canManageAccount(actor, target, "revoke"),
    impersonate: canManageAccount(actor, target, "impersonate"),
    setRole: canManageAccount(actor, target, "setRole"),
    delete: canManageAccount(actor, target, "delete"),
  };
}

export interface AccountProfileFields {
  firstName?: string | null;
  middleName?: string | null;
  lastName?: string | null;
  citizenship?: string | null;
  civilStatus?: string | null;
  address?: string | null;
  contactEmail?: string | null;
  gender?: string | null;
  birthDate?: Date | string | null;
  phoneNumber?: string | null;
  course?: string | null;
  yearLevel?: string | null;
}

/**
 * Required onboarding fields still missing (new F4). Mirrors the required
 * fields in the student onboarding schema; optional fields (nickname, LRN,
 * student number) never count as missing.
 */
export function deriveMissingProfileFields(
  profile: AccountProfileFields | null | undefined,
): string[] {
  if (!profile) return [];
  const missing: string[] = [];
  const blank = (value: string | null | undefined) =>
    value == null || value.trim() === "";
  if (blank(profile.firstName)) missing.push("First name");
  if (blank(profile.middleName)) missing.push("Middle name");
  if (blank(profile.lastName)) missing.push("Last name");
  if (blank(profile.citizenship)) missing.push("Citizenship");
  if (blank(profile.civilStatus)) missing.push("Civil status");
  if (blank(profile.address)) missing.push("Address");
  if (
    blank(profile.contactEmail) ||
    !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(profile.contactEmail ?? "")
  )
    missing.push("Contact email");
  if (blank(profile.gender)) missing.push("Gender");
  if (
    profile.birthDate == null ||
    Number.isNaN(new Date(profile.birthDate).getTime())
  )
    missing.push("Birth date");
  if (!/^09\d{9}$/.test(profile.phoneNumber ?? ""))
    missing.push("Phone number");
  if (blank(profile.course)) missing.push("Course");
  if (blank(profile.yearLevel)) missing.push("Year level");
  return missing;
}

function countLabel(count: number, singular: string): string {
  return `${count} ${singular}${count === 1 ? "" : "s"}`;
}

/**
 * One-sentence deletion impact (new F1/F8). Paid/completed are subtotals of
 * the request total and can overlap, so they are parenthetical — never
 * presented as additive segments.
 */
export function formatDeletionImpact(
  impact: AccountDeletionImpact,
): string | null {
  const lines: string[] = [];
  if (impact.requestCount > 0) {
    let line = `Requests: ${countLabel(impact.requestCount, "request")}`;
    const subtotals: string[] = [];
    if (impact.paidRequestCount > 0)
      subtotals.push(`${impact.paidRequestCount} paid`);
    if (impact.completedRequestCount > 0)
      subtotals.push(`${impact.completedRequestCount} completed`);
    if (subtotals.length > 0) {
      line += ` (including ${subtotals.join(" and ")}; subtotals can overlap)`;
    }
    lines.push(line);
  }
  if (impact.appointmentCount > 0)
    lines.push(
      `Pickup appointments: ${countLabel(impact.appointmentCount, "appointment")}`,
    );
  if (impact.paymentCount > 0)
    lines.push(`Payments: ${countLabel(impact.paymentCount, "payment")}`);
  if (lines.length === 0) return null;
  return `${lines.join("\n")}\nAll of it will be permanently removed with the account.`;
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

  // Role and profile-possession are independent dimensions (new F2).
  // The legacy `type` axis still applies when role/profile are not given,
  // so old shared links keep their meaning.
  // "Regular" means known ordinary roles only (persisted user/null/""),
  // matching normalizeRole(...) === "user"; staff and unknown roles are
  // not regular. Actor visibility is intersected separately in the action.
  const ordinaryRole: Prisma.UserWhereInput = {
    OR: [{ role: "user" }, { role: null }, { role: "" }],
  };
  if (query.role === "admin") {
    conditions.push({ role: "admin" });
  } else if (query.role === "superadmin") {
    conditions.push({ role: "superadmin" });
  } else if (query.role === "regular") {
    conditions.push(ordinaryRole);
  } else if (!query.role && query.type === "admin") {
    conditions.push({ role: "admin" });
  } else if (!query.role && query.type === "superadmin") {
    conditions.push({ role: "superadmin" });
  } else if (
    !query.role &&
    (query.type === "student" || query.type === "regular")
  ) {
    conditions.push(ordinaryRole);
  }

  if (query.profile === "has") {
    conditions.push({ studentProfile: { isNot: null } });
  } else if (query.profile === "none") {
    conditions.push({ studentProfile: { is: null } });
  } else if (!query.profile && query.type === "student") {
    conditions.push({ studentProfile: { isNot: null } });
  } else if (!query.profile && query.type === "regular") {
    conditions.push({ studentProfile: { is: null } });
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

  // No-profile accounts can never have an incomplete profile (F5):
  // ignore the contradictory flag instead of returning a permanently empty list.
  const noProfileDimension =
    query.profile === "none" || (!query.profile && query.type === "regular");
  if (query.profileIncomplete && !noProfileDimension) {
    conditions.push({
      studentProfile: { is: { isProfileComplete: false } },
    });
  }

  if (conditions.length === 0) return {};
  if (conditions.length === 1) return conditions[0];
  return { AND: conditions };
}
