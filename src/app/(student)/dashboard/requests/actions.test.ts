import { beforeEach, describe, expect, it, vi } from "vitest";
import prisma from "@/lib/prisma";
import { auth } from "@/lib/auth";
import { sendStudentNotificationEmail } from "@/lib/email";
import { recordPaymentEvent } from "@/lib/payment-events";
import { Prisma } from "@/generated/prisma/client";
import {
  createDocumentRequest,
  getBlockedDocumentTypeIds,
} from "./actions";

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

function makeFormData(ids: string[], token: string | null = "token_1") {
  const formData = new FormData();
  ids.forEach((id) => formData.append("documentTypeId", id));
  if (token) formData.append("submitToken", token);
  return formData;
}

function mockImpersonatedSession(impersonatedBy = "staff_1") {
  sessionMock.mockResolvedValue({
    user: {
      id: "user_1",
      email: "student@example.com",
      name: "Juan Dela Cruz",
    },
    session: { id: "session_imp", userId: "user_1", impersonatedBy },
  });
}

function mockStaffLookup(staffOverrides: Record<string, unknown> = {}) {
  userMock.mockImplementation(
    async ({ where }: { where: { id: string } }) =>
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
    $queryRaw: vi.fn().mockResolvedValue([{ lastNumber: 7 }]),
    documentRequest: {
      findMany: vi.fn().mockResolvedValue([]),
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
  vi.clearAllMocks();
  sessionMock.mockResolvedValue({
    user: {
      id: "user_1",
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
        items: [
          { documentTypeId: "doc_1" },
          { documentTypeId: "doc_2" },
        ],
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

describe("createDocumentRequest", () => {
  it("creates one request with an item per document and a snapshot price", async () => {
    findManyMock.mockResolvedValue(documents);
    const tx = makeTransaction();
    transactionMock.mockImplementation(
      async (callback: (client: typeof tx) => Promise<unknown>) => callback(tx),
    );

    const result = await createDocumentRequest(
      makeFormData(["doc_2", "doc_1"]),
    );

    expect(result).toEqual({ success: true, requestId: "req_1" });
    expect(findManyMock).toHaveBeenCalledWith({
      where: { id: { in: ["doc_2", "doc_1"] }, isActive: true },
      select: { id: true, name: true, price: true },
    });
    expect(tx.documentRequest.create).toHaveBeenCalledWith({
      data: expect.objectContaining({
        userId: "user_1",
        referenceNumber: `OCC-${new Date().getFullYear()}-0007`,
        totalPrice: 300,
        status: "Pending",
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
        method: "Cash",
        amount: 300,
        status: "Pending",
      }),
    });
    expect(tx.payment.update).toHaveBeenCalledWith({
      where: { id: "pay_1" },
      data: { referenceNumber: "pay_1" },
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

  it("sends the confirmation to the contact email when one is set", async () => {
    findManyMock.mockResolvedValue([documents[0]]);
    profileMock
      .mockResolvedValueOnce({ id: "profile_1", isProfileComplete: true })
      .mockResolvedValueOnce({ contactEmail: "backup@example.com" });
    const tx = makeTransaction();
    transactionMock.mockImplementation(
      async (callback: (client: typeof tx) => Promise<unknown>) => callback(tx),
    );

    await createDocumentRequest(makeFormData(["doc_1"]));

    expect(emailMock).toHaveBeenCalledWith(
      expect.objectContaining({ to: "backup@example.com" }),
    );
  });

  it("dedupes repeated document ids", async () => {
    findManyMock.mockResolvedValue([documents[0]]);
    const tx = makeTransaction();
    transactionMock.mockImplementation(
      async (callback: (client: typeof tx) => Promise<unknown>) => callback(tx),
    );

    await createDocumentRequest(makeFormData(["doc_1", "doc_1"]));

    expect(findManyMock).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { id: { in: ["doc_1"] }, isActive: true },
      }),
    );
    expect(tx.documentRequest.create).toHaveBeenCalledWith({
      data: expect.objectContaining({
        items: { create: [{ documentTypeId: "doc_1", unitPrice: 200 }] },
      }),
    });
  });

  it("rejects an empty selection", async () => {
    await expect(createDocumentRequest(makeFormData([]))).rejects.toThrow(
      "Select at least one document",
    );
    expect(findManyMock).not.toHaveBeenCalled();
  });

  it("rejects more than ten documents without querying document types", async () => {
    const elevenIds = Array.from({ length: 11 }, (_, index) => `doc_${index}`);

    await expect(
      createDocumentRequest(makeFormData(elevenIds)),
    ).rejects.toThrow("A request can include up to 10 documents");
    expect(findManyMock).not.toHaveBeenCalled();
    expect(transactionMock).not.toHaveBeenCalled();
  });

  it("rejects a document that is missing or inactive", async () => {
    findManyMock.mockResolvedValue([documents[0]]);

    await expect(
      createDocumentRequest(makeFormData(["doc_1", "doc_2"])),
    ).rejects.toThrow("One or more selected documents are no longer available");
    expect(transactionMock).not.toHaveBeenCalled();
  });

  it("rejects a student whose profile is incomplete", async () => {
    profileMock.mockResolvedValue({
      id: "profile_1",
      isProfileComplete: false,
    });

    await expect(createDocumentRequest(makeFormData(["doc_1"]))).rejects.toThrow(
      "Complete your profile before requesting documents.",
    );
    expect(findManyMock).not.toHaveBeenCalled();
    expect(transactionMock).not.toHaveBeenCalled();
  });

  it("rejects a document that belongs to an active request", async () => {
    findManyMock.mockResolvedValue([documents[0]]);
    const tx = makeTransaction();
    tx.documentRequest.findMany.mockResolvedValue([
      {
        items: [{ documentType: { name: "Transcript of Records" } }],
      },
    ]);
    transactionMock.mockImplementation(
      async (callback: (client: typeof tx) => Promise<unknown>) => callback(tx),
    );

    await expect(createDocumentRequest(makeFormData(["doc_1"]))).rejects.toThrow(
      "A selected document already has an active request: Transcript of Records",
    );
    expect(tx.documentRequest.create).not.toHaveBeenCalled();
    expect(tx.$queryRaw).toHaveBeenCalledTimes(1);
  });

  it("allows different documents while another active request exists", async () => {
    findManyMock.mockResolvedValue([documents[1]]);
    const tx = makeTransaction();
    transactionMock.mockImplementation(
      async (callback: (client: typeof tx) => Promise<unknown>) => callback(tx),
    );

    const result = await createDocumentRequest(makeFormData(["doc_2"]));

    expect(result).toEqual({ success: true, requestId: "req_1" });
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
        createDocumentRequest(makeFormData(["doc_1"])),
      ).rejects.toThrow("Forbidden");
      expect(findManyMock).not.toHaveBeenCalled();
      expect(transactionMock).not.toHaveBeenCalled();
    },
  );

  it("rejects an unauthenticated request", async () => {
    sessionMock.mockResolvedValue(null);

    await expect(
      createDocumentRequest(makeFormData(["doc_1"])),
    ).rejects.toThrow("Unauthorized");
    expect(findManyMock).not.toHaveBeenCalled();
    expect(transactionMock).not.toHaveBeenCalled();
  });

  it("propagates a non-P2002 transaction error unchanged", async () => {
    findManyMock.mockResolvedValue([documents[0]]);
    const boom = new Error("boom");
    transactionMock.mockRejectedValue(boom);

    await expect(createDocumentRequest(makeFormData(["doc_1"]))).rejects.toBe(
      boom,
    );
  });

  it("returns the first request when a submit token is replayed", async () => {
    findManyMock.mockResolvedValue([documents[0]]);
    transactionMock.mockRejectedValue(
      makeDuplicateError({ target: ["submitToken"] }),
    );
    findUniqueMock.mockResolvedValue({ id: "req_existing", userId: "user_1" });

    const result = await createDocumentRequest(makeFormData(["doc_1"]));

    expect(result).toEqual({ success: true, requestId: "req_existing" });
    expect(findUniqueMock).toHaveBeenCalledWith({
      where: { submitToken: "token_1" },
      select: { id: true, userId: true },
    });
  });

  it("rethrows a submit token collision owned by another user", async () => {
    findManyMock.mockResolvedValue([documents[0]]);
    const duplicate = makeDuplicateError({ target: ["submitToken"] });
    transactionMock.mockRejectedValue(duplicate);
    findUniqueMock.mockResolvedValue({ id: "req_other", userId: "user_2" });

    await expect(createDocumentRequest(makeFormData(["doc_1"]))).rejects.toBe(
      duplicate,
    );
  });

  it("reports a reference collision without promising a retry", async () => {
    const consoleErrorSpy = vi
      .spyOn(console, "error")
      .mockImplementation(() => {});
    findManyMock.mockResolvedValue([documents[0]]);
    transactionMock.mockRejectedValue(
      makeDuplicateError({ target: ["referenceNumber"] }),
    );
    findUniqueMock.mockResolvedValue(null);

    try {
      await expect(
        createDocumentRequest(makeFormData(["doc_1"])),
      ).rejects.toThrow(
        "Could not allocate a request reference. Please contact the registrar.",
      );
      expect(consoleErrorSpy).toHaveBeenCalledWith(
        expect.stringContaining("reference collision"),
        expect.objectContaining({ code: "P2002" }),
      );
      expect(findUniqueMock).not.toHaveBeenCalled();
    } finally {
      consoleErrorSpy.mockRestore();
    }
  });

  it("handles a string-shaped target for the reference collision", async () => {
    const consoleErrorSpy = vi
      .spyOn(console, "error")
      .mockImplementation(() => {});
    findManyMock.mockResolvedValue([documents[0]]);
    transactionMock.mockRejectedValue(
      makeDuplicateError({ target: "documentRequest_referenceNumber_key" }),
    );

    try {
      await expect(
        createDocumentRequest(makeFormData(["doc_1"])),
      ).rejects.toThrow(
        "Could not allocate a request reference. Please contact the registrar.",
      );
    } finally {
      consoleErrorSpy.mockRestore();
    }
  });

  it("rethrows an unrecognized unique violation unchanged", async () => {
    findManyMock.mockResolvedValue([documents[0]]);
    const collision = makeDuplicateError({
      target: ["documentRequestItem_documentRequestId_documentTypeId_key"],
    });
    transactionMock.mockRejectedValue(collision);

    await expect(createDocumentRequest(makeFormData(["doc_1"]))).rejects.toBe(
      collision,
    );
    expect(findUniqueMock).not.toHaveBeenCalled();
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

      const formData = makeFormData(["doc_1"]);
      formData.append("submittedByStaffId", "evil_staff");
      formData.append("submittedByStaffName", "Evil Actor");
      formData.append("submittedByStaffRole", "superadmin");
      formData.append("impersonatedBy", "evil_staff");

      const result = await createDocumentRequest(formData);

      expect(result).toEqual({ success: true, requestId: "req_1" });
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

    await expect(
      createDocumentRequest(makeFormData(["doc_1"])),
    ).rejects.toThrow("Forbidden");
    expect(transactionMock).not.toHaveBeenCalled();
    expect(recordPaymentEventMock).not.toHaveBeenCalled();
    expect(emailMock).not.toHaveBeenCalled();
  });

  it("rejects the request when the impersonator has been demoted in the database", async () => {
    mockImpersonatedSession();
    mockStaffLookup({ role: "user" });
    findManyMock.mockResolvedValue([documents[0]]);

    await expect(
      createDocumentRequest(makeFormData(["doc_1"])),
    ).rejects.toThrow("Forbidden");
    expect(transactionMock).not.toHaveBeenCalled();
    expect(recordPaymentEventMock).not.toHaveBeenCalled();
    expect(emailMock).not.toHaveBeenCalled();
  });

  it("returns the original impersonated request on submit-token retry without rewriting snapshots or duplicating payment events", async () => {
    mockImpersonatedSession();
    mockStaffLookup({ role: "superadmin", name: "Ada Admin" });
    findManyMock.mockResolvedValue([documents[0]]);
    const tx = makeTransaction();
    transactionMock
      .mockImplementationOnce(
        async (callback: (client: typeof tx) => Promise<unknown>) =>
          callback(tx),
      )
      .mockRejectedValueOnce(makeDuplicateError({ target: ["submitToken"] }));
    findUniqueMock.mockResolvedValue({ id: "req_1", userId: "user_1" });

    const first = await createDocumentRequest(makeFormData(["doc_1"]));
    const second = await createDocumentRequest(makeFormData(["doc_1"]));

    expect(first).toEqual({ success: true, requestId: "req_1" });
    expect(second).toEqual({ success: true, requestId: "req_1" });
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
    expect(recordPaymentEventMock).toHaveBeenCalledTimes(1);
    expect(emailMock).toHaveBeenCalledTimes(1);
  });
});
