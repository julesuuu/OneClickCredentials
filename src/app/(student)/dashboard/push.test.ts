import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { disablePush, enablePush, pushStatus, sendTestPush } from "./push";

const student = vi.hoisted(() => vi.fn());
const claim = vi.hoisted(() => vi.fn());
const send = vi.hoisted(() => vi.fn());
vi.mock("web-push", () => ({ sendNotification: send }));
const subscriptions = vi.hoisted(() => ({
  create: vi.fn(), deleteMany: vi.fn(), findFirst: vi.fn(),
}));
vi.mock("@/lib/auth-guards", () => ({ requireStudent: student }));
vi.mock("@/lib/prisma", () => ({
  default: { pushSubscription: subscriptions, $transaction: vi.fn(), $executeRaw: claim },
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
  claim.mockResolvedValue(1);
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
  await expect(sendTestPush(endpoint)).rejects.toThrow();
  expect(subscriptions.deleteMany).not.toHaveBeenCalled();
  expect(subscriptions.create).not.toHaveBeenCalled();
});

it("sends one fixed test only to the current registered device", async () => {
  subscriptions.findFirst.mockResolvedValue({ id: "one", endpoint, ...keys });
  send.mockResolvedValue({ statusCode: 201, body: "private" });
  const log = vi.spyOn(console, "info").mockImplementation(() => {});
  try {
    expect(await sendTestPush(endpoint)).toEqual({ outcome: "accepted", status: 201 });
    expect(subscriptions.findFirst).toHaveBeenCalledWith({
      where: { sessionId: "current", endpoint },
    });
    expect(send).toHaveBeenCalledExactlyOnceWith(
      { endpoint, keys }, "Test notification from OneClickCredentials.",
      expect.objectContaining({ TTL: 60 }),
    );
    expect(JSON.stringify(log.mock.calls)).toContain("accepted");
    expect(JSON.stringify(log.mock.calls)).not.toContain(endpoint);
    expect(JSON.stringify(log.mock.calls)).not.toContain("private");
  } finally {
    log.mockRestore();
  }
});

it("skips missing or throttled devices", async () => {
  expect(await sendTestPush(endpoint)).toEqual({ outcome: "missing" });
  subscriptions.findFirst.mockResolvedValue({ id: "one", endpoint, ...keys });
  claim.mockResolvedValue(0);
  expect(await sendTestPush(endpoint)).toEqual({ outcome: "limited" });
  expect(send).not.toHaveBeenCalled();
});

it.each([[410, "expired"], [403, "rejected"], [503, "rejected"]])(
  "returns a safe result for provider response %i", async (statusCode, outcome) => {
    subscriptions.findFirst.mockResolvedValue({ id: "one", endpoint, ...keys });
    send.mockRejectedValue({ statusCode, body: "private" });
    expect(await sendTestPush(endpoint)).toEqual({ outcome, status: statusCode });
    expect(subscriptions.deleteMany).toHaveBeenCalledTimes(statusCode === 410 ? 1 : 0);
  },
);

it("does not register when disabled or when the endpoint is invalid", async () => {
  await expect(enablePush({ endpoint: "https://localhost/test", keys })).rejects.toThrow();
  vi.stubEnv("VAPID_PRIVATE_KEY", "");
  expect(await pushStatus()).toBeNull();
  await expect(enablePush({ endpoint, keys })).rejects.toThrow();
  expect(subscriptions.create).not.toHaveBeenCalled();
});
