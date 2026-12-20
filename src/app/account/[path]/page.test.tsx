import { beforeEach, describe, expect, it, vi } from "vitest";

const redirectMock = vi.hoisted(() =>
  vi.fn((url: string) => {
    throw new Error(`NEXT_REDIRECT:${url}`);
  }),
);
const freshSessionMock = vi.hoisted(() => vi.fn());
const isAuthErrorMock = vi.hoisted(() => vi.fn());
const resolveDestinationMock = vi.hoisted(() => vi.fn());
const logAndRethrowMock = vi.hoisted(() => vi.fn());

vi.mock("next/navigation", () => ({ redirect: redirectMock }));
vi.mock("@/lib/auth-guards", () => ({
  requireFreshSession: freshSessionMock,
  isAuthError: isAuthErrorMock,
  resolveAuthDestination: resolveDestinationMock,
  logAndRethrowAuthError: logAndRethrowMock,
}));
vi.mock("@daveyplate/better-auth-ui", () => ({
  AccountView: () => null,
}));
vi.mock("@daveyplate/better-auth-ui/server", () => ({
  accountViewPaths: { SETTINGS: "settings", SECURITY: "security" },
}));

import AccountPage from "./page";

beforeEach(() => {
  redirectMock.mockClear();
  freshSessionMock.mockReset();
  isAuthErrorMock.mockReset();
  isAuthErrorMock.mockReturnValue(false);
  resolveDestinationMock.mockReset();
  resolveDestinationMock.mockResolvedValue("/auth/sign-in");
  logAndRethrowMock.mockReset();
  logAndRethrowMock.mockImplementation((_message: string, error: unknown) => {
    throw error;
  });
});

describe("AccountPage student redirect", () => {
  it("redirects students from settings to profile", async () => {
    freshSessionMock.mockResolvedValue({ user: { role: "user" } });
    await expect(
      AccountPage({ params: Promise.resolve({ path: "settings" }) }),
    ).rejects.toThrow("NEXT_REDIRECT:/dashboard/profile");
  });

  it("redirects students from security to dashboard security", async () => {
    freshSessionMock.mockResolvedValue({ user: { role: "user" } });
    await expect(
      AccountPage({ params: Promise.resolve({ path: "security" }) }),
    ).rejects.toThrow("NEXT_REDIRECT:/dashboard/security");
  });

  it("redirects banned students to sign-in instead of rendering the account page", async () => {
    freshSessionMock.mockRejectedValue(new Error("Forbidden"));
    isAuthErrorMock.mockReturnValue(true);

    await expect(
      AccountPage({ params: Promise.resolve({ path: "security" }) }),
    ).rejects.toThrow("NEXT_REDIRECT:/auth/sign-in");
  });

  it("rethrows infrastructure errors instead of rendering or redirecting", async () => {
    freshSessionMock.mockRejectedValue(new Error("db down"));

    await expect(
      AccountPage({ params: Promise.resolve({ path: "settings" }) }),
    ).rejects.toThrow("db down");
    expect(redirectMock).not.toHaveBeenCalled();
  });

  it("does not redirect admins", async () => {
    freshSessionMock.mockResolvedValue({ user: { role: "admin" } });
    const result = await AccountPage({
      params: Promise.resolve({ path: "settings" }),
    });
    expect(result).not.toBeNull();
    expect(redirectMock).not.toHaveBeenCalledWith("/dashboard/profile");
  });
});
