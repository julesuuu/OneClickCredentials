import { beforeEach, describe, expect, it, vi } from "vitest";
import { serializeSignedCookie } from "better-call";
import { createEmailVerificationToken } from "better-auth/api";
import { render } from "@react-email/render";

const store = vi.hoisted(() => ({
  db: {} as Record<string, Record<string, unknown>[]>,
  profiles: new Set<string>(),
}));

vi.mock("better-auth/adapters/prisma", async () => {
  const { memoryAdapter } = await import("better-auth/adapters/memory");
  return { prismaAdapter: () => memoryAdapter(store.db) };
});
vi.mock("@/lib/prisma", () => ({
  default: {
    user: {
      findUnique: vi.fn(async ({ where }: { where: { id: string } }) =>
        store.db.user.find((user) => user.id === where.id) ?? null),
    },
    session: {
      findUnique: vi.fn(async ({ where }: { where: { token: string } }) =>
        store.db.session.find((session) => session.token === where.token) ?? null),
    },
    studentProfile: {
      findUnique: vi.fn(async ({ where }: { where: { userId: string } }) =>
        store.profiles.has(where.userId) ? { id: "profile" } : null),
    },
  },
}));
// Only transport/framework dependencies are replaced; auth and all provider
// endpoints, middleware, cookies, permissions and database hooks stay real.
vi.mock("better-auth/next-js", () => ({ nextCookies: () => ({ id: "test-next" }) }));
const sendMock = vi.hoisted(() =>
  vi.fn(async (_payload: {
    to: string;
    subject: string;
    react: Parameters<typeof render>[0];
  }): Promise<{ data: { id: string } | null; error?: { name: string; message: string } }> =>
    ({ data: { id: "offline" } })),
);
vi.mock("resend", () => ({ Resend: class {
  emails = { send: sendMock };
} }));

vi.stubEnv("BETTER_AUTH_URL", "http://localhost:3000");
vi.stubEnv("BETTER_AUTH_SECRET", "offline-test-secret-with-at-least-32-characters");
vi.stubEnv("RESEND_API_KEY", "offline-test-key");
vi.stubEnv("EMAIL_SENDER_ADDRESS", "support@oneclickapp.online");
vi.stubEnv("EMAIL_SENDER_NAME", "OneClickCredentials");
vi.stubEnv("EMAIL_TRANSACTIONAL_DOMAIN", "notify.oneclickapp.online");
vi.stubEnv("GOOGLE_CLIENT_ID", "offline");
vi.stubEnv("GOOGLE_CLIENT_SECRET", "offline");
const { auth } = await import("./auth");
const { enforceAdminEndpointPolicy, guardUserDeletion } = await import("./auth-admin-policy");

type Endpoint = ((input: {
  headers: Headers; body?: Record<string, unknown>; query?: Record<string, unknown>;
  returnHeaders?: boolean;
}) => Promise<unknown>) & { path: string };

async function headersFor(id: string) {
  const cookie = await serializeSignedCookie(
    "better-auth.session_token", `${id}-token`, process.env.BETTER_AUTH_SECRET!,
  );
  return new Headers({ cookie: cookie.split(";")[0] });
}

async function invoke(path: string, actor = "actor", body: Record<string, unknown> = {},
  query: Record<string, unknown> = {}, headers?: Headers) {
  const endpoint = (Object.values(auth.api) as unknown as Endpoint[])
    .find((endpoint) => endpoint.path === path);
  if (!endpoint) throw new Error(`Missing installed endpoint: ${path}`);
  return endpoint({ headers: headers ?? await headersFor(actor), body, query });
}

function user(id: string, role: string | null) {
  return {
    id, role, name: id, email: `${id}@example.com`, emailVerified: true,
    banned: false, banExpires: null, createdAt: new Date(), updatedAt: new Date(),
  };
}
function session(id: string, impersonatedBy?: string) {
  return {
    id: `${id}-session`, token: `${id}-token`, userId: id, impersonatedBy,
    createdAt: new Date(), updatedAt: new Date(), expiresAt: new Date(Date.now() + 3600_000),
  };
}
beforeEach(() => {
  sendMock.mockClear();
  for (const key of Object.keys(store.db)) delete store.db[key];
  Object.assign(store.db, {
    user: [user("actor", "admin"), user("student", "user"), user("peer", "admin"),
      user("root", "superadmin"), user("unknown", "unexpected"), user("legacy", null)],
    session: ["actor", "student", "peer", "root"].map((id) => session(id)),
    account: [], verification: [], rateLimit: [],
  });
  store.profiles.clear();
  store.profiles.add("student");
});

const forbidden = { statusCode: 403 };
describe("configured Better Auth endpoint boundaries (real provider API)", () => {
  it("covers the complete installed admin endpoint inventory", () => {
    const paths = (Object.values(auth.api) as unknown as Endpoint[])
      .map((endpoint) => endpoint.path).filter((path) => path?.startsWith("/admin/"));
    expect(paths.sort()).toEqual([
      "/admin/create-user", "/admin/get-user", "/admin/list-users", "/admin/update-user",
      "/admin/set-role", "/admin/set-user-password", "/admin/ban-user", "/admin/unban-user",
      "/admin/list-user-sessions", "/admin/revoke-user-session", "/admin/revoke-user-sessions",
      "/admin/impersonate-user", "/admin/stop-impersonating", "/admin/remove-user",
      "/admin/has-permission",
    ].sort());
  });
  it("fails closed for unsupported future admin endpoints", async () => {
    await expect(enforceAdminEndpointPolicy({
      path: "/admin/future-endpoint", headers: await headersFor("root"),
    })).rejects.toMatchObject(forbidden);
  });
  const targetEndpoints = [
    ["/admin/get-user", "view"],
    ["/admin/list-user-sessions", "view"],
    ["/admin/ban-user", "ban"],
    ["/admin/unban-user", "unban"],
    ["/admin/revoke-user-sessions", "revoke"],
    ["/admin/impersonate-user", "impersonate"],
  ] as const;
  it.each(targetEndpoints)("admin can use %s on a student", async (path) => {
    await expect(invoke(path, "actor", { userId: "student" }, { id: "student" }))
      .resolves.toBeDefined();
  });
  it.each(targetEndpoints)("admin cannot use %s on staff", async (path) => {
    await expect(invoke(path, "actor", { userId: "peer" }, { id: "peer" }))
      .rejects.toMatchObject(forbidden);
  });
  it.each(targetEndpoints)("stale admin cannot use %s", async (path) => {
    store.db.user[0].role = "user";
    await expect(invoke(path, "actor", { userId: "student" }, { id: "student" }))
      .rejects.toMatchObject(forbidden);
  });
  it.each(["/admin/ban-user", "/admin/unban-user", "/admin/revoke-user-sessions"])(
    "superadmin can use %s on an admin", async (path) => {
      await expect(invoke(path, "root", { userId: "peer" })).resolves.toBeDefined();
    },
  );
  it("superadmins can view themselves and other staff", async () => {
    for (const id of ["root", "peer"]) {
      await expect(invoke("/admin/get-user", "root", {}, { id }))
        .resolves.toMatchObject({ id });
    }
  });
  it("denies generic listing to admins and permits superadmins", async () => {
    await expect(invoke("/admin/list-users")).rejects.toMatchObject(forbidden);
    await expect(invoke("/admin/list-users", "root")).resolves.toMatchObject({ total: 6 });
  });
  it("uses persisted role even with a real signed stale admin cookie cache", async () => {
    const headers = await headersFor("actor");
    const cached = await auth.api.getSession({ headers, returnHeaders: true });
    const cookies = cached.headers.getSetCookie().map((cookie) => cookie.split(";")[0]);
    expect(cookies.some((cookie) => cookie.startsWith("better-auth.session_data="))).toBe(true);
    headers.set("cookie", [headers.get("cookie"), ...cookies].join("; "));
    store.db.user[0].role = "user";
    await expect(invoke("/admin/ban-user", "actor", { userId: "student" },
      { disableCookieCache: false }, headers)).rejects.toMatchObject(forbidden);
    expect(store.db.user[1].banned).toBe(false);
  });
  it("does not accept a revoked persisted session", async () => {
    store.db.session = store.db.session.filter((s) => s.userId !== "actor");
    await expect(invoke("/admin/ban-user", "actor", { userId: "student" }))
      .rejects.toMatchObject({ statusCode: 401 });
  });
  it("denies active bans and unknown persisted actor roles", async () => {
    store.db.user[0].banned = true;
    await expect(invoke("/admin/ban-user", "actor", { userId: "student" }))
      .rejects.toMatchObject(forbidden);
    store.db.user[0].banned = false;
    store.db.user[0].role = "admin,superadmin";
    await expect(invoke("/admin/ban-user", "actor", { userId: "student" }))
      .rejects.toMatchObject(forbidden);
  });
  it("normalizes legacy targets but fails closed for unknown target roles", async () => {
    await expect(invoke("/admin/get-user", "actor", {}, { id: "legacy" }))
      .resolves.toMatchObject({ id: "legacy" });
    await expect(invoke("/admin/get-user", "actor", {}, { id: "unknown" }))
      .rejects.toMatchObject(forbidden);
    await expect(invoke("/admin/ban-user", "root", { userId: "unknown" }))
      .rejects.toMatchObject(forbidden);
  });
  it.each(["/admin/update-user", "/admin/set-user-password"])(
    "denies %s to both staff roles", async (path) => {
      for (const actor of ["actor", "root"]) {
        await expect(invoke(path, actor, {
          userId: "student", data: { name: "changed" }, newPassword: "new-password-123",
        })).rejects.toMatchObject(forbidden);
      }
    },
  );
  it("authorizes token revocation against its owner, ignoring forged userId", async () => {
    await expect(invoke("/admin/revoke-user-session", "actor", {
      sessionToken: "peer-token", userId: "student",
    })).rejects.toMatchObject(forbidden);
    expect(store.db.session.some((s) => s.token === "peer-token")).toBe(true);
    await expect(invoke("/admin/revoke-user-session", "actor", {
      sessionToken: "student-token",
    })).resolves.toEqual({ success: true });
    expect(store.db.session.some((s) => s.token === "student-token")).toBe(false);
  });
  it("rejects missing tokens", async () => {
    await expect(invoke("/admin/revoke-user-session", "root", {
      sessionToken: "missing",
    })).rejects.toMatchObject(forbidden);
  });
  it("superadmin cannot revoke a superadmin token", async () => {
    await expect(invoke("/admin/revoke-user-session", "root", { sessionToken: "root-token" }))
      .rejects.toMatchObject(forbidden);
  });
  it.each(["user", "admin"])("superadmin creates %s through the provider", async (role) => {
    await expect(invoke("/admin/create-user", "root", {
      name: "New", email: "new@example.com", role,
    })).resolves.toMatchObject({ user: { role } });
  });
  it("admin creates only regular users", async () => {
    await expect(invoke("/admin/create-user", "actor", {
      name: "New", email: "new@example.com",
    })).resolves.toMatchObject({ user: { role: "user" } });
    await expect(invoke("/admin/create-user", "actor", {
      name: "Staff", email: "staff@example.com", role: "admin",
    })).rejects.toMatchObject(forbidden);
  });
  it("staff-created accounts can be marked email verified for password handover", async () => {
    await expect(invoke("/admin/create-user", "actor", {
      name: "New", email: "new@example.com", role: "user",
      data: { emailVerified: true },
    })).resolves.toMatchObject({ user: { role: "user", emailVerified: true } });
    await expect(invoke("/admin/create-user", "root", {
      name: "Staff", email: "staff@example.com", role: "admin",
      data: { emailVerified: true },
    })).resolves.toMatchObject({ user: { role: "admin", emailVerified: true } });
  });
  it.each([
    { role: "superadmin" }, { role: ["user"] }, { role: "unknown" },
    { role: "user", data: { role: "superadmin" } },
    { data: { id: "root" } },
    { data: { emailVerified: "yes" } },
    { data: { emailVerified: false } },
  ])("rejects unsafe creation input %j", async (extra) => {
    await expect(invoke("/admin/create-user", "root", {
      name: "New", email: "new@example.com", ...extra,
    })).rejects.toMatchObject(forbidden);
  });
  it("superadmin promotes and demotes current regular/admin targets", async () => {
    await expect(invoke("/admin/set-role", "root", { userId: "student", role: "admin" }))
      .resolves.toMatchObject({ user: { role: "admin" } });
    await expect(invoke("/admin/set-role", "root", { userId: "peer", role: "user" }))
      .resolves.toMatchObject({ user: { role: "user" } });
  });
  it.each(["superadmin", ["user"], "unknown"])("rejects role destination %j", async (role) => {
    await expect(invoke("/admin/set-role", "root", { userId: "student", role }))
      .rejects.toMatchObject(forbidden);
  });
  it("admin cannot set roles or delete even regular users", async () => {
    await expect(invoke("/admin/set-role", "actor", { userId: "student", role: "user" }))
      .rejects.toMatchObject(forbidden);
    await expect(invoke("/admin/remove-user", "actor", { userId: "student" }))
      .rejects.toMatchObject(forbidden);
  });
  it.each([
    { _count: { documentRequests: 1 } },
    { studentProfile: { _count: { uploads: 1 } } },
  ])("blocks removal while linked records exist: %j", async (links) => {
    Object.assign(store.db.user.find((u) => u.id === "student")!, links);
    await expect(invoke("/admin/remove-user", "root", { userId: "student" }))
      .rejects.toMatchObject({ status: "FORBIDDEN" });
    expect(store.db.user.some((u) => u.id === "student")).toBe(true);
  });
  it.each(["student", "peer"])("superadmin deletes %s", async (userId) => {
    await expect(invoke("/admin/remove-user", "root", { userId }))
      .resolves.toEqual({ success: true });
    expect(store.db.user.some((u) => u.id === userId)).toBe(false);
  });
  it.each(["/admin/set-role", "/admin/ban-user", "/admin/unban-user",
    "/admin/revoke-user-sessions", "/admin/remove-user"])(
    "superadmin cannot mutate self or another superadmin using %s", async (path) => {
      store.db.user.push(user("other-root", "superadmin"));
      for (const userId of ["root", "other-root"]) {
        await expect(invoke(path, "root", { userId, role: "user" }))
          .rejects.toMatchObject(forbidden);
      }
    },
  );
  it("requires a student profile for impersonation", async () => {
    await expect(invoke("/admin/impersonate-user", "root", { userId: "legacy" }))
      .rejects.toMatchObject(forbidden);
  });
  it.each([
    ["actor", null],
    ["actor", "future"],
    ["root", null],
    ["root", "future"],
  ] as const)("denies impersonating an actively banned student (%s, banExpires=%s) with no session mutation", async (actor, expiryKind) => {
    store.db.user[1].banned = true;
    store.db.user[1].banExpires = expiryKind === "future"
      ? new Date(Date.now() + 3600_000)
      : null;
    const tokensBefore = store.db.session.map((s) => s.token);
    await expect(invoke("/admin/impersonate-user", actor, { userId: "student" }))
      .rejects.toMatchObject({ statusCode: 403, body: { message: "Forbidden" } });
    expect(store.db.session.map((s) => s.token)).toEqual(tokensBefore);
  });
  it("allows impersonating a student whose ban has expired", async () => {
    store.db.user[1].banned = true;
    store.db.user[1].banExpires = new Date(Date.now() - 1000);
    await expect(invoke("/admin/impersonate-user", "actor", { userId: "student" }))
      .resolves.toBeDefined();
  });
  it("permission checks use current actor, disallow arbitrary identity/role probes", async () => {
    await expect(invoke("/admin/has-permission", "actor", { permissions: { user: ["ban"] } }))
      .resolves.toMatchObject({ success: true });
    await expect(invoke("/admin/has-permission", "actor", {
      userId: "peer", permissions: { user: ["ban"] },
    })).rejects.toMatchObject(forbidden);
    await expect(invoke("/admin/has-permission", "actor", {
      role: "superadmin", permissions: { user: ["delete"] },
    })).rejects.toMatchObject(forbidden);
  });
  it("impersonated student exits using signed saved staff session", async () => {
    store.db.session[1].impersonatedBy = "actor";
    const headers = await headersFor("student");
    const saved = await serializeSignedCookie(
      "better-auth.admin_session", "actor-token:", process.env.BETTER_AUTH_SECRET!,
    );
    headers.set("cookie", `${headers.get("cookie")}; ${saved.split(";")[0]}`);
    await expect(invoke("/admin/stop-impersonating", "student", {}, {}, headers))
      .resolves.toMatchObject({ user: { id: "actor" } });
    expect(store.db.session.some((s) => s.token === "student-token")).toBe(false);
  });
  it("stop impersonation requires the provider's signed saved session", async () => {
    store.db.session[1].impersonatedBy = "actor";
    await expect(invoke("/admin/stop-impersonating", "student")).rejects.toBeDefined();
    expect(store.db.session.some((s) => s.token === "student-token")).toBe(true);
  });
  it("allows a superadmin to impersonate an admin", async () => {
    await expect(invoke("/admin/impersonate-user", "root", { userId: "peer" }))
      .resolves.toBeDefined();
  });
  it("denies impersonating an actively banned admin", async () => {
    store.db.user[2].banned = true;
    await expect(invoke("/admin/impersonate-user", "root", { userId: "peer" }))
      .rejects.toMatchObject(forbidden);
  });
  it("superadmin impersonating an admin can use admin-privileged calls as that admin", async () => {
    store.db.session[0].impersonatedBy = "root";
    await expect(invoke("/admin/ban-user", "actor", { userId: "student" }))
      .resolves.toBeDefined();
    expect(store.db.user[1].banned).toBe(true);
  });
  it("impersonated admin cannot impersonate a student (no nesting)", async () => {
    store.db.session[0].impersonatedBy = "root";
    await expect(invoke("/admin/impersonate-user", "actor", { userId: "student" }))
      .rejects.toMatchObject(forbidden);
  });
  it.each(["demoted", "banned"] as const)(
    "denies impersonated-admin privileged calls when the superadmin impersonator is %s",
    async (state) => {
      store.db.session[0].impersonatedBy = "root";
      const root = store.db.user.find((u) => u.id === "root")!;
      if (state === "demoted") root.role = "admin";
      else root.banned = true;
      await expect(invoke("/admin/ban-user", "actor", { userId: "student" }))
        .rejects.toMatchObject(forbidden);
      expect(store.db.user[1].banned).toBe(false);
    },
  );
  it("impersonated students keep stop-only access to privileged calls", async () => {
    store.db.session[1].impersonatedBy = "actor";
    await expect(invoke("/admin/ban-user", "student", { userId: "student" }))
      .rejects.toMatchObject(forbidden);
  });
  it.each([{ role: "admin" }, { role: ["user"] }, { data: { role: "superadmin" } }])(
    "public signup denies injected roles %j", async (extra) => {
      await expect(invoke("/sign-up/email", "student", {
        name: "Signup", email: "signup@example.com", password: "password-123", ...extra,
      }, {}, new Headers())).rejects.toMatchObject(forbidden);
      expect(store.db.user.some((u) => u.email === "signup@example.com")).toBe(false);
    },
  );
  it("personal update cannot change role", async () => {
    await expect(invoke("/update-user", "student", { name: "Changed", role: "admin" }))
      .rejects.toMatchObject(forbidden);
  });
  it("requires the profile upload flow for photo changes", async () => {
    await expect(invoke("/update-user", "student", { image: "https://example.test/photo" }))
      .rejects.toMatchObject(forbidden);
  });
  it("ordinary personal settings remain available", async () => {
    await expect(invoke("/update-user", "root", { name: "Updated name" }))
      .resolves.toMatchObject({ status: true });
    expect(store.db.user.find((u) => u.id === "root")?.name).toBe("Updated name");
  });
  it("HTTP handler preserves and rejects signup injection before schema stripping", async () => {
    const response = await auth.handler(new Request("http://localhost:3000/api/auth/sign-up/email", {
      method: "POST",
      headers: { "content-type": "application/json", origin: "http://localhost:3000" },
      body: JSON.stringify({
        name: "Injected", email: "injected@example.com", password: "password-123",
        data: { role: "superadmin" },
      }),
    }));
    expect(response.status).toBe(403);
    expect(store.db.user.some((u) => u.email === "injected@example.com")).toBe(false);
  });
  it("HTTP handler enforces target checks and executes allowed student bans", async () => {
    const headers = await headersFor("actor");
    headers.set("content-type", "application/json");
    headers.set("origin", "http://localhost:3000");
    for (const [userId, status] of [["peer", 403], ["student", 200]] as const) {
      const response = await auth.handler(new Request("http://localhost:3000/api/auth/admin/ban-user", {
        method: "POST", headers, body: JSON.stringify({ userId }),
      }));
      expect(response.status).toBe(status);
    }
    expect(store.db.user[1].banned).toBe(true);
    expect(store.db.user[2].banned).toBe(false);
  });
  it.each(["/delete-user", "/delete-user/callback"])(
    "superadmin cannot self-delete through %s", async (path) => {
      store.db.verification.push({
        id: "delete-verification", identifier: "delete-account-valid", value: "root",
        expiresAt: new Date(Date.now() + 60_000), createdAt: new Date(), updatedAt: new Date(),
      });
      await expect(invoke(path, "root", {}, { token: "valid" }))
        .rejects.toMatchObject(forbidden);
      expect(store.db.user.some((u) => u.id === "root")).toBe(true);
    },
  );
  it.each(["/delete-user", "/delete-user/callback"])(
    "student cannot self-delete through %s", async (path) => {
      store.db.verification.push({
        id: "delete-verification", identifier: "delete-account-valid", value: "student",
        expiresAt: new Date(Date.now() + 60_000), createdAt: new Date(), updatedAt: new Date(),
      });
      await expect(invoke(path, "student", {}, { token: "valid" }))
        .rejects.toMatchObject(forbidden);
      expect(store.db.user.some((u) => u.id === "student")).toBe(true);
    },
  );
  it("database deletion hook blocks student deletion", async () => {
    const context = await auth.$context;
    await expect(context.internalAdapter.deleteUser("student")).rejects.toMatchObject(forbidden);
    await expect(context.internalAdapter.deleteUser("legacy")).rejects.toMatchObject(forbidden);
    expect(store.db.user.some((u) => u.id === "student")).toBe(true);
    expect(store.db.user.some((u) => u.id === "legacy")).toBe(true);
  });
  it("admin can still self-delete through the callback", async () => {
    store.db.verification.push({
      id: "delete-verification", identifier: "delete-account-valid", value: "actor",
      expiresAt: new Date(Date.now() + 60_000), createdAt: new Date(), updatedAt: new Date(),
    });
    await invoke("/delete-user/callback", "actor", {}, { token: "valid" });
    expect(store.db.user.some((u) => u.id === "actor")).toBe(false);
  });
  it("database deletion hook blocks alternate internal provider deletion", async () => {
    const context = await auth.$context;
    await expect(context.internalAdapter.deleteUser("root")).rejects.toMatchObject(forbidden);
    expect(store.db.user.some((u) => u.id === "root")).toBe(true);
  });
  it("database hook denies unknown-role targets and allows admin targets", async () => {
    await expect(guardUserDeletion({ id: "unknown" })).rejects.toMatchObject(forbidden);
    await expect(guardUserDeletion({ id: "peer" })).resolves.toBeUndefined();
    await expect(guardUserDeletion({ id: "student" })).rejects.toMatchObject(forbidden);
  });
  it("keeps reset requests private and sends no email for an unmatched address", async () => {
    const response = await invoke("/request-password-reset", "student", {
      email: "unmatched@example.com", redirectTo: "/auth/reset-password",
    }, {}, new Headers());
    expect(response).toMatchObject({ status: true });
    expect(sendMock).not.toHaveBeenCalled();
  });
  it("resets a registered student's password through the emailed link and signs in", async () => {
    const origin = "http://localhost:3000";
    const email = "student@example.com";
    const password = "new-test-password-123";
    const post = (path: string, body: Record<string, string>) =>
      auth.handler(new Request(`${origin}/api/auth/${path}`, {
        method: "POST",
        headers: { origin, "content-type": "application/json" },
        body: JSON.stringify(body),
      }));
    store.db.account.push({
      id: "student-login", userId: "student", accountId: "student",
      providerId: "credential", password: "previous-hash",
      createdAt: new Date(), updatedAt: new Date(),
    });
    const requested = await post("request-password-reset", {
      email, redirectTo: "/auth/reset-password",
    });
    expect(requested.status).toBe(200);
    expect(sendMock).toHaveBeenCalledTimes(1);
    const message = sendMock.mock.calls[0][0];
    expect(message).toMatchObject({ to: email, subject: "Reset your password" });
    const html = await render(message.react);
    const link = html.match(/href="([^"]+\/api\/auth\/reset-password\/[^"]+)"/)?.[1];
    expect(link).toBeTruthy();
    const callback = await auth.handler(new Request(link!));
    expect(callback.status).toBe(302);
    const destination = new URL(callback.headers.get("location")!);
    expect(destination.pathname).toBe("/auth/reset-password");
    const token = destination.searchParams.get("token");
    expect(token).toBeTruthy();
    const reset = await post("reset-password", { token: token!, newPassword: password });
    expect(reset.status).toBe(200);
    const login = await post("sign-in/email", { email, password });
    expect(login.status).toBe(200);
    expect(await login.json()).toMatchObject({ user: { id: "student" } });
  });
  it("signup verification still sends an OTP code email", async () => {
    await invoke("/sign-up/email", "actor", {
      name: "New Student",
      email: "newbie@example.com",
      password: "password-123",
    }, {}, new Headers());
    expect(sendMock).toHaveBeenCalledTimes(1);
    const payload = sendMock.mock.calls[0][0];
    expect(payload.to).toBe("newbie@example.com");
    expect(payload).toMatchObject({
      from: "OneClickCredentials <auth@notify.oneclickapp.online>",
      replyTo: "support@oneclickapp.online",
    });
    expect(payload.subject).toBe("Verify Your Email Address");
    const html = await render(payload.react);
    expect(html).toMatch(/\b\d{6}\b/);
    expect(html).not.toContain("/verify-email?token=");
  });
  it("records a Resend rejection without exposing address or provider diagnostics", async () => {
    sendMock.mockResolvedValueOnce({
      data: null,
      error: { name: "validation_error", message: "Private provider diagnostic" },
    });
    const log = vi.spyOn(console, "error").mockImplementation(() => {});
    try {
      await invoke("/email-otp/send-verification-otp", "student", {
        email: "student@example.com",
        type: "sign-in",
      });
      expect(log).toHaveBeenCalledWith("Authentication email rejected", expect.objectContaining({
        type: "Your Sign-In Code",
        code: "validation_error",
      }));
      expect(JSON.stringify(log.mock.calls)).not.toMatch(/Private provider diagnostic|student@/);
    } finally {
      log.mockRestore();
    }
  });
  it.each(["student", "actor", "root"])("disables email changes for %s", async (id) => {
    const newEmail = "newmail@example.com";
    await expect(invoke("/change-email", id, { newEmail }))
      .rejects.toMatchObject({ body: { code: "CHANGE_EMAIL_DISABLED" } });
    await expect(invoke("/email-otp/request-email-change", id, { newEmail }))
      .rejects.toMatchObject({ statusCode: 400 });
    await expect(invoke("/email-otp/change-email", id, { newEmail, otp: "123456" }))
      .rejects.toMatchObject({ statusCode: 400 });
    expect(sendMock).not.toHaveBeenCalled();
    expect(store.db.user.find((u) => u.id === id)?.email).toBe(`${id}@example.com`);
  });
  it("rejects outstanding email change links", async () => {
    const token = await createEmailVerificationToken(
      process.env.BETTER_AUTH_SECRET!, "student@example.com", "newmail@example.com",
      3600, { userId: "student", requestType: "change-email-verification" },
    );
    await expect(invoke("/verify-email", "student", {}, { token })).rejects.toMatchObject(forbidden);
    expect(store.db.user.find((u) => u.id === "student")?.email).toBe("student@example.com");
    expect(sendMock).not.toHaveBeenCalled();
  });
});
