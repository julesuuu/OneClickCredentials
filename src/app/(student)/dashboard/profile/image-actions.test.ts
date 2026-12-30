import { beforeEach, describe, expect, it, vi } from "vitest";
import prisma from "@/lib/prisma";
import { requireStudent } from "@/lib/auth-guards";
import { updateProfileImage } from "./image-actions";

const { deleteFilesMock } = vi.hoisted(() => ({
  deleteFilesMock: vi.fn(),
}));

vi.mock("uploadthing/server", () => ({
  UTApi: class {
    deleteFiles = deleteFilesMock;
  },
}));

vi.mock("@/lib/prisma", () => ({
  default: {
    user: { findUnique: vi.fn() },
    upload: { findFirst: vi.fn(), delete: vi.fn() },
    $transaction: vi.fn(),
  },
}));

vi.mock("@/lib/auth-guards", () => ({
  requireStudent: vi.fn(),
  isAuthError: (error: Error) => error.message === "Unauthorized",
  logAndRethrowAuthError: (_message: string, error: Error) => { throw error; },
}));

const sessionMock = requireStudent as unknown as ReturnType<typeof vi.fn>;
const userFindUniqueMock = prisma.user.findUnique as unknown as ReturnType<
  typeof vi.fn
>;
const uploadFindFirstMock = prisma.upload.findFirst as unknown as ReturnType<
  typeof vi.fn
>;
const transactionMock = prisma.$transaction as unknown as ReturnType<
  typeof vi.fn
>;

function makeTransaction() {
  return {
    user: { updateMany: vi.fn().mockResolvedValue({ count: 1 }) },
    upload: { update: vi.fn() },
  };
}

beforeEach(() => {
  vi.stubEnv("PROFILE_PHOTO_PROVIDER", "uploadthing");
  vi.resetAllMocks();
  deleteFilesMock.mockResolvedValue({ success: true, deletedCount: 1 });
  sessionMock.mockResolvedValue({
    user: { id: "user_1", email: "student@example.com", role: "user" },
    session: { impersonatedBy: null },
  });
});

describe("updateProfileImage", () => {
  it("rejects unauthenticated requests", async () => {
    sessionMock.mockRejectedValue(new Error("Unauthorized"));

    await expect(
      updateProfileImage("https://abc.ufs.sh/f/key_1"),
    ).resolves.toEqual({ success: false, error: "Unauthorized" });

    expect(userFindUniqueMock).not.toHaveBeenCalled();
    expect(transactionMock).not.toHaveBeenCalled();
  });

  it("rejects a URL the student did not upload", async () => {
    userFindUniqueMock.mockResolvedValue({
      image: null,
      studentProfile: { id: "sp_1" },
    });
    uploadFindFirstMock.mockResolvedValue(null);

    await expect(
      updateProfileImage("https://abc.ufs.sh/f/someone_else"),
    ).resolves.toEqual({
      success: false,
      error: "Upload a photo from this page.",
    });

    expect(uploadFindFirstMock).toHaveBeenCalledWith({
      where: {
        url: "https://abc.ufs.sh/f/someone_else",
        studentProfileId: "sp_1",
        category: "profileImage",
        fileType: { in: ["image/jpeg", "image/png", "image/webp"] },
        fileSize: { gt: 0, lte: 4 * 1024 * 1024 },
      },
      select: { id: true },
    });
    expect(transactionMock).not.toHaveBeenCalled();
    expect(deleteFilesMock).not.toHaveBeenCalled();
  });

  it("saves an owned upload and removes the previous photo", async () => {
    userFindUniqueMock.mockResolvedValue({
      image: "https://abc.ufs.sh/f/old_key",
      studentProfile: { id: "sp_1" },
    });
    uploadFindFirstMock
      .mockResolvedValueOnce({ id: "upload_new" })
      .mockResolvedValueOnce({ id: "upload_old", fileKey: "old_key" });
    const tx = makeTransaction();
    transactionMock.mockImplementation(
      async (callback: (client: typeof tx) => Promise<unknown>) => callback(tx),
    );

    await expect(
      updateProfileImage("https://abc.ufs.sh/f/new_key"),
    ).resolves.toEqual({ success: true });

    expect(tx.user.updateMany).toHaveBeenCalledWith({
      where: { id: "user_1", image: "https://abc.ufs.sh/f/old_key" },
      data: { image: "https://abc.ufs.sh/f/new_key" },
    });
    expect(tx.upload.update).toHaveBeenCalledWith({
      where: { id: "upload_old" },
      data: { category: "profileCleanup" },
    });
    expect(deleteFilesMock).toHaveBeenCalledWith("old_key");
    expect(prisma.upload.delete).toHaveBeenCalledAfter(deleteFilesMock);
  });

  it.each(["throw", "zero", "failed"])("retains the cleanup record on %s", async (failure) => {
    const log = vi.spyOn(console, "error").mockImplementation(() => {});
    userFindUniqueMock.mockResolvedValue({
      image: "https://abc.ufs.sh/f/old_key",
      studentProfile: { id: "sp_1" },
    });
    uploadFindFirstMock
      .mockResolvedValueOnce({ id: "upload_new" })
      .mockResolvedValueOnce({ id: "upload_old", fileKey: "old_key" });
    const tx = makeTransaction();
    transactionMock.mockImplementationOnce((callback) => callback(tx));
    if (failure === "throw") deleteFilesMock.mockRejectedValueOnce(new Error("Failed old_key"));
    else deleteFilesMock.mockResolvedValueOnce({ success: failure === "zero", deletedCount: 0 });
    try {
      await expect(updateProfileImage("https://abc.ufs.sh/f/new_key")).resolves.toEqual({
        success: true,
      });
      expect(deleteFilesMock).toHaveBeenCalledWith("old_key");
      expect(tx.upload.update).toHaveBeenCalledBefore(deleteFilesMock);
      expect(prisma.upload.delete).not.toHaveBeenCalled();
      expect(log.mock.calls).toEqual([["Failed to delete previous profile image"]]);
    } finally {
      log.mockRestore();
    }
  });

  it("saves the first photo without deleting anything", async () => {
    userFindUniqueMock.mockResolvedValue({
      image: null,
      studentProfile: { id: "sp_1" },
    });
    uploadFindFirstMock.mockResolvedValueOnce({ id: "upload_new" });
    const tx = makeTransaction();
    transactionMock.mockImplementation(
      async (callback: (client: typeof tx) => Promise<unknown>) => callback(tx),
    );

    await expect(
      updateProfileImage("https://abc.ufs.sh/f/new_key"),
    ).resolves.toEqual({ success: true });

    expect(tx.user.updateMany).toHaveBeenCalled();
    expect(tx.upload.update).not.toHaveBeenCalled();
    expect(deleteFilesMock).not.toHaveBeenCalled();
  });
});
