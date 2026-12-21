import { getCurrentAuthContext } from "@better-auth/core/context";
import { APIError, getSession } from "better-auth/api";
import type { SessionWithImpersonatedBy, UserWithRole } from "better-auth/plugins/admin";
import prisma from "@/lib/prisma";
import { canManageAccount, normalizeRole } from "@/lib/account-permissions";
import type { AccountAction } from "@/lib/account-permissions";
import { isVerifiedSuperadminImpersonator } from "@/lib/impersonator";

const targetActions: Readonly<Record<string, AccountAction>> = {
  "/admin/get-user": "view",
  "/admin/list-user-sessions": "view",
  "/admin/ban-user": "ban",
  "/admin/unban-user": "unban",
  "/admin/revoke-user-session": "revoke",
  "/admin/revoke-user-sessions": "revoke",
  "/admin/impersonate-user": "impersonate",
  "/admin/set-role": "setRole",
  "/admin/remove-user": "delete",
};

function deny(): never {
  throw new APIError("FORBIDDEN", { message: "Forbidden" });
}

function record(value: unknown): Record<string, unknown> {
  return value && typeof value === "object" && !Array.isArray(value)
    ? value as Record<string, unknown> : {};
}

const protectedFields = [
  "role", "id", "banned", "banReason", "banExpires", "emailVerified", "twoFactorEnabled",
];

// Also used by the provider database hook, including deletion paths that do
// not enter the public endpoint before hook. Superadmin targets are always
// blocked. Student targets are blocked only for self-deletion (no actor in
// context, or the actor is the student) so staff account removal still works;
// admins keep self-service deletion.
export async function guardUserDeletion(user: { id: string }): Promise<void> {
  const persisted = await prisma.user.findUnique({
    where: { id: user.id },
    select: { role: true },
  });
  const persistedRole = persisted ? normalizeRole(persisted.role) : null;
  if (!persisted || persistedRole === null || persistedRole === "superadmin") deny();
  if (persistedRole === "user") {
    let actorId: string | undefined;
    try {
      const ctx = await getCurrentAuthContext();
      const ctxSession = ctx.context.session as
        | { userId?: string; user?: { id?: string } }
        | undefined;
      actorId = ctxSession?.userId ?? ctxSession?.user?.id;
    } catch {
      actorId = undefined;
    }
    if (!actorId || actorId === user.id) deny();
    // Only staff actors may delete a student through non-endpoint paths;
    // a session alone is not enough (e.g. another student must not pass).
    const actor = await prisma.user.findUnique({
      where: { id: actorId },
      select: { role: true },
    });
    const actorRole = actor ? normalizeRole(actor.role) : null;
    if (actorRole !== "admin" && actorRole !== "superadmin") deny();
  }
}

export async function enforceAdminEndpointPolicy(input: {
  path: string;
  body?: unknown;
  query?: unknown;
  headers: Headers;
}): Promise<void> {
  const { path, headers } = input;
  const body = record(input.body);
  const query = record(input.query);
  if (path === "/sign-up/email" || path === "/update-user") {
    if (protectedFields.some((key) =>
      Object.hasOwn(body, key) || Object.hasOwn(record(body.data), key))) deny();
    return;
  }

  const selfDelete = path === "/delete-user" || path === "/delete-user/callback";
  if (!path.startsWith("/admin/") && !selfDelete) return;
  const action = Object.hasOwn(targetActions, path) ? targetActions[path] : undefined;
  if (!selfDelete && !action && ![
    "/admin/create-user", "/admin/list-users", "/admin/has-permission",
    "/admin/stop-impersonating",
  ].includes(path)) deny();

  const ctx = await getCurrentAuthContext();
  // This is the raw provider endpoint, not auth.api.getSession: it verifies the
  // signed token and reads persisted sessions without recursively invoking hooks.
  // Force our query after caller input; a forged disableCookieCache cannot win.
  // The raw endpoint's base return type omits fields supplied by admin().
  const session = await getSession()({
    ...ctx,
    headers,
    method: "GET",
    query: { disableCookieCache: true, disableRefresh: true },
    asResponse: false,
    returnHeaders: false,
    returnStatus: false,
  }) as { session: SessionWithImpersonatedBy; user: UserWithRole } | null;
  if (!session) throw new APIError("UNAUTHORIZED", { message: "Unauthorized" });
  // Subsequent provider middleware reuses this verified session.
  ctx.context.session = session;

  // The provider validates impersonatedBy and the signed saved admin cookie.
  // No staff-role check here: the current identity is the impersonated student.
  if (path === "/admin/stop-impersonating") return;

  const persisted = await prisma.user.findUnique({
    where: { id: session.user.id },
    select: { id: true, role: true, banned: true, banExpires: true },
  });
  if (!persisted) deny();
  const role = normalizeRole(persisted.role);
  if (selfDelete) {
    if (role === null || role === "user" || role === "superadmin" ||
      session.session.impersonatedBy) deny();
    return;
  }
  if ((role !== "admin" && role !== "superadmin") ||
    (persisted.banned && (!persisted.banExpires || persisted.banExpires.getTime() > Date.now()))) {
    deny();
  }
  const impersonatedBy = session.session.impersonatedBy ?? undefined;
  if (impersonatedBy) {
    // Only a verified superadmin impersonating an admin may act through
    // privileged endpoints, and then strictly as that admin: capabilities
    // below evaluate the effective admin actor, and canManageAccount
    // denies nested impersonation from an impersonated session.
    // Impersonated students keep stop-impersonating-only access (above).
    if (
      role !== "admin" ||
      !(await isVerifiedSuperadminImpersonator(impersonatedBy))
    ) {
      deny();
    }
  }
  session.user.role = role;
  const actor = { id: persisted.id, role, impersonatedBy };

  if (path === "/admin/list-users") {
    if (role !== "superadmin") deny();
    return;
  }
  if (path === "/admin/has-permission") {
    if (Object.hasOwn(body, "role") ||
      (Object.hasOwn(body, "userId") && body.userId !== actor.id)) deny();
    return;
  }
  if (path === "/admin/create-user") {
    const requestedRole = body.role === undefined ? "user" : body.role;
    if (requestedRole !== "user" && requestedRole !== "admin") deny();
    // create-user spreads data after role, email and name in 1.5.6. Only image
    // and an explicit emailVerified:true (the staff password-handover flow)
    // are exposed; reject identity/privilege overrides.
    const data = record(body.data);
    if (Object.keys(data).some((key) => key !== "image" && key !== "emailVerified")) deny();
    if ("emailVerified" in data && data.emailVerified !== true) deny();
    if (!canManageAccount(actor, {
      id: "", role: normalizeRole(requestedRole), hasStudentProfile: false,
    }, "create")) deny();
    // Better Auth 1.7 rejects an explicit role from admin actors even when it
    // is the default "user"; drop it so the provider default applies.
    if (role === "admin") delete body.role;
    return;
  }
  if (path === "/admin/set-role" && body.role !== "user" && body.role !== "admin") deny();

  let targetId = path === "/admin/get-user" ? query.id : body.userId;
  if (path === "/admin/revoke-user-session") {
    if (typeof body.sessionToken !== "string" || !body.sessionToken) deny();
    const targetSession = await prisma.session.findUnique({
      where: { token: body.sessionToken },
      select: { userId: true },
    });
    targetId = targetSession?.userId;
  }
  if (typeof targetId !== "string" || !targetId) deny();
  const target = await prisma.user.findUnique({
    where: { id: targetId },
    select: { id: true, role: true, banned: true, banExpires: true },
  });
  if (!target || !action) deny();
  const profile = action === "impersonate" ? await prisma.studentProfile.findUnique({
    where: { userId: target.id },
    select: { id: true },
  }) : null;
  if (!canManageAccount(actor, {
    id: target.id, role: normalizeRole(target.role), hasStudentProfile: !!profile,
    banned: target.banned, banExpires: target.banExpires,
  }, action)) deny();
}
