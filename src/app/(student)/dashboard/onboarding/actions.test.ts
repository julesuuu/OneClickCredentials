import { beforeEach, describe, expect, it, vi } from "vitest";
import { requireStudent } from "@/lib/auth-guards";
import { submitOnboardingAction } from "./actions";

const { profileWriteMock, userUpdateMock, transactionMock } = vi.hoisted(() => ({
  profileWriteMock: vi.fn(async () => ({})),
  userUpdateMock: vi.fn(async () => ({})),
  transactionMock: vi.fn(),
}));

vi.mock("@/lib/prisma", () => ({
  default: {
    studentProfile: { upsert: profileWriteMock },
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
  citizenship: "Filipino",
  civilStatus: "Single",
  address: "Quezon City",
  contactEmail: "unverified@example.com",
  gender: "OTHER",
  birthDate: "2003-08-04",
  phoneNumber: "09123456789",
  lrn: "123456789012",
  studentNumber: "2026-001",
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
        studentProfile: { upsert: profileWriteMock },
        user: { update: userUpdateMock },
      }),
  );
});

describe("submitOnboardingAction", () => {
  it("syncs user.name from the profile full name", async () => {
    const result = await submitOnboardingAction(payload);

    expect(result).toEqual({ success: true });
    expect(profileWriteMock).toHaveBeenCalledWith(expect.objectContaining({
      create: expect.not.objectContaining({ contactEmail: expect.anything() }),
      update: expect.not.objectContaining({ contactEmail: expect.anything() }),
    }));
    expect(userUpdateMock).toHaveBeenCalledWith({
      where: { id: "user_1" },
      data: { name: "ALEX CRUZ SANTOS" },
    });
  });
});
