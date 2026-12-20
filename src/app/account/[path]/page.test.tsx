import { beforeEach, describe, expect, it, vi } from "vitest";

const redirectMock = vi.hoisted(() =>
  vi.fn((url: string) => {
    throw new Error(`NEXT_REDIRECT:${url}`);
  }),
);
const freshSessionMock = vi.hoisted(() => vi.fn());

vi.mock("next/navigation", () => ({ redirect: redirectMock }));
vi.mock("@/lib/auth-guards", () => ({
  requireFreshSession: freshSessionMock,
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

  it("does not redirect admins", async () => {
    freshSessionMock.mockResolvedValue({ user: { role: "admin" } });
    const result = await AccountPage({
      params: Promise.resolve({ path: "settings" }),
    });
    expect(result).not.toBeNull();
    expect(redirectMock).not.toHaveBeenCalledWith("/dashboard/profile");
  });
});
