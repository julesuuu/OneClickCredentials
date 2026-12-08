import { beforeEach, describe, expect, it, vi } from "vitest";
import prisma from "@/lib/prisma";
import { requireAdmin } from "@/lib/auth-guards";
import { sendDocumentRequestStatusEmail } from "@/lib/email";
import {
  getAdminRequestRecord,
  rejectRequest,
  updateRequestStatus,
} from "./actions";

vi.mock("@/lib/prisma", () => ({
  default: {
    documentRequest: {
      findUnique: vi.fn(),
      update: vi.fn(),
    },
    notification: {
      create: vi.fn(),
    },
    $transaction: vi.fn(),
  },
}));

vi.mock("@/lib/auth-guards", () => ({
  requireAdmin: vi.fn(),
}));

vi.mock("@/lib/email", () => ({
  sendDocumentRequestStatusEmail: vi.fn(),
}));

const requireAdminMock = requireAdmin as unknown as ReturnType<typeof vi.fn>;
const findUniqueMock = prisma.documentRequest
  .findUnique as unknown as ReturnType<typeof vi.fn>;
const transactionMock = prisma.$transaction as unknown as ReturnType<
  typeof vi.fn
>;
const sendDocumentRequestStatusEmailMock =
  sendDocumentRequestStatusEmail as unknown as ReturnType<typeof vi.fn>;

const baseRequest = {
  id: "req_1",
  status: "Pending",
  payment: { id: "pay_1", status: "Pending" },
  referenceNumber: "OCC-2026-0042",
  items: [{ documentType: { name: "Transcript of Records" } }],
  user: {
    email: "student@example.com",
    name: "Juan Dela Cruz",
    studentProfile: {
      id: "sp_1",
      fullName: "Juan Dela Cruz",
    },
  },
};

beforeEach(() => {
  vi.clearAllMocks();
  requireAdminMock.mockResolvedValue({
    user: { id: "admin_1", name: "Admin", email: "admin@example.com" },
  });
  sendDocumentRequestStatusEmailMock.mockResolvedValue({
    sent: true,
    id: "email_1",
  });
});

describe("getAdminRequestRecord", () => {
  it("checks admin access before reading a record", async () => {
    requireAdminMock.mockRejectedValueOnce(new Error("Forbidden"));
    await expect(getAdminRequestRecord("req_1")).rejects.toThrow("Forbidden");
    expect(findUniqueMock).not.toHaveBeenCalled();
  });
  it("returns documents before payment or booking", async () => {
    const record = { ...baseRequest, payment: null, appointment: null };
    findUniqueMock.mockResolvedValueOnce(record);
    expect(await getAdminRequestRecord(record.id)).toEqual(record);
  });
});

describe("updateRequestStatus", () => {
  it("updates status, creates in-app notification, and sends status email", async () => {
    findUniqueMock.mockResolvedValue(baseRequest);
    transactionMock.mockResolvedValue([{}, {}]);

    const result = await updateRequestStatus("req_1", "Ready");

    expect(result).toEqual({ success: true, emailSent: true });
    expect(transactionMock).toHaveBeenCalledTimes(1);
    expect(prisma.documentRequest.update).toHaveBeenCalledWith({
      where: { id: "req_1" },
      data: { status: "Ready" },
    });
    expect(prisma.notification.create).toHaveBeenCalledWith({
      data: {
        studentProfileId: "sp_1",
        title: "Ready for Pickup",
        message: "Your Transcript of Records request is ready for pickup.",
        type: "READY",
        relatedEntityType: "document_request",
        relatedEntityId: "req_1",
      },
    });
    expect(sendDocumentRequestStatusEmailMock).toHaveBeenCalledWith({
      to: "student@example.com",
      studentName: "Juan Dela Cruz",
      requestId: "req_1",
      documentNames: ["Transcript of Records"],
      referenceNumber: "OCC-2026-0042",
      status: "Ready",
      appointment: null,
    });
  });

  it("forwards the booked appointment to the email", async () => {
    findUniqueMock.mockResolvedValue({
      ...baseRequest,
      appointment: {
        status: "Scheduled",
        date: new Date("2026-12-12T00:00:00.000Z"),
        timeSlot: "PM",
      },
    });
    transactionMock.mockResolvedValue([{}, {}]);

    await updateRequestStatus("req_1", "Ready");

    expect(sendDocumentRequestStatusEmailMock).toHaveBeenCalledWith(
      expect.objectContaining({
        appointment: {
          date: new Date("2026-12-12T00:00:00.000Z"),
          timeSlot: "PM",
        },
      }),
    );
  });

  it.each(["Cancelled", "No-show", "Completed"])(
    "does not issue a claim pass for a %s appointment",
    async (status) => {
      findUniqueMock.mockResolvedValue({
        ...baseRequest,
        appointment: { status, date: new Date("2026-12-12"), timeSlot: "AM" },
      });
      await updateRequestStatus("req_1", "Ready");
      expect(sendDocumentRequestStatusEmailMock).toHaveBeenCalledWith(
        expect.objectContaining({ status: "Ready", appointment: null }),
      );
    },
  );

  it("summarises multiple documents in the notification", async () => {
    findUniqueMock.mockResolvedValue({
      ...baseRequest,
      items: [
        { documentType: { name: "Transcript of Records" } },
        { documentType: { name: "Good Moral Certificate" } },
      ],
    });
    transactionMock.mockResolvedValue([{}, {}]);

    await updateRequestStatus("req_1", "Ready");

    expect(prisma.notification.create).toHaveBeenCalledWith({
      data: expect.objectContaining({
        message:
          "Your Transcript of Records, Good Moral Certificate request is ready for pickup.",
      }),
    });
    expect(sendDocumentRequestStatusEmailMock).toHaveBeenCalledWith(
      expect.objectContaining({
        documentNames: ["Transcript of Records", "Good Moral Certificate"],
      }),
    );
  });

  it("still succeeds when email delivery returns sent=false", async () => {
    findUniqueMock.mockResolvedValue(baseRequest);
    transactionMock.mockResolvedValue([{}, {}]);
    sendDocumentRequestStatusEmailMock.mockResolvedValue({
      sent: false,
      reason: "Email service is not configured",
    });

    const result = await updateRequestStatus("req_1", "Processing");

    expect(result).toEqual({ success: true, emailSent: false });
    expect(transactionMock).toHaveBeenCalledTimes(1);
  });

  it("skips duplicate update and email when already in target status", async () => {
    findUniqueMock.mockResolvedValue({ ...baseRequest, status: "Processing" });

    const result = await updateRequestStatus("req_1", "Processing");

    expect(result).toEqual({ success: true, emailSent: false });
    expect(transactionMock).not.toHaveBeenCalled();
    expect(sendDocumentRequestStatusEmailMock).not.toHaveBeenCalled();
  });

  it("blocks completing an unpaid request without sending email", async () => {
    findUniqueMock.mockResolvedValue({
      ...baseRequest,
      status: "Ready",
      payment: { status: "Pending" },
    });

    await expect(updateRequestStatus("req_1", "Completed")).rejects.toThrow(
      "Mark the payment as paid before completing this request.",
    );
    expect(transactionMock).not.toHaveBeenCalled();
    expect(sendDocumentRequestStatusEmailMock).not.toHaveBeenCalled();
  });
});

describe("rejectRequest", () => {
  it("rejects the request, creates notification, and sends rejection email", async () => {
    findUniqueMock.mockResolvedValue(baseRequest);
    const tx = {
      documentRequest: { update: vi.fn() },
      payment: {
        findUnique: vi
          .fn()
          .mockResolvedValue({ status: "Pending", amount: 200 }),
        updateMany: vi.fn().mockResolvedValue({ count: 1 }),
      },
      paymentEvent: { createMany: vi.fn() },
      notification: { create: vi.fn() },
      appointment: {
        findUnique: vi.fn().mockResolvedValue(null),
        update: vi.fn(),
      },
    };
    transactionMock.mockImplementation(
      async (callback: (transaction: typeof tx) => Promise<void>) =>
        callback(tx),
    );

    const result = await rejectRequest("req_1", "  Incomplete clearance  ");

    expect(result).toEqual({ success: true, emailSent: true });
    expect(tx.documentRequest.update).toHaveBeenCalledWith({
      where: { id: "req_1" },
      data: { status: "Rejected", declineReason: "Incomplete clearance" },
    });
    expect(tx.notification.create).toHaveBeenCalledWith({
      data: {
        studentProfileId: "sp_1",
        title: "Request Rejected",
        message:
          "Your request for Transcript of Records was rejected. Reason: Incomplete clearance",
        type: "REJECTED",
        relatedEntityType: "document_request",
        relatedEntityId: "req_1",
      },
    });
    expect(sendDocumentRequestStatusEmailMock).toHaveBeenCalledWith({
      to: "student@example.com",
      studentName: "Juan Dela Cruz",
      requestId: "req_1",
      documentNames: ["Transcript of Records"],
      referenceNumber: "OCC-2026-0042",
      status: "Rejected",
      declineReason: "Incomplete clearance",
    });
  });

  it("rejects empty reasons before querying the database", async () => {
    await expect(rejectRequest("req_1", "   ")).rejects.toThrow(
      "Rejection reason is required.",
    );
    expect(findUniqueMock).not.toHaveBeenCalled();
    expect(sendDocumentRequestStatusEmailMock).not.toHaveBeenCalled();
  });

  it("cancels a scheduled appointment and clears the request link", async () => {
    findUniqueMock.mockResolvedValue(baseRequest);
    const tx = {
      documentRequest: { update: vi.fn() },
      payment: {
        findUnique: vi
          .fn()
          .mockResolvedValue({ status: "Pending", amount: 200 }),
        updateMany: vi.fn().mockResolvedValue({ count: 1 }),
      },
      paymentEvent: { createMany: vi.fn() },
      notification: { create: vi.fn() },
      appointment: {
        findUnique: vi
          .fn()
          .mockResolvedValue({ id: "appt_1", status: "Scheduled" }),
        update: vi.fn(),
      },
    };
    transactionMock.mockImplementation(
      async (callback: (transaction: typeof tx) => Promise<void>) =>
        callback(tx),
    );

    await rejectRequest("req_1", "Incomplete clearance");

    expect(tx.appointment.update).toHaveBeenCalledWith({
      where: { id: "appt_1" },
      data: { status: "Cancelled", notes: "Cancelled: request rejected" },
    });
    expect(tx.documentRequest.update).toHaveBeenCalledWith({
      where: { id: "req_1" },
      data: { appointmentId: null },
    });
    expect(tx.notification.create).toHaveBeenCalledWith({
      data: {
        studentProfileId: "sp_1",
        title: "Appointment Cancelled",
        message:
          "Your appointment for Transcript of Records was cancelled because the request was rejected.",
        type: "APPOINTMENT_CANCELLED",
        relatedEntityType: "appointment",
        relatedEntityId: "appt_1",
      },
    });
  });
});
