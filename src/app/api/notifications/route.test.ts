import { expect, it, vi } from "vitest";
import { GET } from "./route";

const db = vi.hoisted(() => ({
  studentProfile: { findUnique: vi.fn() },
  notification: { findMany: vi.fn(), count: vi.fn() },
}));

vi.mock("next/headers", () => ({ headers: async () => new Headers() }));
vi.mock("@/lib/auth", () => ({
  auth: { api: { getSession: async () => ({ user: { id: "student" } }) } },
}));
vi.mock("@/lib/prisma", () => ({ default: db }));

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
  expect(await (await GET()).json()).toEqual({
    notifications: [],
    unreadCount: 0,
  });
});
