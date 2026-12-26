import { beforeEach, expect, it, vi } from "vitest";
import { PATCH as markRead } from "./[id]/route";
import { PATCH as markAllRead } from "./read-all/route";
import { GET } from "./route";

const getSession = vi.hoisted(() => vi.fn());
const db = vi.hoisted(() => ({
  user: { findUnique: vi.fn() },
  studentProfile: { findUnique: vi.fn() },
  notification: {
    findMany: vi.fn(), count: vi.fn(), findFirst: vi.fn(), update: vi.fn(), updateMany: vi.fn(),
  },
}));

vi.mock("next/headers", () => ({ headers: async () => new Headers() }));
vi.mock("@/lib/auth", () => ({
  auth: { api: { getSession } },
}));
vi.mock("@/lib/prisma", () => ({ default: db }));

beforeEach(() => {
  vi.resetAllMocks();
  getSession.mockResolvedValue({ user: { id: "student" } });
  db.user.findUnique.mockResolvedValue({ role: "user", banned: false });
  db.studentProfile.findUnique.mockResolvedValue({ id: "profile" });
});

const markOne = () => markRead(new Request("http://localhost:3000/api/notifications/n1"), {
  params: Promise.resolve({ id: "n1" }),
});

const countUnread = () => GET(new Request("http://localhost/api/notifications?countOnly=1"));

it("polls the owner's unread count without loading messages", async () => {
  db.notification.count.mockResolvedValue(23);
  expect(await (await countUnread()).json()).toEqual({ unreadCount: 23 });
  expect(db.notification.count).toHaveBeenCalledWith({
    where: { studentProfileId: "profile", isRead: false },
  });
  expect(db.notification.findMany).not.toHaveBeenCalled();
});

for (const handler of [GET, countUnread, markOne, markAllRead]) {
  it(`${handler.name} rejects revoked sessions despite a cached cookie`, async () => {
    getSession.mockImplementation(async ({ query }) =>
      query?.disableCookieCache ? null : { user: { id: "student" } },
    );
    expect((await handler()).status).toBe(401);
    expect(db.studentProfile.findUnique).not.toHaveBeenCalled();
  });

  it(`${handler.name} rejects active bans before accessing notifications`, async () => {
    db.user.findUnique.mockResolvedValue({ banned: true, banExpires: null });
    expect((await handler()).status).toBe(403);
    expect(db.studentProfile.findUnique).not.toHaveBeenCalled();
  });
}

it("keeps both read operations scoped to the session owner's profile", async () => {
  db.notification.findFirst.mockResolvedValue(null);
  expect((await markOne()).status).toBe(404);
  expect(db.notification.update).not.toHaveBeenCalled();
  expect(db.notification.findFirst).toHaveBeenCalledWith({
    where: { id: "n1", studentProfileId: "profile" },
  });
  db.notification.updateMany.mockResolvedValue({ count: 2 });
  expect(await (await markAllRead()).json()).toEqual({ count: 2 });
  expect(db.notification.updateMany).toHaveBeenCalledWith({
    where: { studentProfileId: "profile", isRead: false },
    data: { isRead: true },
  });
});

it("checks the owner again when marking one notification read", async () => {
  db.notification.findFirst.mockResolvedValue({ id: "n1" });
  db.notification.update.mockResolvedValue({ id: "n1", isRead: true });
  expect((await markOne()).status).toBe(200);
  expect(db.notification.update).toHaveBeenCalledWith({
    where: { id: "n1", studentProfileId: "profile" },
    data: { isRead: true },
  });
});

it("counts older unread updates independently of the student's preview", async () => {
  const preview = Array.from({ length: 20 }, (_, id) => ({ id, isRead: true }));
  db.studentProfile.findUnique.mockResolvedValue({ id: "profile" });
  db.notification.findMany.mockResolvedValue(preview);
  db.notification.count.mockResolvedValue(1);

  expect(await (await GET()).json()).toEqual({
    notifications: preview,
    unreadCount: 1,
  });
  expect(db.notification.findMany).toHaveBeenCalledWith(
    expect.objectContaining({
      where: { studentProfileId: "profile" },
      take: 20,
    }),
  );
  expect(db.notification.count).toHaveBeenCalledWith({
    where: { studentProfileId: "profile", isRead: false },
  });
});

it("returns an empty feed for a student without a profile", async () => {
  db.studentProfile.findUnique.mockResolvedValue(null);
  expect(await (await countUnread()).json()).toEqual({ unreadCount: 0 });
  expect(db.notification.count).not.toHaveBeenCalled();
  expect(await (await GET()).json()).toEqual({
    notifications: [],
    unreadCount: 0,
  });
});
