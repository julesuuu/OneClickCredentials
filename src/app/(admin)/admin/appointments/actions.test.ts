import { beforeEach, expect, it, vi } from "vitest";
import { setAppointmentDate, updateAppointmentStatus } from "./actions";

const mocks = vi.hoisted(() => ({
  requireAdmin: vi.fn(),
  findUnique: vi.fn(),
  updateMany: vi.fn(),
  history: vi.fn(),
  unlink: vi.fn(),
  notify: vi.fn(),
  email: vi.fn(),
}));

vi.mock("server-only", () => ({}));
vi.mock("@/lib/auth-guards", () => ({ requireAdmin: mocks.requireAdmin }));
vi.mock("../notification-email", () => ({ scheduleNotificationEmail: mocks.email }));
vi.mock("@/lib/prisma", () => ({
  default: {
    appointment: { findUnique: mocks.findUnique },
    $transaction: (run: (tx: unknown) => Promise<boolean>) =>
      run({
        $queryRaw: vi.fn(),
        appointment: { updateMany: mocks.updateMany },
        appointmentCancellation: { create: mocks.history },
        documentRequest: { update: mocks.unlink },
        notification: { create: mocks.notify },
      }),
  },
}));

const updatedAt = new Date("2026-01-01T10:00:00.000Z");
const options = { expectedUpdatedAt: updatedAt.toISOString(), reason: "Office closed" };
const appointment = {
  id: "a",
  status: "Scheduled",
  updatedAt,
  date: new Date("2026-01-02"),
  timeSlot: "AM",
  documentRequestId: "request",
  documentRequest: {
    referenceNumber: "OCC-01",
    items: [{ documentType: { name: "Diploma" } }],
    user: { email: "student@example.com", emailVerified: true, studentProfile: { id: "student" } },
  },
};

beforeEach(() => {
  vi.resetAllMocks();
  mocks.requireAdmin.mockResolvedValue({
    session: { impersonatedBy: null },
    user: { id: "staff", name: "Alex Santos", role: "admin" },
  });
  mocks.findUnique.mockResolvedValue(appointment);
  mocks.updateMany.mockResolvedValue({ count: 1 });
});

it("requires admin access before reviewing a date", async () => {
  mocks.requireAdmin.mockRejectedValueOnce(new Error("Forbidden"));
  await expect(setAppointmentDate("2026-01-02", false)).rejects.toThrow("Forbidden");
});

it("checks admin access before looking up a booking", async () => {
  mocks.requireAdmin.mockRejectedValueOnce(new Error("Forbidden"));
  await expect(updateAppointmentStatus("a", "Cancelled", options)).rejects.toThrow("Forbidden");
  expect(mocks.findUnique).not.toHaveBeenCalled();
});

it("rejects unsupported status values before writing", async () => {
  // @ts-expect-error Server action arguments can arrive outside the TypeScript union.
  await expect(updateAppointmentStatus("a", "Pending", options)).rejects.toThrow("Invalid");
  expect(mocks.updateMany).not.toHaveBeenCalled();
});

it("leaves a student reschedule intact when the admin reviewed an older version", async () => {
  mocks.findUnique.mockResolvedValueOnce({ ...appointment, updatedAt: new Date("2026-01-03") });
  expect(await updateAppointmentStatus("a", "Cancelled", options)).toEqual({ success: false });
  expect(mocks.updateMany).not.toHaveBeenCalled();
  expect(mocks.email).not.toHaveBeenCalled();
});

it("does not unlink or notify if another writer wins after the lookup", async () => {
  mocks.updateMany.mockResolvedValueOnce({ count: 0 });
  expect(await updateAppointmentStatus("a", "Cancelled", options)).toEqual({ success: false });
  expect(mocks.updateMany).toHaveBeenCalledWith({
    where: { id: "a", status: "Scheduled", updatedAt },
    data: { status: "Cancelled", notes: "Cancelled by admin: Office closed" },
  });
  expect(mocks.unlink).not.toHaveBeenCalled();
  expect(mocks.history).not.toHaveBeenCalled();
  expect(mocks.notify).not.toHaveBeenCalled();
  expect(mocks.email).not.toHaveBeenCalled();
});

it("unlinks and notifies once after a successful cancellation", async () => {
  expect(await updateAppointmentStatus("a", "Cancelled", options)).toEqual({ success: true });
  expect(mocks.history).toHaveBeenCalledWith({
    data: {
      appointmentId: "a", documentRequestId: "request", date: appointment.date,
      timeSlot: "AM", source: "REGISTRAR", reason: options.reason,
      actorName: "Alex Santos", actorUserId: "staff", actorRole: "admin",
    },
  });
  expect(mocks.unlink).toHaveBeenCalledWith({
    where: { id: "request" },
    data: { appointmentId: null },
  });
  expect(mocks.notify).toHaveBeenCalledTimes(1);
  expect(mocks.email).toHaveBeenCalledTimes(1);
  expect(JSON.stringify(mocks.email.mock.calls)).not.toContain("Alex Santos");
  expect(JSON.stringify(mocks.notify.mock.calls)).not.toContain("Alex Santos");
});

it("treats a blank reason as absent and ignores client-supplied attribution", async () => {
  const input = { ...options, reason: "  ", actorUserId: "other", actorRole: "user" };
  await updateAppointmentStatus("a", "Cancelled", input);
  expect(mocks.history).toHaveBeenCalledWith({
    data: expect.objectContaining({ reason: null, actorUserId: "staff", actorRole: "admin" }),
  });
});

it("rejects oversized cancellation reasons before writing", async () => {
  await expect(updateAppointmentStatus("a", "Cancelled", {
    ...options, reason: "a".repeat(501),
  })).rejects.toThrow();
  expect(mocks.updateMany).not.toHaveBeenCalled();
  expect(mocks.history).not.toHaveBeenCalled();
});
