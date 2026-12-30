import { expect, it, vi } from "vitest";
import { scheduleClosureEmails } from "./notification-email";

const { after, send, save } = vi.hoisted(() => ({
  after: vi.fn(), send: vi.fn(), save: vi.fn(),
}));
vi.mock("next/server", () => ({ after }));
vi.mock("@/lib/email", () => ({ sendClosureEmails: send }));
vi.mock("@/lib/prisma", () => ({
  default: { appointmentCancellation: { updateMany: save } },
}));

it("records each grouped email outcome only against its pending closure events", async () => {
  const message = {
    to: "student@example.org", studentName: "Student", subject: "Closure",
    title: "Closure", message: "Choose another date.", actionPath: "/dashboard/transactions",
  };
  send.mockResolvedValue(["failed", "accepted", "unconfirmed"]);
  scheduleClosureEmails([
    { ...message, cancellationIds: [10, 11] },
    { ...message, cancellationIds: [12] },
    { ...message, cancellationIds: [13] },
  ]);
  expect(send).not.toHaveBeenCalled();
  await after.mock.calls[0][0]();
  expect(save.mock.calls.map(([query]) => query)).toEqual(
    ["failed", "accepted", "unconfirmed"].map((closureEmail, index) => ({
      where: {
        id: { in: [[10, 11], [12], [13]][index] },
        source: "DATE_CLOSURE", closureEmail: "pending",
      },
      data: { closureEmail },
    })),
  );
});
