import { beforeEach, describe, expect, it, vi } from "vitest";
import prisma from "@/lib/prisma";
import { auth } from "@/lib/auth";
import { sendStudentNotificationEmail } from "@/lib/email";
import { recordPaymentEvent } from "@/lib/payment-events";
import { Prisma } from "@/generated/prisma/client";
import { confirmRequest, getBlockedDocumentTypeIds } from "./actions";

it("requires a student before confirmation", async () => {
  sessionMock.mockResolvedValueOnce(null);
  await expect(
    confirmRequest({
      expectedStudentId: "user_1",
      documentIds: ["a"],
      prices: { a: 100 },
      channel: "CASH",
      submitToken: "t",
    }),
  ).resolves.toEqual({ rejected: "account" });
  expect(transactionMock).not.toHaveBeenCalled();
});

vi.mock("@/lib/prisma", () => ({
  default: {
    user: { findUnique: vi.fn() },
    documentType: { findMany: vi.fn() },
    documentRequest: { findUnique: vi.fn(), findMany: vi.fn() },
    studentProfile: { findUnique: vi.fn() },
    $transaction: vi.fn(),
  },
}));

vi.mock("@/lib/auth", () => ({
  auth: { api: { getSession: vi.fn() } },
}));

vi.mock("next/headers", () => ({
  headers: vi.fn(async () => new Headers()),
}));

vi.mock("next/cache", () => ({
  revalidatePath: vi.fn(),
}));

vi.mock("@/lib/email", () => ({
  sendStudentNotificationEmail: vi.fn(),
}));

vi.mock("@/lib/payment-events", () => ({
  recordPaymentEvent: vi.fn(),
}));

const sessionMock = auth.api.getSession as unknown as ReturnType<typeof vi.fn>;
const userMock = prisma.user.findUnique as unknown as ReturnType<typeof vi.fn>;
const findManyMock = prisma.documentType.findMany as unknown as ReturnType<
  typeof vi.fn
>;
const findUniqueMock = prisma.documentRequest
  .findUnique as unknown as ReturnType<typeof vi.fn>;
const activeRequestFindManyMock = prisma.documentRequest
  .findMany as unknown as ReturnType<typeof vi.fn>;
const profileMock = prisma.studentProfile.findUnique as unknown as ReturnType<
  typeof vi.fn
>;
const transactionMock = prisma.$transaction as unknown as ReturnType<
  typeof vi.fn
>;
const emailMock = sendStudentNotificationEmail as unknown as ReturnType<
  typeof vi.fn
>;
const recordPaymentEventMock = recordPaymentEvent as unknown as ReturnType<
  typeof vi.fn
>;

const documents = [
  { id: "doc_1", name: "Transcript of Records", price: 200 },
  { id: "doc_2", name: "Certificate of Enrollment", price: 100 },
];

function makeConfirmation(documentIds: string[]) {
  return {
    expectedStudentId: "user_1",
    documentIds,
    submitToken: "token_1",
    prices: { doc_1: 200, doc_2: 100 },
    channel: "CASH" as const,
  };
}

function mockImpersonatedSession(impersonatedBy = "staff_1") {
  sessionMock.mockResolvedValue({
    user: {
      id: "user_1",
      emailVerified: true,
      email: "student@example.com",
      name: "Juan Dela Cruz",
    },
    session: { id: "session_imp", userId: "user_1", impersonatedBy },
  });
}

function mockStaffLookup(staffOverrides: Record<string, unknown> = {}) {
  userMock.mockImplementation(async ({ where }: { where: { id: string } }) =>
    where.id === "staff_1"
      ? {
          id: "staff_1",
          name: "Ada Admin",
          email: "ada@example.com",
          role: "admin",
          banned: false,
          banExpires: null,
          ...staffOverrides,
        }
      : { role: "user", banned: false, banExpires: null },
  );
}

function makeTransaction() {
  const year = new Date().getFullYear();
  return {
    documentType: { findMany: findManyMock },
    paymentEvent: { findUnique: vi.fn().mockResolvedValue(null) },
    $queryRaw: vi.fn().mockResolvedValue([{ lastNumber: 7 }]),
    documentRequest: {
      findMany: vi.fn().mockResolvedValue([]),
      findUnique: findUniqueMock,
      create: vi.fn().mockResolvedValue({
        id: "req_1",
        referenceNumber: `OCC-${year}-0007`,
      }),
    },
    payment: {
      create: vi.fn().mockResolvedValue({ id: "pay_1", amount: 300 }),
      update: vi.fn(),
    },
  };
}

function makeDuplicateError(meta?: { target?: string | string[] }): Error {
  const error = Object.assign(new Error("duplicate"), {
    code: "P2002",
    name: "PrismaClientKnownRequestError",
    meta,
  });
  Object.setPrototypeOf(error, Prisma.PrismaClientKnownRequestError.prototype);
  return error;
}

beforeEach(() => {
  vi.resetAllMocks();
  const tx = makeTransaction();
  transactionMock.mockImplementation(
    async (callback: (client: typeof tx) => Promise<unknown>) => callback(tx),
  );
  sessionMock.mockResolvedValue({
    user: {
      id: "user_1",
      emailVerified: true,
      email: "student@example.com",
      name: "Juan Dela Cruz",
    },
  });
  emailMock.mockResolvedValue({ sent: true, id: "email_1" });
  userMock.mockResolvedValue({ role: "user", banned: false, banExpires: null });
  profileMock.mockResolvedValue({ id: "profile_1", isProfileComplete: true });
});

describe("getBlockedDocumentTypeIds", () => {
  it("returns unique document IDs from active requests", async () => {
    activeRequestFindManyMock.mockResolvedValue([
      {
        items: [{ documentTypeId: "doc_1" }, { documentTypeId: "doc_2" }],
      },
      { items: [{ documentTypeId: "doc_1" }] },
    ]);

    await expect(getBlockedDocumentTypeIds()).resolves.toEqual([
      "doc_1",
      "doc_2",
    ]);
  });

  it("returns no blocked IDs without a session", async () => {
    sessionMock.mockResolvedValue(null);

    await expect(getBlockedDocumentTypeIds()).resolves.toEqual([]);
    expect(activeRequestFindManyMock).not.toHaveBeenCalled();
  });
});

describe("confirmRequest", () => {
  it("creates one request with an item per document and a snapshot price", async () => {
    findManyMock.mockResolvedValue(documents);
    const tx = makeTransaction();
    transactionMock.mockImplementation(
      async (callback: (client: typeof tx) => Promise<unknown>) => callback(tx),
    );

    const result = await confirmRequest(makeConfirmation(["doc_2", "doc_1"]));

    expect(result).toEqual({
      checkoutUrl: null,
      requestId: "req_1",
      nextStep: "appointment",
    });
    expect(findManyMock).toHaveBeenCalledWith({
      where: { id: { in: ["doc_2", "doc_1"] }, isActive: true },
      select: { id: true, name: true, price: true },
    });
    expect(tx.documentRequest.create).toHaveBeenCalledWith({
      data: expect.objectContaining({
        userId: "user_1",
        referenceNumber: `OCC-${new Date().getFullYear()}-0007`,
        totalPrice: 300,
        submitToken: "token_1",
        submittedByStaffId: null,
        submittedByStaffName: null,
        submittedByStaffRole: null,
        items: {
          create: [
            { documentTypeId: "doc_2", unitPrice: 100 },
            { documentTypeId: "doc_1", unitPrice: 200 },
          ],
        },
      }),
    });
    expect(tx.payment.create).toHaveBeenCalledWith({
      data: expect.objectContaining({
        documentRequestId: "req_1",
        amount: 300,
      }),
    });
    expect(tx.payment.update).toHaveBeenCalledWith({
      where: { id: "pay_1" },
      data: expect.objectContaining({
        referenceNumber: "pay_1",
        status: "Pending",
        method: "Cash",
        channel: "CASH",
        cashConfirmed: true,
      }),
    });
    expect(recordPaymentEventMock).toHaveBeenCalledWith(
      tx,
      expect.objectContaining({
        paymentId: "pay_1",
        type: "CREATED",
        toStatus: "Pending",
        amount: 300,
        actor: {
          type: "Student",
          userId: "user_1",
          name: "Juan Dela Cruz",
        },
      }),
    );
    expect(emailMock).toHaveBeenCalledWith(
      expect.objectContaining({
        subject:
          "We received your Certificate of Enrollment, Transcript of Records request",
        details: expect.arrayContaining([
          {
            label: "Reference",
            value: `OCC-${new Date().getFullYear()}-0007`,
          },
          {
            label: "Documents",
            value: "Certificate of Enrollment, Transcript of Records",
          },
        ]),
      }),
    );
  });

  it("saves a request without emailing an unverified student", async () => {
    sessionMock.mockResolvedValue({
      user: { id: "user_1", email: "student@example.com", emailVerified: false },
    });
    findManyMock.mockResolvedValue([documents[0]]);
    expect(await confirmRequest(makeConfirmation(["doc_1"]))).toMatchObject({
      requestId: "req_1",
    });
    expect(emailMock).not.toHaveBeenCalled();
  });

  it("ignores a legacy profile address when sending a confirmation", async () => {
    findManyMock.mockResolvedValue([documents[0]]);
    const tx = makeTransaction();
    tx.$queryRaw.mockResolvedValueOnce([
      { contactEmail: "backup@example.com" },
    ]);
    transactionMock.mockImplementation(
      async (callback: (client: typeof tx) => Promise<unknown>) => callback(tx),
    );

    await confirmRequest(makeConfirmation(["doc_1"]));

    expect(emailMock).toHaveBeenCalledWith(
      expect.objectContaining({ to: "student@example.com" }),
    );
  });

  it.each([[], ["doc_1", "doc_1"]])(
    "rejects invalid selections %j",
    async (...documentIds) => {
      await expect(
        confirmRequest(makeConfirmation(documentIds)),
      ).resolves.toEqual({ rejected: "invalid" });
      expect(transactionMock).not.toHaveBeenCalled();
    },
  );

  it("rejects inactive documents", async () => {
    findManyMock.mockResolvedValue([]);
    await expect(confirmRequest(makeConfirmation(["doc_1"]))).resolves.toEqual({
      rejected: "documents",
      inactive: ["doc_1"],
      overlap: [],
    });
  });

  it("rejects a student whose profile is incomplete", async () => {
    profileMock.mockResolvedValue({
      id: "profile_1",
      isProfileComplete: false,
    });

    await expect(confirmRequest(makeConfirmation(["doc_1"]))).resolves.toEqual({
      rejected: "account",
    });
    expect(findManyMock).not.toHaveBeenCalled();
    expect(transactionMock).not.toHaveBeenCalled();
  });

  it("rejects a document that belongs to an active request", async () => {
    findManyMock.mockResolvedValue([documents[0]]);
    const tx = makeTransaction();
    tx.documentRequest.findMany.mockResolvedValue([
      { items: [{ documentTypeId: "doc_1" }] },
    ]);
    transactionMock.mockImplementation(
      async (callback: (client: typeof tx) => Promise<unknown>) => callback(tx),
    );

    await expect(confirmRequest(makeConfirmation(["doc_1"]))).resolves.toEqual({
      rejected: "documents",
      inactive: [],
      overlap: ["doc_1"],
    });
    expect(tx.documentRequest.create).not.toHaveBeenCalled();
    expect(tx.$queryRaw).toHaveBeenCalledTimes(2);
  });

  it("allows different documents while another active request exists", async () => {
    findManyMock.mockResolvedValue([documents[1]]);
    const tx = makeTransaction();
    transactionMock.mockImplementation(
      async (callback: (client: typeof tx) => Promise<unknown>) => callback(tx),
    );

    const result = await confirmRequest(makeConfirmation(["doc_2"]));

    expect(result).toEqual({
      checkoutUrl: null,
      requestId: "req_1",
      nextStep: "appointment",
    });
    expect(tx.documentRequest.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({
          status: { notIn: ["Completed", "Rejected", "Cancelled"] },
        }),
      }),
    );
  });

  it.each(["admin", "superadmin"])(
    "rejects staff role %s instead of letting them create as a student",
    async (role) => {
      userMock.mockResolvedValue({ role, banned: false, banExpires: null });

      await expect(
        confirmRequest(makeConfirmation(["doc_1"])),
      ).resolves.toEqual({ rejected: "account" });
      expect(findManyMock).not.toHaveBeenCalled();
      expect(transactionMock).not.toHaveBeenCalled();
    },
  );

  it.each([
    new Error("transaction failed"),
    makeDuplicateError({ target: ["referenceNumber"] }),
    makeDuplicateError({ target: "referenceNumber" }),
    makeDuplicateError({ target: ["submitToken"] }),
    makeDuplicateError(),
  ])(
    "propagates transaction failures without a second write: %j",
    async (failure) => {
      transactionMock.mockRejectedValueOnce(failure);
      await expect(confirmRequest(makeConfirmation(["doc_1"]))).rejects.toBe(
        failure,
      );
      expect(transactionMock).toHaveBeenCalledTimes(1);
      expect(emailMock).not.toHaveBeenCalled();
    },
  );

  it("denies replay for a different student", async () => {
    findUniqueMock.mockResolvedValueOnce({ id: "req_1", userId: "other" });
    await expect(confirmRequest(makeConfirmation(["doc_1"]))).resolves.toEqual({
      rejected: "invalid",
    });
    expect(recordPaymentEventMock).not.toHaveBeenCalled();
  });

  it.each(["admin", "superadmin"])(
    "records the authenticated %s impersonator snapshot and payment actor, ignoring form-supplied actor data",
    async (role) => {
      mockImpersonatedSession();
      mockStaffLookup({ role, name: "Ada Admin" });
      findManyMock.mockResolvedValue([documents[0]]);
      const tx = makeTransaction();
      transactionMock.mockImplementation(
        async (callback: (client: typeof tx) => Promise<unknown>) =>
          callback(tx),
      );

      const forged = {
        ...makeConfirmation(["doc_1"]),
        submittedByStaffId: "evil_staff",
        submittedByStaffName: "Evil Actor",
        submittedByStaffRole: "superadmin",
        impersonatedBy: "evil_staff",
      };
      const result = await confirmRequest(forged);

      expect(result).toEqual({
        checkoutUrl: null,
        requestId: "req_1",
        nextStep: "appointment",
      });
      expect(tx.documentRequest.create).toHaveBeenCalledWith({
        data: expect.objectContaining({
          userId: "user_1",
          submittedByStaffId: "staff_1",
          submittedByStaffName: "Ada Admin",
          submittedByStaffRole: role,
        }),
      });
      expect(recordPaymentEventMock).toHaveBeenCalledWith(
        tx,
        expect.objectContaining({
          paymentId: "pay_1",
          type: "CREATED",
          actor: { type: "Admin", userId: "staff_1", name: "Ada Admin" },
        }),
      );
    },
  );

  it("rejects the request when the impersonator is actively banned", async () => {
    mockImpersonatedSession();
    mockStaffLookup({ banned: true, banExpires: null });
    findManyMock.mockResolvedValue([documents[0]]);

    await expect(confirmRequest(makeConfirmation(["doc_1"]))).resolves.toEqual({
      rejected: "account",
    });
    expect(transactionMock).not.toHaveBeenCalled();
    expect(recordPaymentEventMock).not.toHaveBeenCalled();
    expect(emailMock).not.toHaveBeenCalled();
  });

  it("rejects the request when the impersonator has been demoted in the database", async () => {
    mockImpersonatedSession();
    mockStaffLookup({ role: "user" });
    findManyMock.mockResolvedValue([documents[0]]);

    await expect(confirmRequest(makeConfirmation(["doc_1"]))).resolves.toEqual({
      rejected: "account",
    });
    expect(transactionMock).not.toHaveBeenCalled();
    expect(recordPaymentEventMock).not.toHaveBeenCalled();
    expect(emailMock).not.toHaveBeenCalled();
  });

  it("returns the original impersonated request on submit-token retry without rewriting snapshots or duplicating payment events", async () => {
    mockImpersonatedSession();
    mockStaffLookup({ role: "superadmin", name: "Ada Admin" });
    findManyMock.mockResolvedValue([documents[0]]);
    const tx = makeTransaction();
    transactionMock.mockImplementationOnce(
      async (callback: (client: typeof tx) => Promise<unknown>) => callback(tx),
    );
    findUniqueMock.mockResolvedValueOnce(null).mockResolvedValueOnce({
      id: "req_1",
      userId: "user_1",
      payment: { status: "Pending", channel: "CASH" },
    });

    const first = await confirmRequest(makeConfirmation(["doc_1"]));
    const second = await confirmRequest(makeConfirmation(["doc_1"]));

    expect(first).toEqual({
      checkoutUrl: null,
      requestId: "req_1",
      nextStep: "appointment",
    });
    expect(second).toEqual(first);
    // Only the first attempt created a request/payment event; the retry
    // returned the existing row and wrote nothing further.
    expect(tx.documentRequest.create).toHaveBeenCalledTimes(1);
    expect(tx.documentRequest.create).toHaveBeenCalledWith({
      data: expect.objectContaining({
        userId: "user_1",
        submittedByStaffId: "staff_1",
        submittedByStaffName: "Ada Admin",
        submittedByStaffRole: "superadmin",
      }),
    });
    expect(tx.payment.create).toHaveBeenCalledTimes(1);
    expect(recordPaymentEventMock).toHaveBeenCalledTimes(2);
    expect(emailMock).toHaveBeenCalledTimes(1);
  });
});
