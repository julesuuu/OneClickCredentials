import { beforeEach, describe, expect, it, vi } from "vitest";
import prisma from "@/lib/prisma";
import { auth } from "@/lib/auth";
import { recordPaymentEvent } from "@/lib/payment-events";
import { cancelSession } from "@/lib/xendit";
import { revalidatePath } from "next/cache";
import { cancelApplication } from "./actions";

vi.mock("@/lib/prisma", () => ({
  default: {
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

vi.mock("@/lib/email", () => ({
  sendStudentNotificationEmail: vi.fn(),
}));

vi.mock("@/lib/xendit", () => ({
  cancelSession: vi.fn(),
}));

const sessionMock = auth.api.getSession as unknown as ReturnType<typeof vi.fn>;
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
      update: vi.fn(),
    },
    payment: { update: vi.fn() },
    notification: { create: vi.fn() },
  };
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
  findFirstMock.mockResolvedValue(request);
});

describe("cancelApplication", () => {
  it("cancels an unpaid application and records the event and notification", async () => {
    const tx = makeTransaction();
    transactionMock.mockImplementation(
      async (callback: (client: typeof tx) => Promise<unknown>) => callback(tx),
    );

    const result = await cancelApplication("req_1");

    expect(result).toEqual({ success: true });
    expect(tx.documentRequest.update).toHaveBeenCalledWith({
      where: { id: "req_1" },
      data: { status: "Cancelled" },
    });
    expect(tx.payment.update).toHaveBeenCalledWith({
      where: { id: "pay_1" },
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
        title: "Application Cancelled",
        type: "CANCELLED",
        relatedEntityType: "document_request",
        relatedEntityId: "req_1",
      }),
    });
    expect(revalidatePathMock).toHaveBeenCalledWith("/dashboard/applications");
    expect(revalidatePathMock).toHaveBeenCalledWith("/dashboard/transactions");
  });

  it("rejects a paid application before starting a transaction", async () => {
    findFirstMock.mockResolvedValue({
      ...request,
      payment: { ...request.payment, status: "Paid" },
    });

    await expect(cancelApplication("req_1")).rejects.toThrow(
      "This application can no longer be cancelled.",
    );
    expect(transactionMock).not.toHaveBeenCalled();
  });

  it("rejects an application with a scheduled appointment", async () => {
    findFirstMock.mockResolvedValue({
      ...request,
      appointment: { status: "Scheduled" },
    });

    await expect(cancelApplication("req_1")).rejects.toThrow(
      "This application can no longer be cancelled.",
    );
    expect(transactionMock).not.toHaveBeenCalled();
  });

  it("rejects an application owned by another student", async () => {
    findFirstMock.mockResolvedValue(null);

    await expect(cancelApplication("req_other")).rejects.toThrow(
      "Application not found",
    );
    expect(transactionMock).not.toHaveBeenCalled();
  });

  it("cancels the provider checkout when one exists", async () => {
    findFirstMock.mockResolvedValue({
      ...request,
      payment: { ...request.payment, providerCheckoutId: "session_1" },
    });
    const tx = makeTransaction();
    transactionMock.mockImplementation(
      async (callback: (client: typeof tx) => Promise<unknown>) => callback(tx),
    );

    await cancelApplication("req_1");

    expect(cancelSessionMock).toHaveBeenCalledWith("session_1");
  });
});
