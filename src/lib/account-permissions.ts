export type AppRole = "user" | "admin" | "superadmin";

export type AccountActor = {
  id: string;
  role: AppRole;
  // Set only for a superadmin-impersonated admin session: the effective
  // actor is the impersonated admin, and impersonation must not nest.
  impersonatedBy?: string | null;
};

export type AccountTarget = {
  id: string;
  role: AppRole | null;
  hasStudentProfile: boolean;
  banned?: boolean | null;
  banExpires?: Date | string | null;
};

export type AccountAction =
  | "view"
  | "create"
  | "ban"
  | "unban"
  | "revoke"
  | "impersonate"
  | "setRole"
  | "delete";

export function isActivelyBanned(
  target: { banned?: boolean | null; banExpires?: Date | string | null },
  now: Date = new Date(),
): boolean {
  if (!target.banned) return false;
  if (!target.banExpires) return true;
  const expires = target.banExpires instanceof Date
    ? target.banExpires
    : new Date(target.banExpires);
  return expires.getTime() > now.getTime();
}

export function normalizeRole(role: string | null | undefined): AppRole | null {
  if (role == null || role === "") return "user";
  if (role === "user" || role === "admin" || role === "superadmin") return role;
  return null;
}

// For create, target.role is the proposed role and target.id is a synthetic ID.
// For setRole, target is the existing account; callers must also restrict the
// destination role to user/admin. Superadmin provisioning is operator-only.
export function canManageAccount(
  actor: AccountActor,
  target: AccountTarget,
  action: AccountAction,
  now?: Date,
): boolean {
  if (actor.role !== "admin" && actor.role !== "superadmin") return false;

  if (action === "view") {
    return actor.role === "superadmin" ||
      (actor.id !== target.id && target.role === "user");
  }

  if (actor.id === target.id) return false;
  if (target.role !== "user" && target.role !== "admin") return false;
  if (actor.role === "admin" && target.role !== "user") return false;

  switch (action) {
    case "create":
    case "ban":
    case "unban":
    case "revoke":
      return true;
    case "impersonate": {
      // No nesting: an impersonated session cannot impersonate anyone, so
      // a superadmin -> admin -> student chain can never hide the origin.
      if (actor.impersonatedBy) return false;
      if (isActivelyBanned(target, now)) return false;
      if (target.role === "user") return target.hasStudentProfile;
      // Only superadmins may impersonate admins (admin actors are already
      // denied admin targets above); superadmin targets stay denied.
      return actor.role === "superadmin" && target.role === "admin";
    }
    case "setRole":
    case "delete":
      return actor.role === "superadmin";
    default:
      return false;
  }
}
