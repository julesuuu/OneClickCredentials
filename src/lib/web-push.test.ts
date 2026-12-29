import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { deliverPush, schedulePush, validSubscription } from "./web-push";

const db = vi.hoisted(() => ({
  notification: { findUnique: vi.fn() },
  pushSubscription: { findMany: vi.fn(), deleteMany: vi.fn() },
}));
const send = vi.hoisted(() => vi.fn());
const after = vi.hoisted(() => vi.fn());
vi.mock("next/server", () => ({ after }));
vi.mock("./prisma", () => ({ default: db }));
vi.mock("web-push", () => ({ sendNotification: send }));

const endpoint = "https://fcm.googleapis.com/fcm/send/example";
const keys = {
  auth: Buffer.alloc(16).toString("base64url"),
  p256dh: Buffer.alloc(65, 4).toString("base64url"),
};
const config = { publicKey: "public", privateKey: "private", subject: "mailto:a@example.org" };

it("limits subscriptions to supported push services and browser keys", () => {
  for (const host of ["fcm.googleapis.com", "updates.push.services.mozilla.com",
    "web.push.apple.com", "wns2-bl2p.notify.windows.com"]) {
    expect(validSubscription({ endpoint: `https://${host}/send/test`, keys })).toBe(true);
  }
  for (const url of ["https://localhost/x", "https://fcm.googleapis.com.example.org/x",
    "http://fcm.googleapis.com/x", "https://web.push.apple.com:8123/x",
    "https://web.push.apple.com@localhost/x"]) {
    expect(validSubscription({ endpoint: url, keys })).toBe(false);
  }
  expect(validSubscription({ endpoint, keys: {} })).toBe(false);
  expect(validSubscription(null)).toBe(false);
});

beforeEach(() => {
  vi.resetAllMocks();
  send.mockResolvedValue({ statusCode: 201 });
  db.notification.findUnique.mockResolvedValue({
    type: "READY", studentProfile: { userId: "u" }, message: "private",
  });
  db.pushSubscription.findMany.mockResolvedValue([{ id: "id", endpoint, ...keys }]);
});

afterEach(() => vi.unstubAllEnvs());

it("sends to active sessions only after the response, with no configuration fallback", async () => {
  vi.stubEnv("VAPID_PRIVATE_KEY", "");
  schedulePush({ id: "off" });
  expect(after).not.toHaveBeenCalled();
  vi.stubEnv("VAPID_PRIVATE_KEY", config.privateKey);
  vi.stubEnv("VAPID_PUBLIC_KEY", config.publicKey);
  vi.stubEnv("VAPID_SUBJECT", config.subject);
  schedulePush({ id: "on" });
  expect(db.notification.findUnique).not.toHaveBeenCalled();
  await after.mock.calls[0][0]();
  expect(db.pushSubscription.findMany).toHaveBeenCalledWith({
    where: expect.objectContaining({
      session: { userId: "u", expiresAt: { gt: expect.any(Date) }, impersonatedBy: null },
    }),
  });
  expect(send).toHaveBeenCalledOnce();
});

it("skips rolled-back notifications", async () => {
  db.notification.findUnique.mockResolvedValue(null);
  await deliverPush("id", config);
  expect(send).not.toHaveBeenCalled();
});

it.each([404, 410, 503])("handles delivery status %i per device", async (statusCode) => {
  send.mockRejectedValueOnce({ statusCode });
  await deliverPush("id", config);
  expect(send.mock.calls[0][1]).toContain("ready for pickup");
  expect(send.mock.calls[0][1]).not.toContain("private");
  expect(db.pushSubscription.deleteMany).toHaveBeenCalledTimes(statusCode === 503 ? 0 : 1);
});
