import { expect, it, vi } from "vitest";
import { getRequestFlow } from "./flow-data";
import { getEditOptions } from "./edit-options";

const { findFirst, findMany, catalog, completion } = vi.hoisted(() => ({
  findFirst: vi.fn(),
  findMany: vi.fn(async (): Promise<{ items: { documentTypeId: string }[] }[]> => []),
  catalog: vi.fn(
    async (): Promise<
      { id: string; name: string; description: string | null; price: number }[]
    > => [],
  ),
  completion: vi.fn(),
}));

vi.mock("@/lib/prisma", () => ({
  default: { documentRequest: { findFirst, findMany } },
}));
vi.mock("@/lib/document-catalog", () => ({ getActiveDocumentTypes: catalog }));
vi.mock("@/lib/request-confirmation", () => ({
  checkoutState: (payment: {
    currentAttemptId?: string | null;
    currentAttempt?: { state: string } | null;
    providerCheckoutId?: string | null;
  }) =>
    payment.currentAttempt?.state ??
    (payment.currentAttemptId || payment.providerCheckoutId ? "UNKNOWN" : "NONE"),
}));
vi.mock("../../student-render", () => ({
  requireStudentForRender: async () => ({ user: { id: "student" } }),
  getProfileCompletion: completion,
}));

it("redirects incomplete profiles before reading requests", async () => {
  completion.mockResolvedValueOnce(false);
  await expect(getRequestFlow("r1")).rejects.toMatchObject({
    digest: expect.stringContaining("/dashboard/onboarding"),
  });
  expect(findFirst).not.toHaveBeenCalled();
});

it("limits the lookup to the current student and handles missing requests", async () => {
  completion.mockResolvedValueOnce(true);
  findFirst.mockResolvedValueOnce(null);
  expect(await getRequestFlow("r2")).toBeNull();
  expect(findFirst).toHaveBeenCalledWith(expect.objectContaining({
    where: { id: "r2", userId: "student" },
  }));
});

function requestRow(overrides: Record<string, unknown> = {}) {
  return {
    id: "r1",
    revision: 3,
    referenceNumber: "OCC-2026-0001",
    totalPrice: 300,
    status: "Pending",
    declineReason: null,
    createdAt: new Date("2026-01-01"),
    items: [
      {
        documentTypeId: "1",
        unitPrice: 300,
        documentType: { name: "Diploma" },
      },
    ],
    payment: {
      id: "p1",
      amount: 300,
      status: "Pending",
      channel: "GCASH",
      method: "Online",
      cashConfirmed: false,
      currentAttemptId: null,
      currentAttempt: null,
      providerCheckoutId: null,
      failureReason: null,
      paidAt: null,
    },
    appointment: null,
    ...overrides,
  };
}

it("active checkout offers resume or end and locks edits and cancellation", async () => {
  completion.mockResolvedValueOnce(true);
  findFirst.mockResolvedValueOnce(
    requestRow({
      payment: {
        id: "p1",
        amount: 300,
        status: "Pending",
        channel: "GCASH",
        method: "Online",
        cashConfirmed: false,
        currentAttemptId: "a1",
        currentAttempt: { state: "ACTIVE" },
        providerCheckoutId: "cs_1",
        failureReason: null,
        paidAt: null,
      },
    }),
  );
  expect(await getRequestFlow("r1")).toMatchObject({
    revision: 3,
    checkout: "ACTIVE",
    payment: { currentAttemptId: "a1" },
    canEdit: false,
    canCancel: false,
  });
});

it("unknown checkout shows refresh only and stays locked", async () => {
  completion.mockResolvedValueOnce(true);
  findFirst.mockResolvedValueOnce(
    requestRow({
      payment: {
        id: "p1",
        amount: 300,
        status: "Pending",
        channel: "GCASH",
        method: "Online",
        cashConfirmed: false,
        currentAttemptId: "a1",
        currentAttempt: { state: "UNKNOWN" },
        providerCheckoutId: "cs_1",
        failureReason: null,
        paidAt: null,
      },
    }),
  );
  expect(await getRequestFlow("r1")).toMatchObject({
    checkout: "UNKNOWN",
    canEdit: false,
    canCancel: false,
  });
});

it("expired checkout unlocks edits and cancellation", async () => {
  completion.mockResolvedValueOnce(true);
  findFirst.mockResolvedValueOnce(
    requestRow({
      payment: {
        id: "p1",
        amount: 300,
        status: "Failed",
        channel: "GCASH",
        method: "Online",
        cashConfirmed: false,
        currentAttemptId: "a1",
        currentAttempt: { state: "INACTIVE" },
        providerCheckoutId: "cs_1",
        failureReason: "Checkout session expired",
        paidAt: null,
      },
    }),
  );
  catalog.mockClear();
  findMany.mockClear();
  const flow = await getRequestFlow("r1");
  expect(flow).toMatchObject({
    checkout: "INACTIVE",
    canEdit: true,
    canCancel: true,
    studentId: "student",
  });
  expect(catalog).not.toHaveBeenCalled();
  expect(findMany).not.toHaveBeenCalled();
});

it("loads options only for the current editable revision, excluding this request", async () => {
  completion.mockResolvedValueOnce(true);
  findFirst.mockResolvedValueOnce(requestRow());
  catalog.mockResolvedValueOnce([
    { id: "1", name: "Diploma", description: null, price: 300 },
  ]);
  findMany.mockResolvedValueOnce([
    { items: [{ documentTypeId: "2" }] },
    { items: [{ documentTypeId: "2" }, { documentTypeId: "3" }] },
  ]);
  expect(await getEditOptions("r1", 3)).toMatchObject({
    documentTypes: [{ id: "1", name: "Diploma", price: 300 }],
    blockedDocumentTypeIds: ["2", "3"],
  });
  expect(catalog).toHaveBeenCalledWith();
  expect(findMany).toHaveBeenCalledWith(expect.objectContaining({
    where: expect.objectContaining({ userId: "student", id: { not: "r1" } }),
  }));
});

it("skips edit reads for missing, stale or locked requests", async () => {
  catalog.mockClear();
  findMany.mockClear();
  for (const row of [null, requestRow({ revision: 4 }), requestRow({ status: "Cancelled" })]) {
    completion.mockResolvedValueOnce(true);
    findFirst.mockResolvedValueOnce(row);
    expect(await getEditOptions("r1", 3)).toBeNull();
  }
  expect(catalog).not.toHaveBeenCalled();
  expect(findMany).not.toHaveBeenCalled();
});

it("cash switch retains lock", async () => {
  completion.mockResolvedValueOnce(true);
  findFirst.mockResolvedValueOnce(
    requestRow({
      payment: {
        id: "p1",
        amount: 300,
        status: "Pending",
        channel: "GCASH",
        method: "Online",
        cashConfirmed: true,
        currentAttemptId: null,
        currentAttempt: null,
        providerCheckoutId: null,
        failureReason: null,
        paidAt: null,
      },
    }),
  );
  expect(await getRequestFlow("r1")).toMatchObject({
    checkout: "NONE",
    canEdit: false,
    canCancel: true,
  });
});

it("legacy default cash without confirmation remains editable and cancellable", async () => {
  completion.mockResolvedValueOnce(true);
  findFirst.mockResolvedValueOnce(
    requestRow({
      revision: 0,
      payment: {
        id: "p1",
        amount: 300,
        status: "Pending",
        channel: null,
        method: "Cash",
        cashConfirmed: false,
        currentAttemptId: null,
        currentAttempt: null,
        providerCheckoutId: null,
        failureReason: null,
        paidAt: null,
      },
    }),
  );
  catalog.mockResolvedValueOnce([
    { id: "1", name: "Diploma", description: null, price: 300 },
  ]);
  findMany.mockResolvedValueOnce([]);
  expect(await getRequestFlow("r1")).toMatchObject({
    revision: 0,
    checkout: "NONE",
    canEdit: true,
    canCancel: true,
  });
});

it("paid proceeds to booking", async () => {
  completion.mockResolvedValueOnce(true);
  findFirst.mockResolvedValueOnce(
    requestRow({
      payment: {
        id: "p1",
        amount: 300,
        status: "Paid",
        channel: "GCASH",
        method: "Online",
        cashConfirmed: false,
        currentAttemptId: "a1",
        currentAttempt: { state: "COMPLETED" },
        providerCheckoutId: "cs_1",
        failureReason: null,
        paidAt: new Date("2026-01-02"),
      },
    }),
  );
  expect(await getRequestFlow("r1")).toMatchObject({
    steps: { details: true, payment: true, appointment: false },
    nextStep: "appointment",
    canEdit: false,
    canCancel: false,
  });
});

it("uses the scheduled appointment from the request without another lookup", async () => {
  completion.mockResolvedValueOnce(true);
  findFirst.mockResolvedValueOnce({
    id: "r3",
    items: [],
    createdAt: new Date("2026-01-01"),
    status: "Ready",
    payment: { status: "Pending", channel: "CASH" },
    appointment: {
      id: "a1", date: new Date("2026-01-02"), timeSlot: "AM", status: "Scheduled",
    },
  });
  expect(await getRequestFlow("r3")).toMatchObject({
    steps: { payment: true, appointment: true },
    appointment: { id: "a1", date: "2026-01-02" },
  });
});
