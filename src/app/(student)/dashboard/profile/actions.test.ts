import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { requireStudent } from "@/lib/auth-guards";
import { getProfile, updateProfile } from "./actions";

const {
  profileRead, userRead, profileWriteMock, userUpdateMock, transactionMock,
} = vi.hoisted(() => ({
  profileRead: vi.fn(),
  userRead: vi.fn(),
  profileWriteMock: vi.fn(async () => ({})),
  userUpdateMock: vi.fn(async () => ({})),
  transactionMock: vi.fn(),
}));

vi.mock("@/lib/prisma", () => ({
  default: {
    studentProfile: { findUnique: profileRead, update: profileWriteMock },
    user: { findUnique: userRead, update: userUpdateMock },
    $transaction: transactionMock,
  },
}));

vi.mock("@/lib/auth-guards", () => ({
  requireStudent: vi.fn(),
  isAuthError: (error: Error) => error.name === "UnauthorizedError",
  logAndRethrowAuthError: (_message: string, error: Error) => { throw error; },
}));

const sessionMock = requireStudent as unknown as ReturnType<typeof vi.fn>;

afterEach(() => vi.unstubAllEnvs());

it("asks for sign-in only when the profile guard reports an auth failure", async () => {
  sessionMock.mockRejectedValueOnce(Object.assign(new Error(), { name: "UnauthorizedError" }));
  await expect(getProfile()).resolves.toEqual({ status: "unauthorized" });
  expect(profileRead).not.toHaveBeenCalled();
  expect(userRead).not.toHaveBeenCalled();
});

it("loads the profile and photo for the current student on each read", async () => {
  for (const id of ["student-a", "student-b"]) {
    const image = `/api/profile-photo?id=${id}`;
    sessionMock.mockResolvedValueOnce({ user: { id, email: `${id}@example.test` } });
    profileRead.mockResolvedValueOnce({ isProfileComplete: true, birthDate: new Date(0) });
    userRead.mockResolvedValueOnce({ image });

    await expect(getProfile()).resolves.toMatchObject({ status: "ok", data: { image } });
    expect(profileRead).toHaveBeenLastCalledWith(
      expect.objectContaining({ where: { userId: id } }),
    );
    expect(userRead).toHaveBeenLastCalledWith(expect.objectContaining({ where: { id } }));
  }
});

it("sends service failures to the retry boundary", async () => {
  const failure = new Error("Service unavailable");
  sessionMock.mockRejectedValueOnce(failure);
  await expect(getProfile()).rejects.toBe(failure);
});

it.each([
  [undefined, true],
  ["cloudinary", true],
  ["disabled", false],
  ["retired", false],
] as const)("hides external photos and reports upload availability for %s", async (setting, enabled) => {
  vi.stubEnv("PROFILE_PHOTO_PROVIDER", setting);
  vi.stubEnv("VERCEL_ENV", "preview");
  vi.stubEnv("CLOUDINARY_ENVIRONMENT", "preview");
  vi.stubEnv("CLOUDINARY_URL", "cloudinary://fake:secret@fixture");
  profileRead.mockResolvedValueOnce({ isProfileComplete: true, birthDate: new Date(0) });
  userRead.mockResolvedValueOnce({ image: "https://photos.example/old.jpg" });

  await expect(getProfile()).resolves.toMatchObject({
    status: "ok", data: { image: null, photoUploadsEnabled: enabled },
  });
  expect(userUpdateMock).not.toHaveBeenCalled();
});

it("keeps the private photo reference when upload credentials are missing", async () => {
  vi.stubEnv("CLOUDINARY_URL", "");
  const image = "/api/profile-photo?id=21d4b651-189e-4d2c-8442-c670291c7702";
  profileRead.mockResolvedValueOnce({ isProfileComplete: true, birthDate: new Date(0) });
  userRead.mockResolvedValueOnce({ image });

  await expect(getProfile()).resolves.toMatchObject({
    status: "ok", data: { image, photoUploadsEnabled: false },
  });
});

const payload = {
  firstName: "Alex",
  middleName: "Cruz",
  lastName: "Santos",
  nickname: "",
  civilStatus: "Single",
  citizenship: "Filipino",
  address: "Quezon City",
  contactEmail: "unverified@example.com",
  gender: "OTHER",
  birthDate: "2003-08-04",
  phoneNumber: "09123456789",
  course: "BSIT",
  yearLevel: "FIRST_YEAR",
};

beforeEach(() => {
  vi.clearAllMocks();
  sessionMock.mockResolvedValue({
    user: { id: "user_1", email: "alex@example.com", role: "user" },
    session: { impersonatedBy: null },
  });
  transactionMock.mockImplementation(
    async (callback: (tx: unknown) => Promise<unknown>) =>
      callback({
        studentProfile: { update: profileWriteMock },
        user: { update: userUpdateMock },
      }),
  );
});

describe("updateProfile", () => {
  it("syncs user.name from the profile full name", async () => {
    const result = await updateProfile(payload);

    expect(result).toEqual({ success: true });
    expect(profileWriteMock).toHaveBeenCalledWith(expect.objectContaining({
      data: expect.not.objectContaining({ contactEmail: expect.anything() }),
    }));
    expect(userUpdateMock).toHaveBeenCalledWith({
      where: { id: "user_1" },
      data: { name: "ALEX CRUZ SANTOS" },
    });
  });
});
