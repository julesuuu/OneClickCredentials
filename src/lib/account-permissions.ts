export type AppRole = "user" | "admin" | "superadmin";

export type AccountActor = { id: string; role: AppRole };

export type AccountTarget = {
  id: string;
  role: AppRole | null;
  hasStudentProfile: boolean;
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
    case "impersonate":
      return target.role === "user" && target.hasStudentProfile;
    case "setRole":
    case "delete":
      return actor.role === "superadmin";
    default:
      return false;
  }
}
