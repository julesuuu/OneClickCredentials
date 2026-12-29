import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { disablePush, enablePush, pushStatus } from "./push";

const student = vi.hoisted(() => vi.fn());
const subscriptions = vi.hoisted(() => ({
  create: vi.fn(), deleteMany: vi.fn(), findFirst: vi.fn(),
}));
vi.mock("@/lib/auth-guards", () => ({ requireStudent: student }));
vi.mock("@/lib/prisma", () => ({
  default: { pushSubscription: subscriptions, $transaction: vi.fn() },
}));

const endpoint = "https://web.push.apple.com/test";
const keys = {
  auth: Buffer.alloc(16).toString("base64url"),
  p256dh: Buffer.alloc(65, 4).toString("base64url"),
};

beforeEach(() => {
  vi.resetAllMocks();
  vi.stubEnv("VAPID_PUBLIC_KEY", "public");
  vi.stubEnv("VAPID_PRIVATE_KEY", "private");
  vi.stubEnv("VAPID_SUBJECT", "mailto:admin@example.com");
  student.mockResolvedValue({ session: { id: "current" } });
});
afterEach(() => vi.unstubAllEnvs());

it("registers only for the authenticated student session", async () => {
  await enablePush({ endpoint, keys });
  expect(subscriptions.create).toHaveBeenCalledWith({
    data: { endpoint, ...keys, sessionId: "current" },
  });
  subscriptions.findFirst.mockResolvedValue({ id: "one" });
  expect(await pushStatus(endpoint)).toEqual({ enabled: true, publicKey: "public" });
  expect(subscriptions.findFirst).toHaveBeenCalledWith(expect.objectContaining({
    where: { endpoint, sessionId: "current" },
  }));
  await disablePush(endpoint);
  expect(subscriptions.deleteMany).toHaveBeenLastCalledWith({
    where: { endpoint, sessionId: "current" },
  });
});

it("rejects impersonated sessions before changing subscriptions", async () => {
  student.mockResolvedValue({ session: { id: "other", impersonatedBy: "staff" } });
  await expect(enablePush({ endpoint, keys })).rejects.toThrow();
  await expect(disablePush(endpoint)).rejects.toThrow();
  expect(subscriptions.deleteMany).not.toHaveBeenCalled();
  expect(subscriptions.create).not.toHaveBeenCalled();
});

it("does not register when disabled or when the endpoint is invalid", async () => {
  await expect(enablePush({ endpoint: "https://localhost/test", keys })).rejects.toThrow();
  vi.stubEnv("VAPID_PRIVATE_KEY", "");
  expect(await pushStatus()).toBeNull();
  await expect(enablePush({ endpoint, keys })).rejects.toThrow();
  expect(subscriptions.create).not.toHaveBeenCalled();
});
