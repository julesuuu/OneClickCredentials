import { beforeEach, describe, expect, it, vi } from "vitest";
import prisma from "@/lib/prisma";
import { requireAdmin } from "@/lib/auth-guards";
import { sendDocumentRequestStatusEmail } from "@/lib/email";
import {
  findClaimRequest,
  getAdminRequestRecord,
  rejectRequest,
  updateRequestStatus,
} from "./actions";

vi.mock("server-only", () => ({}));
vi.mock("@/lib/prisma", () => ({
  default: {
    user: { findUniqueOrThrow: vi.fn().mockResolvedValue({ name: "Lead" }) },
    appointment: { updateMany: vi.fn(), findUnique: vi.fn() },
    documentRequest: {
      findUnique: vi.fn(),
      updateMany: vi.fn(),
    },
    notification: {
      create: vi.fn(),
    },
    $transaction: vi.fn(),
    $queryRaw: vi.fn(),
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
  revision: 2,
  status: "Pending",
  payment: { id: "pay_1", status: "Pending" },
  referenceNumber: "OCC-2026-0042",
  items: [{ documentType: { name: "Transcript of Records" } }],
  user: {
    email: "student@example.com",
    emailVerified: true,
    name: "Juan Dela Cruz",
    studentProfile: {
      id: "sp_1",
      fullName: "Juan Dela Cruz",
    },
  },
};

beforeEach(() => {
  vi.clearAllMocks();
  vi.mocked(prisma.appointment.findUnique).mockResolvedValue(null);
  vi.mocked(prisma.documentRequest.updateMany).mockResolvedValue({ count: 1 });
  transactionMock.mockImplementation(async (run) => run(prisma));
  requireAdminMock.mockResolvedValue({
    session: { impersonatedBy: null },
    user: { id: "admin_1", role: "admin", name: "Admin", email: "admin@example.com" },
  });
  sendDocumentRequestStatusEmailMock.mockResolvedValue({
    sent: true,
    id: "email_1",
  });
});

describe("getAdminRequestRecord", () => {
  it("requires staff access and only looks up exact claim references", async () => {
    requireAdminMock.mockRejectedValueOnce(new Error("Forbidden"));
    await expect(findClaimRequest("OCC-2026-0042")).rejects.toThrow("Forbidden");
    expect(await findClaimRequest("https://example.org")).toBeNull();
    expect(findUniqueMock).not.toHaveBeenCalled();
    findUniqueMock.mockResolvedValueOnce({ id: "req_1" });
    expect(await findClaimRequest("OCC-2026-0042")).toEqual({ id: "req_1" });
    expect(findUniqueMock).toHaveBeenCalledWith({
      where: { referenceNumber: "OCC-2026-0042" }, select: { id: true },
    });
  });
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
  it("saves the status and in-app notice but skips unverified email", async () => {
    findUniqueMock.mockResolvedValueOnce({
      ...baseRequest,
      user: { ...baseRequest.user, emailVerified: false },
    });
    expect(await updateRequestStatus("req_1", "Processing", 2)).toEqual({
      success: true, emailSent: false, emailOutcome: "skipped",
    });
    expect(prisma.notification.create).toHaveBeenCalledOnce();
    expect(sendDocumentRequestStatusEmailMock).not.toHaveBeenCalled();
  });

  it("rejects processing when documents changed since staff opened the record", async () => {
    findUniqueMock.mockResolvedValue(baseRequest);
    await expect(updateRequestStatus("req_1", "Processing", 1)).rejects.toThrow("Refresh");
    expect(transactionMock).not.toHaveBeenCalled();
  });

  it.each([
    ["Pending", "Ready"], ["Pending", "Completed"], ["Processing", "Completed"],
    ["Ready", "Processing"], ["Processing", "Pending"], ["Ready", "Rejected"],
    ["Pending", "Cancelled"], ["Pending", "Unknown"], ["Unknown", "Ready"],
    ["Completed", "Processing"], ["Cancelled", "Ready"], ["Rejected", "Processing"],
  ])("blocks %s → %s even with a paid payment", async (from, to) => {
    findUniqueMock.mockResolvedValue({ ...baseRequest, status: from, payment: { status: "Paid" } });
    await expect(updateRequestStatus("req_1", to, 2)).rejects.toThrow("Invalid request transition");
    expect(transactionMock).not.toHaveBeenCalled();
    expect(sendDocumentRequestStatusEmailMock).not.toHaveBeenCalled();
  });

  it("refuses completion when the pickup check was omitted", async () => {
    findUniqueMock.mockResolvedValue({ ...baseRequest, status: "Ready", payment: { status: "Paid" } });
    await expect(updateRequestStatus("req_1", "Completed", 2)).rejects.toThrow("Refresh");
    expect(transactionMock).not.toHaveBeenCalled();
  });

  it("requires a paid payment at the time of completion", async () => {
    findUniqueMock.mockResolvedValue({ ...baseRequest, status: "Ready", payment: { status: "Paid" } });
    await updateRequestStatus("req_1", "Completed", 2, null);
    expect(prisma.documentRequest.updateMany).toHaveBeenCalledWith({
      where: {
        id: "req_1", revision: 2, status: "Ready",
        payment: { is: { status: "Paid", reviewRequired: false } },
        appointment: { isNot: { status: "Scheduled" } },
      },
      data: { status: "Completed" },
    });
  });

  it("does not notify when another writer changed the request", async () => {
    findUniqueMock.mockResolvedValue(baseRequest);
    vi.mocked(prisma.documentRequest.updateMany).mockResolvedValueOnce({ count: 0 });
    await expect(updateRequestStatus("req_1", "Processing", 2)).rejects.toThrow("Refresh");
    expect(prisma.notification.create).not.toHaveBeenCalled();
    expect(sendDocumentRequestStatusEmailMock).not.toHaveBeenCalled();
  });

  it("updates status, creates in-app notification, and sends status email", async () => {
    findUniqueMock.mockResolvedValue({ ...baseRequest, status: "Processing" });

    const result = await updateRequestStatus("req_1", "Ready", 2);

    expect(result).toEqual({ success: true, emailSent: true, emailOutcome: "accepted" });
    expect(transactionMock).toHaveBeenCalledTimes(1);
    expect(prisma.documentRequest.updateMany).toHaveBeenCalledWith({
      where: { id: "req_1", revision: 2, status: "Processing" },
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

  it("includes a booking that was added before the Ready update acquired the lock", async () => {
    findUniqueMock.mockResolvedValue({ ...baseRequest, status: "Processing" });
    vi.mocked(prisma.appointment.findUnique, { partial: true }).mockResolvedValueOnce({
      status: "Scheduled",
      date: new Date("2026-12-12T00:00:00.000Z"),
      timeSlot: "PM",
    });

    await updateRequestStatus("req_1", "Ready", 2);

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
        status: "Processing",
        appointment: { status: "Scheduled", date: new Date("2026-12-12"), timeSlot: "AM" },
      });
      vi.mocked(prisma.appointment.findUnique, { partial: true }).mockResolvedValueOnce({
        status, date: new Date("2026-12-12"), timeSlot: "AM",
      });
      await updateRequestStatus("req_1", "Ready", 2);
      expect(sendDocumentRequestStatusEmailMock).toHaveBeenCalledWith(
        expect.objectContaining({ status: "Ready", appointment: null }),
      );
    },
  );

  it("summarises multiple documents in the notification", async () => {
    findUniqueMock.mockResolvedValue({
      ...baseRequest,
      status: "Processing",
      items: [
        { documentType: { name: "Transcript of Records" } },
        { documentType: { name: "Good Moral Certificate" } },
      ],
    });

    await updateRequestStatus("req_1", "Ready", 2);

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

  it.each(["skipped", "failed", "unconfirmed"])("preserves the update when email is %s", async (failure) => {
    findUniqueMock.mockResolvedValue(baseRequest);
    sendDocumentRequestStatusEmailMock.mockResolvedValue({
      sent: false,
      failure,
      reason: "Private provider details",
    });

    const result = await updateRequestStatus("req_1", "Processing", 2);

    expect(result).toEqual({ success: true, emailSent: false, emailOutcome: failure });
    expect(sendDocumentRequestStatusEmailMock).toHaveBeenCalledTimes(1);
    expect(transactionMock).toHaveBeenCalledTimes(1);
  });

  it("skips duplicate update and email when already in target status", async () => {
    findUniqueMock.mockResolvedValue({ ...baseRequest, status: "Processing" });

    const result = await updateRequestStatus("req_1", "Processing", 2);

    expect(result).toEqual({ success: true, emailSent: false, emailOutcome: "unchanged" });
    expect(transactionMock).not.toHaveBeenCalled();
    expect(sendDocumentRequestStatusEmailMock).not.toHaveBeenCalled();
  });

  it("blocks completing an unpaid request without sending email", async () => {
    findUniqueMock.mockResolvedValue({
      ...baseRequest,
      status: "Ready",
      payment: { status: "Pending" },
    });

    await expect(updateRequestStatus("req_1", "Completed", 2)).rejects.toThrow(
      "Mark the payment as paid before completing this request.",
    );
    expect(transactionMock).not.toHaveBeenCalled();
    expect(sendDocumentRequestStatusEmailMock).not.toHaveBeenCalled();
  });
});

describe("rejectRequest", () => {
  const stale = { success: false, error: expect.stringContaining("Refresh") };

  it("propagates authorization and unexpected transaction errors", async () => {
    requireAdminMock.mockRejectedValueOnce(new Error("Forbidden"));
    await expect(rejectRequest("req_1", "Missing ID", 2, "Pending")).rejects.toThrow("Forbidden");
    findUniqueMock.mockResolvedValue(baseRequest);
    transactionMock.mockRejectedValueOnce(new Error("Database unavailable"));
    await expect(rejectRequest("req_1", "Missing ID", 2, "Pending"))
      .rejects.toThrow("Database unavailable");
  });

  it("rejects a decision based on documents revised before the action started", async () => {
    findUniqueMock.mockResolvedValue(baseRequest);
    expect(await rejectRequest("req_1", "Missing ID", 1, "Pending")).toEqual(stale);
    expect(transactionMock).not.toHaveBeenCalled();
  });

  it("does not notify when the request or payment changed before rejection", async () => {
    findUniqueMock.mockResolvedValue({ ...baseRequest, payment: null });
    vi.mocked(prisma.documentRequest.updateMany).mockResolvedValueOnce({ count: 0 });
    expect(await rejectRequest("req_1", "Missing ID", 2, "Pending")).toEqual(stale);
    expect(prisma.documentRequest.updateMany).toHaveBeenCalledWith({
      where: { id: "req_1", revision: 2, status: "Pending", payment: { is: null } },
      data: { status: "Rejected", declineReason: "Missing ID" },
    });
    expect(prisma.notification.create).not.toHaveBeenCalled();
    expect(sendDocumentRequestStatusEmailMock).not.toHaveBeenCalled();
  });

  it("keeps a rejection committed if the email helper throws", async () => {
    findUniqueMock.mockResolvedValue({ ...baseRequest, payment: null });
    const tx = {
      documentRequest: { updateMany: vi.fn().mockResolvedValue({ count: 1 }) },
      notification: { create: vi.fn() },
      appointment: { findUnique: vi.fn().mockResolvedValue(null) },
    };
    transactionMock.mockImplementationOnce((run) => run(tx));
    sendDocumentRequestStatusEmailMock.mockRejectedValueOnce(new Error("Timeout"));
    const log = vi.spyOn(console, "error").mockImplementation(() => {});
    try {
      await expect(rejectRequest("req_1", "Missing ID", 2, "Pending")).resolves.toEqual({
        success: true, emailSent: false, emailOutcome: "unconfirmed",
      });
      expect(transactionMock).toHaveBeenCalledTimes(1);
      expect(tx.documentRequest.updateMany).toHaveBeenCalledTimes(1);
      expect(sendDocumentRequestStatusEmailMock).toHaveBeenCalledTimes(1);
    } finally {
      log.mockRestore();
    }
  });

  it.each(["Processing", "Ready"])("allows unpaid rejection from %s", async (status) => {
    findUniqueMock.mockResolvedValue({ ...baseRequest, status, payment: null });
    const tx = {
      documentRequest: { updateMany: vi.fn().mockResolvedValue({ count: 1 }) },
      notification: { create: vi.fn() },
      appointment: { findUnique: vi.fn().mockResolvedValue(null) },
    };
    transactionMock.mockImplementationOnce((run) => run(tx));
    await expect(rejectRequest("req_1", "Missing ID", 2, status)).resolves.toEqual({
      success: true, emailSent: true, emailOutcome: "accepted",
    });
  });

  it.each(["Completed", "Rejected", "Cancelled", "Unknown"])(
    "cannot reject a %s request", async (status) => {
      findUniqueMock.mockResolvedValue({ ...baseRequest, status });
      expect(await rejectRequest("req_1", "Missing ID", 2, status)).toEqual({
        success: false, error: expect.stringContaining("cannot be rejected"),
      });
      expect(transactionMock).not.toHaveBeenCalled();
      expect(sendDocumentRequestStatusEmailMock).not.toHaveBeenCalled();
    },
  );

  it.each(["Paid", "Refunded"])("blocks rejection for %s payments", async (status) => {
    findUniqueMock.mockResolvedValue({ ...baseRequest, payment: { status } });
    expect(await rejectRequest("req_1", "Missing ID", 2, "Pending")).toEqual({
      success: false, error: expect.stringContaining("cannot be rejected"),
    });
    expect(transactionMock).not.toHaveBeenCalled();
  });

  it("rolls back rejection when payment cancellation loses a race", async () => {
    findUniqueMock.mockResolvedValue(baseRequest);
    const tx = {
      documentRequest: { updateMany: vi.fn().mockResolvedValue({ count: 1 }) },
      payment: {
        findUnique: vi.fn().mockResolvedValue({ status: "Pending", amount: 200 }),
        updateMany: vi.fn().mockResolvedValue({ count: 0 }),
      },
      notification: { create: vi.fn() },
    };
    transactionMock.mockImplementationOnce((run) => run(tx));
    expect(await rejectRequest("req_1", "Missing ID", 2, "Pending")).toEqual(stale);
    expect(tx.notification.create).not.toHaveBeenCalled();
    expect(sendDocumentRequestStatusEmailMock).not.toHaveBeenCalled();
  });

  it("rejects the request, creates notification, and sends rejection email", async () => {
    requireAdminMock.mockResolvedValueOnce({
      user: { id: "registrar", role: "admin" }, session: { impersonatedBy: "lead" },
    });
    findUniqueMock.mockResolvedValue(baseRequest);
    const tx = {
      documentRequest: { updateMany: vi.fn().mockResolvedValue({ count: 1 }) },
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

    const result = await rejectRequest("req_1", "  Incomplete clearance  ", 2, "Pending");

    expect(tx.paymentEvent.createMany.mock.calls[0][0].data[0]).toMatchObject({
      actorUserId: "lead", actorName: "Lead", metadata: { effectiveUserId: "registrar" },
    });
    expect(result).toEqual({ success: true, emailSent: true, emailOutcome: "accepted" });
    expect(tx.documentRequest.updateMany).toHaveBeenCalledWith({
      where: { id: "req_1", revision: 2, status: "Pending", payment: { is: { id: "pay_1", status: "Pending" } } },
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
    expect(await rejectRequest("req_1", "   ", 2, "Pending")).toEqual({
      success: false, error: "Rejection reason is required.",
    });
    expect(findUniqueMock).not.toHaveBeenCalled();
    expect(sendDocumentRequestStatusEmailMock).not.toHaveBeenCalled();
  });

  it("cancels a scheduled appointment and clears the request link", async () => {
    findUniqueMock.mockResolvedValue(baseRequest);
    const tx = {
      documentRequest: { update: vi.fn(), updateMany: vi.fn().mockResolvedValue({ count: 1 }) },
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
        update: vi.fn().mockResolvedValue({
          id: "appt_1", documentRequestId: "req_1", date: new Date("2027-03-18"), timeSlot: "AM",
        }),
      },
      appointmentCancellation: { create: vi.fn() },
    };
    transactionMock.mockImplementation(
      async (callback: (transaction: typeof tx) => Promise<void>) =>
        callback(tx),
    );

    await rejectRequest("req_1", "Incomplete clearance", 2, "Pending");

    expect(tx.appointment.update).toHaveBeenCalledWith({
      where: { id: "appt_1", status: "Scheduled" },
      data: { status: "Cancelled", notes: "Cancelled: request rejected" },
    });
    expect(tx.appointmentCancellation.create).toHaveBeenCalledWith({
      data: expect.objectContaining({
        appointmentId: "appt_1", actorUserId: "admin_1", source: "REQUEST_REJECTION",
        reason: "Incomplete clearance",
      }),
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
