import { beforeEach, expect, it, vi } from "vitest";
import { ourFileRouter } from "./core";

const db = vi.hoisted(() => ({
  user: { findUnique: vi.fn() },
  studentProfile: { findUnique: vi.fn() },
}));
const getSession = vi.hoisted(() => vi.fn());
vi.mock("@/lib/prisma", () => ({ default: db }));
vi.mock("@/lib/auth", () => ({ auth: { api: { getSession } } }));
vi.mock("next/headers", () => ({ headers: async () => new Headers() }));

const photo = { name: "photo.jpg", type: "image/jpeg", size: 512 };
const authorize = (files = [photo]) => ourFileRouter.profileImage.middleware({
  req: new Request("http://localhost:3000/api/uploadthing"),
  files,
  input: undefined,
});

it("only advertises JPEG, PNG and WebP", () => {
  expect(Object.keys(ourFileRouter.profileImage.routerConfig).sort()).toEqual([
    "image/jpeg", "image/png", "image/webp",
  ]);
});

it.each([
  { files: [] },
  { files: [photo, { ...photo, name: "other.png", type: "image/png" }] },
  { files: [{ ...photo, name: "image.svg", type: "image/svg+xml" }] },
  { files: [{ ...photo, name: "image.svg" }] },
  { files: [{ ...photo, size: 0 }] },
  { files: [{ ...photo, size: 4 * 1024 * 1024 + 1 }] },
])("rejects invalid upload metadata: $files", async ({ files }) => {
  await expect(authorize(files)).rejects.toMatchObject({ code: "BAD_REQUEST" });
  expect(db.studentProfile.findUnique).not.toHaveBeenCalled();
});

beforeEach(() => {
  vi.resetAllMocks();
  getSession.mockResolvedValue({ user: { id: "student" } });
  db.user.findUnique.mockResolvedValue({ role: "user", banned: false });
  db.studentProfile.findUnique.mockResolvedValue({ id: "profile" });
});

it("rejects a revoked session before looking up the upload owner", async () => {
  getSession.mockImplementation(async ({ query }) =>
    query?.disableCookieCache ? null : { user: { id: "student" } },
  );
  await expect(authorize()).rejects.toMatchObject({ code: "FORBIDDEN", message: "Unauthorized" });
  expect(db.studentProfile.findUnique).not.toHaveBeenCalled();
});

it("rejects a banned upload owner", async () => {
  db.user.findUnique.mockResolvedValue({ banned: true });
  await expect(authorize()).rejects.toMatchObject({ code: "FORBIDDEN" });
  expect(db.studentProfile.findUnique).not.toHaveBeenCalled();
});

it("binds the upload to the authenticated user's profile", async () => {
  await expect(authorize()).resolves.toEqual({ studentProfileId: "profile" });
  expect(db.studentProfile.findUnique).toHaveBeenCalledWith({
    where: { userId: "student" }, select: { id: true },
  });
});
