import { beforeEach, describe, expect, it, vi } from "vitest";
import { after } from "next/server";

import prisma from "@/lib/prisma";
import { requireAdmin } from "@/lib/auth-guards";
import { sendStudentNotificationEmail } from "@/lib/email";
import { confirmPaymentPaid } from "@/lib/payments";
import { adminMarkPaymentPaid, adminMarkPaymentRefunded } from "./actions";

vi.mock("next/server", () => ({ after: vi.fn() }));

vi.mock("@/lib/prisma", () => ({
  default: {
    user: { findUniqueOrThrow: vi.fn().mockResolvedValue({ name: "Lead" }) },
    payment: { findUnique: vi.fn() },
    $transaction: vi.fn(),
  },
}));

vi.mock("@/lib/auth-guards", () => ({
  requireAdmin: vi.fn(),
}));

vi.mock("@/lib/email", () => ({
  sendStudentNotificationEmail: vi.fn(),
}));

vi.mock("@/lib/payments", () => ({
  lockPayment: vi.fn(),
  confirmPaymentPaid: vi.fn(),
}));

const requireAdminMock = requireAdmin as unknown as ReturnType<typeof vi.fn>;
const paymentFindUniqueMock = prisma.payment
  .findUnique as unknown as ReturnType<typeof vi.fn>;
const transactionMock = prisma.$transaction as unknown as ReturnType<
  typeof vi.fn
>;
const sendEmailMock = sendStudentNotificationEmail as unknown as ReturnType<
  typeof vi.fn
>;

const basePayment = {
  id: "pay_1",
  documentRequestId: "req_1",
  status: "Paid",
  amount: 200,
  documentRequest: {
    referenceNumber: "OCC-2026-0042",
    items: [{ documentType: { name: "Transcript of Records" } }],
    user: {
      email: "student@example.com",
      emailVerified: true,
      name: "Juan Dela Cruz",
      studentProfile: {
        id: "sp_1",
        fullName: "Juan Dela Cruz",
        contactEmail: "unverified@example.com",
      },
    },
  },
};

function makeTx(appointmentStatus: string | null = null) {
  return {
    payment: { updateMany: vi.fn().mockResolvedValue({ count: 1 }) },
    documentRequest: {
      updateMany: vi.fn().mockResolvedValue({ count: 1 }),
      update: vi.fn(),
    },
    paymentEvent: { createMany: vi.fn() },
    appointmentCancellation: { create: vi.fn() },
    notification: { create: vi.fn() },
    appointment: {
      findUnique: vi
        .fn()
        .mockResolvedValue(
          appointmentStatus ? { id: "appt_1", status: appointmentStatus } : null,
        ),
      update: vi.fn().mockResolvedValue({
        id: "appt_1", documentRequestId: "req_1", date: new Date("2027-03-18"), timeSlot: "AM",
      }),
    },
  };
}

function useTx(tx: ReturnType<typeof makeTx>) {
  transactionMock.mockImplementation(
    async (callback: (transaction: typeof tx) => Promise<void>) => callback(tx),
  );
}

beforeEach(() => {
  vi.mocked(after).mockClear();
  vi.clearAllMocks();
  requireAdminMock.mockResolvedValue({
    session: { impersonatedBy: null },
    user: { id: "admin_1", role: "admin", name: "Admin", email: "admin@example.com" },
  });
  sendEmailMock.mockResolvedValue({ sent: true, id: "email_1" });
});

it("snapshots the impersonated registrar for cash, refund and pickup cancellation", async () => {
  requireAdminMock.mockResolvedValue({
    user: { id: "registrar", role: "admin" }, session: { impersonatedBy: "lead" },
  });
  paymentFindUniqueMock.mockResolvedValueOnce({ status: "Pending" }).mockResolvedValue(basePayment);
  vi.mocked(confirmPaymentPaid).mockResolvedValueOnce(true);
  await adminMarkPaymentPaid("pay_1", 200);
  const metadata = { manual: true, effectiveUserId: "registrar" };
  expect(confirmPaymentPaid).toHaveBeenCalledWith("pay_1", expect.anything(), expect.objectContaining({
    actor: { type: "Admin", userId: "lead", name: "Lead" }, metadata,
  }));
  const tx = makeTx("Scheduled");
  useTx(tx);
  await adminMarkPaymentRefunded("pay_1");
  expect(tx.paymentEvent.createMany.mock.calls[0][0].data[0]).toMatchObject({
    actorUserId: "lead", actorName: "Lead", metadata,
  });
  expect(tx.appointmentCancellation.create.mock.calls[0][0].data).toMatchObject({
    actorUserId: "lead", actorRole: "superadmin", effectiveUserId: "registrar",
  });
});

describe("adminMarkPaymentRefunded", () => {
  // Prisma is mocked, so these tests pin the calls the action issues — in
  // particular the guarded cancel update. The request status in the fixture
  // is intentionally unread by production code: the terminal-status guard
  // lives in the updateMany `where` clause, not in branching.
  it.each(["Pending", "Processing", "Ready"])(
    "cancels a %s request when its refund is recorded",
    async (requestStatus) => {
      paymentFindUniqueMock.mockResolvedValue({
        ...basePayment,
        documentRequest: { ...basePayment.documentRequest, status: requestStatus },
      });
      const tx = makeTx();
      useTx(tx);

      const result = await adminMarkPaymentRefunded("pay_1");

      expect(result).toEqual({ success: true });
      expect(tx.payment.updateMany).toHaveBeenCalledWith({
        where: { id: "pay_1", status: "Paid", reviewRequired: false },
        data: { status: "Refunded" },
      });
      expect(tx.documentRequest.updateMany).toHaveBeenCalledWith({
        where: {
          id: "req_1",
          status: { notIn: ["Completed", "Rejected", "Cancelled"] },
        },
        data: { status: "Cancelled" },
      });
      expect(tx.notification.create).toHaveBeenCalledWith({
        data: expect.objectContaining({
          studentProfileId: "sp_1",
          title: "Payment Refunded",
          type: "PAYMENT_REFUNDED",
          relatedEntityType: "payment",
          relatedEntityId: "pay_1",
        }),
      });
      expect(tx.paymentEvent.createMany).toHaveBeenCalledWith({
        data: [
          expect.objectContaining({
            paymentId: "pay_1",
            type: "REFUNDED",
            fromStatus: "Paid",
            toStatus: "Refunded",
          }),
        ],
        skipDuplicates: true,
      });
      expect(sendEmailMock).not.toHaveBeenCalled();
      expect(after).toHaveBeenCalledTimes(1);
      const [send] = vi.mocked(after).mock.calls[0];
      if (typeof send !== "function") throw new Error("Expected deferred email");
      await send();
      expect(sendEmailMock).toHaveBeenCalledWith(
        expect.objectContaining({
          subject: "Payment Refunded: Transcript of Records",
          to: "student@example.com",
        }),
      );
    },
  );

  it("records a refund without scheduling mail for an unverified account", async () => {
    paymentFindUniqueMock.mockResolvedValue({
      ...basePayment,
      documentRequest: {
        ...basePayment.documentRequest,
        user: { ...basePayment.documentRequest.user, emailVerified: false },
      },
    });
    const tx = makeTx();
    useTx(tx);
    await adminMarkPaymentRefunded("pay_1");
    expect(tx.notification.create).toHaveBeenCalledOnce();
    expect(after).not.toHaveBeenCalled();
  });

  it("excludes Completed, Rejected, and Cancelled from the cancel update", async () => {
    paymentFindUniqueMock.mockResolvedValue(basePayment);
    const tx = makeTx();
    useTx(tx);

    await adminMarkPaymentRefunded("pay_1");

    expect(tx.documentRequest.updateMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({
          status: { notIn: ["Completed", "Rejected", "Cancelled"] },
        }),
      }),
    );
  });

  it.each(["Pending", "Failed", "Refunded", "Cancelled"])(
    "rejects a refund for a %s payment without touching the request",
    async (paymentStatus) => {
      paymentFindUniqueMock.mockResolvedValue({
        ...basePayment,
        status: paymentStatus,
      });

      await expect(adminMarkPaymentRefunded("pay_1")).rejects.toThrow(
        "Only paid payments can be refunded.",
      );
      expect(transactionMock).not.toHaveBeenCalled();
    },
  );

  it("does not cancel the request when the payment update loses a double-refund race", async () => {
    paymentFindUniqueMock.mockResolvedValue(basePayment);
    const tx = makeTx();
    tx.payment.updateMany.mockResolvedValue({ count: 0 });
    useTx(tx);

    await expect(adminMarkPaymentRefunded("pay_1")).rejects.toThrow(
      "Only paid payments can be refunded.",
    );
    expect(tx.documentRequest.updateMany).not.toHaveBeenCalled();
    expect(after).not.toHaveBeenCalled();
  });

  it("still cancels a scheduled appointment and clears its link alongside cancelling the request", async () => {
    paymentFindUniqueMock.mockResolvedValue(basePayment);
    const tx = makeTx("Scheduled");
    useTx(tx);

    await adminMarkPaymentRefunded("pay_1");

    expect(tx.appointment.update).toHaveBeenCalledWith({
      where: { id: "appt_1", status: "Scheduled" },
      data: { status: "Cancelled", notes: "Cancelled: payment refunded" },
    });
    expect(tx.appointmentCancellation.create).toHaveBeenCalledWith({
      data: expect.objectContaining({
        appointmentId: "appt_1", actorUserId: "admin_1", source: "PAYMENT_REFUND",
      }),
    });
    expect(tx.documentRequest.update).toHaveBeenCalledWith({
      where: { id: "req_1" },
      data: { appointmentId: null },
    });
    expect(tx.documentRequest.updateMany).toHaveBeenCalledWith({
      where: {
        id: "req_1",
        status: { notIn: ["Completed", "Rejected", "Cancelled"] },
      },
      data: { status: "Cancelled" },
    });
  });
});
