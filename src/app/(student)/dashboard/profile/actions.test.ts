import { beforeEach, describe, expect, it, vi } from "vitest";
import { requireStudent } from "@/lib/auth-guards";
import { updateProfile } from "./actions";

const { profileWriteMock, userUpdateMock, transactionMock } = vi.hoisted(() => ({
  profileWriteMock: vi.fn(async () => ({})),
  userUpdateMock: vi.fn(async () => ({})),
  transactionMock: vi.fn(),
}));

vi.mock("@/lib/prisma", () => ({
  default: {
    studentProfile: { update: profileWriteMock },
    user: { update: userUpdateMock },
    $transaction: transactionMock,
  },
}));

vi.mock("@/lib/auth-guards", () => ({
  requireStudent: vi.fn(),
}));

const sessionMock = requireStudent as unknown as ReturnType<typeof vi.fn>;

const payload = {
  firstName: "Alex",
  middleName: "Cruz",
  lastName: "Santos",
  nickname: "",
  civilStatus: "Single",
  citizenship: "Filipino",
  address: "Quezon City",
  contactEmail: "alex@example.com",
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
    expect(userUpdateMock).toHaveBeenCalledWith({
      where: { id: "user_1" },
      data: { name: "ALEX CRUZ SANTOS" },
    });
  });
});
