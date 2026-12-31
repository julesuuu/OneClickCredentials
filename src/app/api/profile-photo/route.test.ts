import { Writable } from "node:stream";
import sharp from "sharp";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { IncompleteStudentProfileError } from "@/lib/auth-guards";
import { PRIVATE_PHOTO_PATH, PROFILE_PHOTO_BYTES } from "@/lib/profile-photo";
import { GET, POST } from "./route";

const mocks = vi.hoisted(() => ({
  student: vi.fn(), complete: vi.fn(), upload: vi.fn(), destroy: vi.fn(), url: vi.fn(),
  find: vi.fn(), create: vi.fn(), remove: vi.fn(), update: vi.fn(), save: vi.fn(),
  transaction: vi.fn(), fetch: vi.fn(),
}));
vi.mock("@/lib/auth-guards", () => ({
  requireStudent: mocks.student,
  requireCompleteStudentProfile: mocks.complete,
  isAuthError: (error: unknown) => error === "unauthorized",
  IncompleteStudentProfileError: class extends Error {},
}));
vi.mock("@/lib/prisma", () => ({
  default: {
    upload: { findFirst: mocks.find, create: mocks.create, delete: mocks.remove },
    $transaction: mocks.transaction,
  },
}));
vi.mock("cloudinary", () => ({
  v2: { uploader: { upload_stream: mocks.upload, destroy: mocks.destroy }, url: mocks.url },
}));

const origin = "https://student.example";
const id = "21d4b651-189e-4d2c-8442-c670291c7702";
const key = `occ-profiles/${id}`;
const image = PRIVATE_PHOTO_PATH + id;
const student = { user: { id: "owner", image } };
const read = () => GET(new Request(origin + image));
const write = (bytes: Uint8Array, type = "image/png", from = origin) =>
  POST(new Request(`${origin}/api/profile-photo`, {
    method: "POST", headers: { origin: from, "content-type": type }, body: new Uint8Array(bytes),
  }));
const fixture = () => sharp({
  create: { width: 600, height: 200, channels: 3, background: "blue" },
});

beforeEach(() => {
  vi.resetAllMocks();
  vi.stubEnv("NEXT_PUBLIC_BASE_URL", origin);
  vi.stubEnv("PROFILE_PHOTO_PROVIDER", undefined);
  vi.stubEnv("VERCEL_ENV", "preview");
  vi.stubEnv("CLOUDINARY_ENVIRONMENT", "preview");
  vi.stubEnv("CLOUDINARY_URL", "cloudinary://fake:secret@fixture");
  vi.stubGlobal("fetch", mocks.fetch);
  vi.spyOn(console, "error").mockImplementation(() => {});
  mocks.student.mockResolvedValue(student);
  mocks.complete.mockResolvedValue({ session: student, profile: { id: "profile" } });
  mocks.save.mockResolvedValue({ count: 1 });
  mocks.transaction.mockImplementation((fn) => fn({
    user: { updateMany: mocks.save }, upload: { update: mocks.update },
  }));
  mocks.destroy.mockResolvedValue({ result: "ok" });
  mocks.upload.mockImplementation((options, callback) => ({
    on: vi.fn(),
    end(bytes: Buffer) {
      callback(null, { ...options, bytes: bytes.length, format: "webp" });
    },
  }));
});

afterEach(() => {
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
  vi.restoreAllMocks();
});

it("requires a fresh student session for reads and writes", async () => {
  mocks.student.mockRejectedValue("unauthorized");
  mocks.complete.mockRejectedValue("unauthorized");
  expect((await read()).status).toBe(401);
  expect((await write(new Uint8Array(1))).status).toBe(401);
  expect(mocks.find).not.toHaveBeenCalled();
  expect(mocks.upload).not.toHaveBeenCalled();
});

it("rejects uploads from incomplete profiles before processing the image", async () => {
  mocks.complete.mockRejectedValue(new IncompleteStudentProfileError());
  expect((await write(new Uint8Array(1))).status).toBe(403);
  expect(mocks.create).not.toHaveBeenCalled();
  expect(mocks.upload).not.toHaveBeenCalled();
});

it("does not sign inactive, stale or other students' photo references", async () => {
  mocks.find.mockResolvedValue(null);
  const response = await read();
  expect(response.status).toBe(404);
  expect(response.headers.get("cache-control")).toContain("no-store");
  expect(mocks.find).toHaveBeenCalledWith(expect.objectContaining({
    where: {
      id, url: image, fileKey: key, fileType: "image/webp", category: "cloudinaryProfile",
      studentProfile: { userId: "owner", isProfileComplete: true, user: { image } },
    },
  }));
  expect(mocks.url).not.toHaveBeenCalled();
  expect(mocks.fetch).not.toHaveBeenCalled();
});

it("streams only the current authenticated asset, without caching or redirecting", async () => {
  vi.stubEnv("PROFILE_PHOTO_PROVIDER", "disabled");
  const bytes = await fixture().webp().toBuffer();
  mocks.find.mockResolvedValue({ fileSize: bytes.length });
  mocks.url.mockReturnValue("https://res.cloudinary.com/fixture/signed");
  mocks.fetch.mockResolvedValue(new Response(new Uint8Array(bytes), {
    headers: { "Content-Type": "image/webp" },
  }));
  const response = await read();
  expect(mocks.url).toHaveBeenCalledWith(key, expect.objectContaining({
    type: "authenticated", secure: true, sign_url: true, format: "webp",
    signature_algorithm: "sha256", long_url_signature: false,
  }));
  expect(mocks.fetch).toHaveBeenCalledWith("https://res.cloudinary.com/fixture/signed",
    expect.objectContaining({ cache: "no-store", redirect: "error" }));
  expect(response.status).toBe(200);
  expect(response.headers.get("cache-control")).toContain("private, no-store");
  expect(response.headers.get("location")).toBeNull();
  expect(response.headers.get("content-type")).toBe("image/webp");
  expect(Buffer.from(await response.arrayBuffer())).toEqual(bytes);
});

it.each(["disabled", "retired", ""])("blocks uploads for the setting %j", async (setting) => {
  vi.stubEnv("PROFILE_PHOTO_PROVIDER", setting);
  expect((await write(new Uint8Array(1))).status).toBe(503);
  expect(mocks.complete).not.toHaveBeenCalled();
  expect(mocks.create).not.toHaveBeenCalled();
  expect(mocks.upload).not.toHaveBeenCalled();
});

it("does not serve mismatched bytes", async () => {
  mocks.find.mockResolvedValue({ fileSize: 12 });
  mocks.fetch.mockResolvedValue(new Response("not an image", {
    headers: { "Content-Type": "image/webp" },
  }));
  expect((await read()).status).toBe(404);
});

it("fails closed on wrong origin, missing credentials and shared environment settings", async () => {
  const bytes = await fixture().png().toBuffer();
  expect((await write(bytes, "image/png", "https://other.example")).status).toBe(403);
  vi.stubEnv("CLOUDINARY_ENVIRONMENT", "production");
  expect((await write(bytes)).status).toBe(503);
  vi.stubEnv("CLOUDINARY_ENVIRONMENT", "preview");
  vi.stubEnv("CLOUDINARY_URL", "");
  expect((await write(bytes)).status).toBe(503);
  expect(mocks.create).not.toHaveBeenCalled();
  expect(mocks.upload).not.toHaveBeenCalled();
});

it("rejects unsupported, oversized, mislabeled and oversized decoded images before upload", async () => {
  const png = await fixture().png().toBuffer();
  expect((await write(png, "image/svg+xml")).status).toBe(415);
  expect((await write(png, "image/jpeg")).status).toBe(400);
  expect((await write(new Uint8Array(PROFILE_PHOTO_BYTES + 1))).status).toBe(400);
  const huge = await sharp({
    create: { width: 5001, height: 5000, channels: 3, background: "red" },
  }).png().toBuffer();
  expect((await write(huge)).status).toBe(400);
  expect(mocks.create).not.toHaveBeenCalled();
  expect(mocks.upload).not.toHaveBeenCalled();
});

it("rejects forged and truncated JPEG files before creating an upload", async () => {
  const jpeg = await fixture().jpeg().toBuffer();
  for (const bytes of [Buffer.from("ffd8ff01020304", "hex"), jpeg.subarray(0, -10)]) {
    expect((await write(bytes, "image/jpeg")).status).toBe(400);
  }
  expect(mocks.create).not.toHaveBeenCalled();
  expect(mocks.upload).not.toHaveBeenCalled();
});

it("publishes a unique, resized, metadata-free avatar before cleaning up the old asset", async () => {
  const response = await write(await fixture().withMetadata().jpeg().toBuffer(), "image/jpeg");
  expect(response.status).toBe(204);
  const { data } = mocks.create.mock.calls[0][0];
  expect(data).toMatchObject({
    studentProfileId: "profile", fileType: "image/webp", category: "cloudinaryPending",
    fileKey: `occ-profiles/${data.id}`, url: PRIVATE_PHOTO_PATH + data.id,
  });
  expect(mocks.upload.mock.calls[0][0]).toMatchObject({
    type: "authenticated", overwrite: false, public_id: data.fileKey, asset_folder: "occ-profiles",
  });
  expect(mocks.save.mock.calls[0][0]).toMatchObject({
    where: { image, id: "owner" }, data: { image: data.url },
  });
  expect(mocks.update.mock.calls[0][0].data.category).toBe("cloudinaryProfile");
  expect(mocks.update.mock.calls[1][0]).toMatchObject({
    where: { id, url: image, studentProfileId: "profile" }, data: { category: "cloudinaryCleanup" },
  });
  expect(mocks.destroy).toHaveBeenCalledWith(key, {
    type: "authenticated", resource_type: "image", invalidate: true,
  });
  expect(mocks.remove).toHaveBeenCalledAfter(mocks.destroy);
});

it("replaces an external photo without fetching or deleting the old file", async () => {
  vi.stubEnv("PROFILE_PHOTO_PROVIDER", "cloudinary");
  const previous = "https://photos.example/old.jpg";
  mocks.complete.mockResolvedValue({
    session: { user: { id: "owner", image: previous } },
    profile: { id: "profile" },
  });
  expect((await write(await fixture().webp().toBuffer(), "image/webp")).status).toBe(204);
  expect(mocks.save.mock.calls[0][0]).toMatchObject({
    where: { image: previous, id: "owner" },
    data: { image: mocks.create.mock.calls[0][0].data.url },
  });
  expect(mocks.update).toHaveBeenCalledTimes(1);
  expect(mocks.fetch).not.toHaveBeenCalled();
  expect(mocks.destroy).not.toHaveBeenCalled();
  expect(mocks.remove).not.toHaveBeenCalled();
});

it("discards only the losing upload after a concurrent replacement", async () => {
  mocks.save.mockResolvedValue({ count: 0 });
  expect((await write(await fixture().png().toBuffer())).status).toBe(409);
  const created = mocks.create.mock.calls[0][0].data;
  expect(mocks.destroy).toHaveBeenCalledExactlyOnceWith(created.fileKey, expect.anything());
  expect(created.fileKey).not.toBe(key);
});

it("retains a reconciliation record if cleanup is unconfirmed", async () => {
  mocks.destroy.mockResolvedValue({ result: "not found" });
  expect((await write(await fixture().png().toBuffer())).status).toBe(204);
  expect(mocks.remove).not.toHaveBeenCalled();
  expect(vi.mocked(console.error).mock.calls).toEqual([["Failed to delete inactive profile photo"]]);
});

it("retains pending metadata on ambiguous commit without logging provider details", async () => {
  mocks.transaction.mockRejectedValue(new Error("sensitive data"));
  expect((await write(await fixture().png().toBuffer())).status).toBe(503);
  expect(mocks.destroy).not.toHaveBeenCalled();
  expect(mocks.remove).not.toHaveBeenCalled();
  expect(vi.mocked(console.error).mock.calls).toEqual([["Profile photo operation failed"]]);
});

it.each(["setup", "stream", "callback"])(
  "keeps Cloudinary %s failures out of the response and application logs",
  async (stage) => {
    const error = new Error("Upload failed: https://example.invalid/photo?token=private-test");
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
    const log = vi.spyOn(console, "log").mockImplementation(() => {});
    mocks.upload.mockImplementationOnce((_options, callback) => {
      if (stage === "setup") throw error;
      return new Writable({
        write(_chunk, _encoding, done) {
          if (stage === "stream") return done(error);
          callback(error);
          done();
        },
      });
    });

    const response = await write(await fixture().png().toBuffer());
    expect(mocks.upload).toHaveBeenCalledOnce();
    expect(response.status).toBe(503);
    expect(response.headers.get("cache-control")).toContain("private, no-store");
    expect(response.headers.get("location")).toBeNull();
    expect(await response.text()).toBe("");
    expect(vi.mocked(console.error).mock.calls).toEqual([["Profile photo operation failed"]]);
    expect(warn).not.toHaveBeenCalled();
    expect(log).not.toHaveBeenCalled();
  },
);
