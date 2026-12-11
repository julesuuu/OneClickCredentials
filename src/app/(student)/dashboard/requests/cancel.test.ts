import { beforeEach, describe, expect, it, vi } from "vitest";
import prisma from "@/lib/prisma";
import { auth } from "@/lib/auth";
import { recordPaymentEvent } from "@/lib/payment-events";
import { cancelSession } from "@/lib/xendit";
import { revalidatePath } from "next/cache";
import { cancelRequest } from "./actions";

vi.mock("@/lib/prisma", () => ({
  default: {
    user: { findUnique: vi.fn() },
    documentRequest: { findFirst: vi.fn() },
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

vi.mock("@/lib/payment-events", () => ({
  recordPaymentEvent: vi.fn(),
}));

vi.mock("@/lib/xendit", () => ({
  cancelSession: vi.fn(),
}));

const sessionMock = auth.api.getSession as unknown as ReturnType<typeof vi.fn>;
const userMock = prisma.user.findUnique as unknown as ReturnType<typeof vi.fn>;
const findFirstMock = prisma.documentRequest
  .findFirst as unknown as ReturnType<typeof vi.fn>;
const profileMock = prisma.studentProfile.findUnique as unknown as ReturnType<
  typeof vi.fn
>;
const transactionMock = prisma.$transaction as unknown as ReturnType<
  typeof vi.fn
>;
const recordPaymentEventMock = recordPaymentEvent as unknown as ReturnType<
  typeof vi.fn
>;
const cancelSessionMock = cancelSession as unknown as ReturnType<typeof vi.fn>;
const revalidatePathMock = revalidatePath as unknown as ReturnType<typeof vi.fn>;

const request = {
  id: "req_1",
  referenceNumber: "OCC-2026-0001",
  status: "Pending",
  payment: {
    id: "pay_1",
    status: "Pending",
    amount: 300,
    providerCheckoutId: null,
  },
  appointment: null,
};

function makeTransaction(current = request) {
  return {
    documentRequest: {
      findFirst: vi.fn().mockResolvedValue(current),
      updateMany: vi.fn().mockResolvedValue({ count: 1 }),
    },
    payment: { updateMany: vi.fn().mockResolvedValue({ count: 1 }) },
    notification: { create: vi.fn() },
  };
}

function runTransaction(tx: ReturnType<typeof makeTransaction>) {
  transactionMock.mockImplementation(
    async (callback: (client: typeof tx) => Promise<unknown>) => callback(tx),
  );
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
  profileMock.mockResolvedValue({ id: "profile_1" });
  userMock.mockResolvedValue({ role: "user", banned: false, banExpires: null });
  findFirstMock.mockResolvedValue(request);
  cancelSessionMock.mockResolvedValue(undefined);
});

describe("cancelRequest", () => {
  it("cancels an unpaid request and records the event and notification", async () => {
    const tx = makeTransaction();
    runTransaction(tx);

    const result = await cancelRequest("req_1");

    expect(result).toEqual({ success: true });
    expect(tx.documentRequest.updateMany).toHaveBeenCalledWith({
      where: {
        id: "req_1",
        status: { notIn: ["Completed", "Rejected", "Cancelled"] },
      },
      data: { status: "Cancelled" },
    });
    expect(tx.payment.updateMany).toHaveBeenCalledWith({
      where: {
        id: "pay_1",
        status: { in: ["Pending", "Failed"] },
      },
      data: { status: "Cancelled", failureReason: null },
    });
    expect(recordPaymentEventMock).toHaveBeenCalledWith(
      tx,
      expect.objectContaining({
        paymentId: "pay_1",
        type: "CANCELLED",
        fromStatus: "Pending",
        toStatus: "Cancelled",
        source: "student_flow",
      }),
    );
    expect(tx.notification.create).toHaveBeenCalledWith({
      data: expect.objectContaining({
        studentProfileId: "profile_1",
        title: "Request Cancelled",
        type: "CANCELLED",
        relatedEntityType: "document_request",
        relatedEntityId: "req_1",
      }),
    });
    expect(revalidatePathMock).toHaveBeenCalledWith("/dashboard");
    expect(revalidatePathMock).toHaveBeenCalledWith("/dashboard/requests");
    expect(revalidatePathMock).toHaveBeenCalledWith("/dashboard/transactions");
  });

  it("scopes the request lookup to the signed-in student", async () => {
    const tx = makeTransaction();
    runTransaction(tx);

    await cancelRequest("req_1");

    expect(findFirstMock).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { id: "req_1", userId: "user_1" },
      }),
    );
  });

  it("rejects a paid request before starting a transaction", async () => {
    findFirstMock.mockResolvedValue({
      ...request,
      payment: { ...request.payment, status: "Paid" },
    });

    await expect(cancelRequest("req_1")).rejects.toThrow(
      "This request can no longer be cancelled.",
    );
    expect(transactionMock).not.toHaveBeenCalled();
  });

  it("rejects a request with a scheduled appointment", async () => {
    findFirstMock.mockResolvedValue({
      ...request,
      appointment: { status: "Scheduled" },
    });

    await expect(cancelRequest("req_1")).rejects.toThrow(
      "This request can no longer be cancelled.",
    );
    expect(transactionMock).not.toHaveBeenCalled();
  });

  it("rejects a request owned by another student", async () => {
    findFirstMock.mockResolvedValue(null);

    await expect(cancelRequest("req_other")).rejects.toThrow(
      "Request not found",
    );
    expect(transactionMock).not.toHaveBeenCalled();
  });

  it("rejects when the student profile is missing", async () => {
    profileMock.mockResolvedValue(null);

    await expect(cancelRequest("req_1")).rejects.toThrow(
      "Student profile not found",
    );
    expect(transactionMock).not.toHaveBeenCalled();
  });

  it("re-checks eligibility inside the transaction before writing", async () => {
    const tx = makeTransaction({
      ...request,
      payment: { ...request.payment, status: "Paid" },
    });
    runTransaction(tx);

    await expect(cancelRequest("req_1")).rejects.toThrow(
      "This request can no longer be cancelled.",
    );
    expect(tx.documentRequest.updateMany).not.toHaveBeenCalled();
    expect(tx.payment.updateMany).not.toHaveBeenCalled();
    expect(tx.notification.create).not.toHaveBeenCalled();
    expect(recordPaymentEventMock).not.toHaveBeenCalled();
    expect(revalidatePathMock).not.toHaveBeenCalled();
  });

  it("rolls back when the request was cancelled by a concurrent update", async () => {
    const tx = makeTransaction();
    tx.documentRequest.updateMany.mockResolvedValue({ count: 0 });
    runTransaction(tx);

    await expect(cancelRequest("req_1")).rejects.toThrow(
      "This request can no longer be cancelled.",
    );
    expect(tx.payment.updateMany).not.toHaveBeenCalled();
    expect(tx.notification.create).not.toHaveBeenCalled();
  });

  it("cancels a failed payment and records the transition", async () => {
    const failedRequest = {
      ...request,
      payment: { ...request.payment, status: "Failed" },
    };
    findFirstMock.mockResolvedValue(failedRequest);
    const tx = makeTransaction(failedRequest);
    runTransaction(tx);

    await cancelRequest("req_1");

    expect(tx.payment.updateMany).toHaveBeenCalledWith({
      where: {
        id: "pay_1",
        status: { in: ["Pending", "Failed"] },
      },
      data: { status: "Cancelled", failureReason: null },
    });
    expect(recordPaymentEventMock).toHaveBeenCalledWith(
      tx,
      expect.objectContaining({
        paymentId: "pay_1",
        type: "CANCELLED",
        fromStatus: "Failed",
        toStatus: "Cancelled",
      }),
    );
  });

  it("cancels the provider checkout when one exists", async () => {
    findFirstMock.mockResolvedValue({
      ...request,
      payment: { ...request.payment, providerCheckoutId: "session_1" },
    });
    const tx = makeTransaction();
    runTransaction(tx);

    await cancelRequest("req_1");

    expect(cancelSessionMock).toHaveBeenCalledWith("session_1");
  });

  it("still cancels locally when the provider cancel fails", async () => {
    const consoleErrorSpy = vi
      .spyOn(console, "error")
      .mockImplementation(() => {});
    findFirstMock.mockResolvedValue({
      ...request,
      payment: { ...request.payment, providerCheckoutId: "session_1" },
    });
    cancelSessionMock.mockRejectedValue(new Error("xendit down"));
    const tx = makeTransaction();
    runTransaction(tx);

    try {
      const result = await cancelRequest("req_1");

      expect(result).toEqual({ success: true });
      expect(tx.documentRequest.updateMany).toHaveBeenCalledWith(
        expect.objectContaining({
          data: { status: "Cancelled" },
        }),
      );
      expect(tx.payment.updateMany).toHaveBeenCalledWith(
        expect.objectContaining({
          data: { status: "Cancelled", failureReason: null },
        }),
      );
      expect(tx.notification.create).toHaveBeenCalled();
      expect(consoleErrorSpy).toHaveBeenCalledWith(
        "Could not cancel Xendit session for request",
        expect.any(Error),
      );
    } finally {
      consoleErrorSpy.mockRestore();
    }
  });
});
