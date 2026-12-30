import sharp from "sharp";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { ourFileRouter } from "./core";

const db = vi.hoisted(() => ({
  upload: { create: vi.fn() },
  user: { findUnique: vi.fn() },
  studentProfile: { findUnique: vi.fn() },
}));
const deleteFiles = vi.hoisted(() => vi.fn());
vi.mock("uploadthing/server", async (importOriginal) => ({
  ...await importOriginal<typeof import("uploadthing/server")>(),
  UTApi: class { deleteFiles = deleteFiles; },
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
  vi.stubEnv("PROFILE_PHOTO_PROVIDER", "uploadthing");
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

it("closes the legacy upload route by default", async () => {
  vi.stubEnv("PROFILE_PHOTO_PROVIDER", undefined);
  try {
    await expect(authorize()).rejects.toMatchObject({ code: "FORBIDDEN" });
    expect(db.studentProfile.findUnique).not.toHaveBeenCalled();
  } finally {
    vi.unstubAllEnvs();
  }
});

const download = vi.fn();
beforeEach(() => {
  vi.stubGlobal("fetch", download);
  db.upload.create.mockResolvedValue({ id: "record" });
  deleteFiles.mockResolvedValue({ success: true, deletedCount: 1 });
});
afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

const url = "https://test.ufs.sh/f/photo-key";
function complete(size: number, format = "jpeg", ufsUrl = url) {
  return ourFileRouter.profileImage.onUploadComplete({
    req: new Request("http://localhost:3000/api/uploadthing"),
    metadata: { studentProfileId: "profile" },
    file: {
      name: `photo.${format}`, type: `image/${format}`, size,
      key: "photo-key", ufsUrl, url, appUrl: url, customId: null,
      fileHash: "hash", lastModified: 0,
    },
  });
}

const image = () => sharp({
  create: { width: 32, height: 32, channels: 3, background: "red" },
});

it.each(["jpeg", "png", "webp"] as const)("records a decoded %s photo", async (format) => {
  const bytes = await image().toFormat(format).toBuffer();
  download.mockResolvedValue(new Response(new Uint8Array(bytes)));
  await expect(complete(bytes.length, format)).resolves.toEqual({ url, uploadId: "record" });
  expect(download).toHaveBeenCalledWith(new URL(url), expect.objectContaining({
    redirect: "error", cache: "no-store",
  }));
  expect(db.upload.create).toHaveBeenCalledWith({
    data: expect.objectContaining({ studentProfileId: "profile", url, fileSize: bytes.length }),
  });
  expect(deleteFiles).not.toHaveBeenCalled();
});

it.each([
  ["text", () => Buffer.from("not a photo"), 0],
  ["forged header", () => Buffer.from("ffd8ff01020304", "hex"), 0],
  ["truncated JPEG", async () => (await image().jpeg().toBuffer()).subarray(0, -10), 0],
  ["mislabeled PNG", () => image().png().toBuffer(), 0],
  ["short download", () => image().jpeg().toBuffer(), 1],
  ["excess bytes", () => image().jpeg().toBuffer(), -1],
] as const)("rejects %s and removes only the new file", async (_, makeBytes, delta) => {
  const bytes = await makeBytes();
  download.mockResolvedValue(new Response(new Uint8Array(bytes)));
  await expect(complete(bytes.length + delta)).resolves.toHaveProperty("error");
  expect(db.upload.create).not.toHaveBeenCalled();
  expect(deleteFiles).toHaveBeenCalledExactlyOnceWith("photo-key");
});

it.each([
  [4 * 1024 * 1024 + 1, url],
  [512, "https://test.ufs.sh.example.org/f/photo-key"],
  [512, "https://test.ufs.sh/f/other-key"],
])("skips unsafe downloads (%i, %s)", async (size, source) => {
  await expect(complete(size, "jpeg", source)).resolves.toHaveProperty("error");
  expect(download).not.toHaveBeenCalled();
  expect(db.upload.create).not.toHaveBeenCalled();
});

it("rejects highly compressed photos over the decoded pixel limit", async () => {
  const bytes = await sharp({
    create: { width: 5001, height: 5000, channels: 3, background: "red" },
  }).png().toBuffer();
  download.mockResolvedValue(new Response(new Uint8Array(bytes)));
  await expect(complete(bytes.length, "png")).resolves.toHaveProperty("error");
  expect(db.upload.create).not.toHaveBeenCalled();
  expect(deleteFiles).toHaveBeenCalledWith("photo-key");
});

it("rejects a denied photo download without exposing provider details", async () => {
  const log = vi.spyOn(console, "error").mockImplementation(() => {});
  download.mockResolvedValue(new Response(`Denied: ${url}`, { status: 403 }));
  await expect(complete(512)).resolves.toEqual({
    error: "We couldn’t verify this photo. Try again or choose another image.",
  });
  expect(db.upload.create).not.toHaveBeenCalled();
  expect(deleteFiles).toHaveBeenCalledExactlyOnceWith("photo-key");
  expect(log.mock.calls).toEqual([["Profile photo download failed"]]);
});

it("keeps the photo unavailable even if download and deletion fail", async () => {
  const log = vi.spyOn(console, "error").mockImplementation(() => {});
  download.mockRejectedValue(new Error(`Timeout downloading ${url}`));
  deleteFiles.mockRejectedValue(new Error("Unable to delete photo-key"));
  await expect(complete(512)).resolves.toEqual({
    error: "We couldn’t verify this photo. Try again or choose another image.",
  });
  expect(db.upload.create).not.toHaveBeenCalled();
  expect(deleteFiles).toHaveBeenCalledWith("photo-key");
  expect(log.mock.calls).toEqual([
    ["Profile photo download failed"],
    ["Failed to delete unverified profile photo"],
  ]);
});

it("keeps file keys out of logs when cleanup reports zero deletions", async () => {
  const log = vi.spyOn(console, "error").mockImplementation(() => {});
  deleteFiles.mockResolvedValue({ success: true, deletedCount: 0 });
  await expect(complete(0)).resolves.toHaveProperty("error");
  expect(deleteFiles).toHaveBeenCalledWith("photo-key");
  expect(log.mock.calls).toEqual([["Failed to delete unverified profile photo"]]);
});
