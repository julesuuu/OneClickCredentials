# Refunded Request End State Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Recording a payment refund also ends its document request as `Cancelled`, so neither the student card nor the admin record shows a refunded request stuck at “Submitted”.

**Architecture:** One guarded `documentRequest.updateMany` inside the existing refund transaction in `adminMarkPaymentRefunded` (same `notIn` terminal-guard pattern as student cancel), plus a one-off idempotent backfill script for rows already stuck. No schema change and no UI changes — `Cancelled` rendering already exists on student and admin surfaces.

**Tech Stack:** TypeScript, Next.js 16 server actions, Prisma 7 (`src/lib/prisma`), Vitest (mocked Prisma, following `src/app/(admin)/admin/requests/actions.test.ts`), `tsx` for scripts.

**Spec:** `docs/superpowers/specs/2026-12-11-refunded-request-end-state-design.md`

## Global Constraints

- Refund stays manual and admin-only: staff refund in Xendit/bank first, then record. No student self-service refund, no Xendit refund API call, no money movement in-app.
- No new request status, no schema change, no Prisma migration (`DocumentRequest.status` is a plain `String`).
- Terminal set for this feature is exactly `["Completed", "Rejected", "Cancelled"]` (already used in `src/lib/request-rules.ts:1-5`).
- Existing refund side effects unchanged: payment event, `PAYMENT_REFUNDED` notification + email, `Scheduled` appointment cancellation. No new “Request Cancelled” notification/email.
- A request already `Completed` when its payment is refunded stays `Completed`.

## Review Focus

- Refund recorded after pickup (`Completed` request, `Paid` payment): the cancel update must exclude `Completed` — history is not rewritten. Pinned in Task 1.
- Refund attempted on a non-`Paid` payment (`Pending`, `Failed`, `Refunded`, `Cancelled`), or a double-refund race where the in-transaction guarded payment update matches 0 rows: throws `Only paid payments can be refunded.` and the request status is untouched. Pinned in Task 1.
- Refund on a request with a `Scheduled` appointment: appointment still becomes `Cancelled` with notes `Cancelled: payment refunded`, `appointmentId` is cleared, *and* the request becomes `Cancelled` — both updates coexist in the transaction. Pinned in Task 1.
- Backfill run against a mixed database: only non-terminal requests with a `Refunded` payment flip; `Completed`+`Refunded` and `Pending`+`Paid` rows are untouched, and a second run reports 0. Pinned in Task 2.
- Cash payment (`Paid`, channel `CASH`) recorded as refunded: same `Cancelled` transition as a Xendit payment. Eligibility reads payment status only (`canRefund`) and the action never reads `channel`/`method`, so no channel-specific case exists; Task 1 tests pin the `Paid` path they share.

---

## File Structure

- Modify: `src/app/(admin)/admin/payments/actions.ts` — add the guarded request-status update in `adminMarkPaymentRefunded`’s transaction.
- Create: `src/app/(admin)/admin/payments/actions.test.ts` — first test file for this actions module (none exists today).
- Create: `scripts/backfill-refunded-requests.ts` — one-off, idempotent backfill (run pattern follows the `seed` script in `package.json`: `dotenv -e .env.local -- tsx …`).
- No UI, schema, or migration files change.

### Task 1: Cancel the request when a refund is recorded

**Files:**

- Create: `src/app/(admin)/admin/payments/actions.test.ts`
- Modify: `src/app/(admin)/admin/payments/actions.ts:78-101` (insert inside the `$transaction` callback, immediately after the `updated.count === 0` guard at lines 84–86)

**Interfaces:**

- Consumes: existing `adminMarkPaymentRefunded(paymentId: string): Promise<{ success: true }>` (unchanged signature and return), `canRefund` from `@/lib/payment-rules`.
- Produces: new side effect — `tx.documentRequest.updateMany({ where: { id: payment.documentRequestId, status: { notIn: ["Completed", "Rejected", "Cancelled"] } }, data: { status: "Cancelled" } })`, executed only after the guarded `Paid → Refunded` payment update succeeds.

- [ ] **Step 1: Write the failing test file**

Create `src/app/(admin)/admin/payments/actions.test.ts` with exactly this content (mocking pattern follows `src/app/(admin)/admin/requests/actions.test.ts`; `recordPaymentEvent` stays real and writes through the mocked `tx.paymentEvent.createMany`):

```ts
import { beforeEach, describe, expect, it, vi } from "vitest";
import prisma from "@/lib/prisma";
import { requireAdmin } from "@/lib/auth-guards";
import { sendStudentNotificationEmail } from "@/lib/email";
import { adminMarkPaymentRefunded } from "./actions";

vi.mock("@/lib/prisma", () => ({
  default: {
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
      name: "Juan Dela Cruz",
      studentProfile: {
        id: "sp_1",
        fullName: "Juan Dela Cruz",
        contactEmail: null,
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
    notification: { create: vi.fn() },
    appointment: {
      findUnique: vi
        .fn()
        .mockResolvedValue(
          appointmentStatus ? { id: "appt_1", status: appointmentStatus } : null,
        ),
      update: vi.fn(),
    },
  };
}

function useTx(tx: ReturnType<typeof makeTx>) {
  transactionMock.mockImplementation(
    async (callback: (transaction: typeof tx) => Promise<void>) => callback(tx),
  );
}

beforeEach(() => {
  vi.clearAllMocks();
  requireAdminMock.mockResolvedValue({
    user: { id: "admin_1", name: "Admin", email: "admin@example.com" },
  });
  sendEmailMock.mockResolvedValue({ sent: true, id: "email_1" });
});

describe("adminMarkPaymentRefunded", () => {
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
        where: { id: "pay_1", status: "Paid" },
        data: { status: "Refunded" },
      });
      expect(tx.documentRequest.updateMany).toHaveBeenCalledWith({
        where: {
          id: "req_1",
          status: { notIn: ["Completed", "Rejected", "Cancelled"] },
        },
        data: { status: "Cancelled" },
      });
    },
  );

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
  });

  it("still cancels a scheduled appointment and clears its link alongside cancelling the request", async () => {
    paymentFindUniqueMock.mockResolvedValue(basePayment);
    const tx = makeTx("Scheduled");
    useTx(tx);

    await adminMarkPaymentRefunded("pay_1");

    expect(tx.appointment.update).toHaveBeenCalledWith({
      where: { id: "appt_1" },
      data: { status: "Cancelled", notes: "Cancelled: payment refunded" },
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
```

- [ ] **Step 2: Run the test to verify it fails**

Run: `npx vitest run "src/app/(admin)/admin/payments/actions.test.ts"`
Expected: FAIL — `tx.documentRequest.updateMany` assertions fail (the update does not exist yet). The non-`Paid` rejection tests may already pass; the file overall must fail.

- [ ] **Step 3: Implement the guarded cancel update**

In `src/app/(admin)/admin/payments/actions.ts`, inside the `$transaction` callback, immediately after the `updated.count === 0` guard (currently lines 84–86) and before the `studentProfileId` notification block, insert:

```ts
    await tx.documentRequest.updateMany({
      where: {
        id: payment.documentRequestId,
        status: { notIn: ["Completed", "Rejected", "Cancelled"] },
      },
      data: { status: "Cancelled" },
    });
```

Nothing else in the function changes: the payment select, notification, payment event, appointment handling, and email stay as they are. The `updateMany` guard (not a read-then-update) is deliberate — it matches the student-cancel pattern in `src/app/(student)/dashboard/requests/actions.ts:384-390` and is race-safe.

- [ ] **Step 4: Run the test to verify it passes**

Run: `npx vitest run "src/app/(admin)/admin/payments/actions.test.ts"`
Expected: PASS (all tests in the file).

- [ ] **Step 5: Run the full suite and lint**

Run: `npm test`
Expected: PASS (entire Vitest suite, no regressions).

Run: `npm run lint`
Expected: clean (no errors).

- [ ] **Step 6: Commit**

```bash
git add "src/app/(admin)/admin/payments/actions.ts" "src/app/(admin)/admin/payments/actions.test.ts"
git commit -m "feat(payments): cancel request when refund is recorded"
```

### Task 2: Backfill script for already-stuck refunded requests

**Files:**

- Create: `scripts/backfill-refunded-requests.ts`

**Interfaces:**

- Consumes: `prisma.documentRequest.updateMany` (`src/lib/prisma` default export); `DocumentRequest.payment` optional relation via `paymentId` (`prisma/schema.prisma:184-185`).
- Produces: one-off CLI script; no code later tasks import. Run once per environment after Task 1 deploys.

- [ ] **Step 1: Write the script**

Create `scripts/backfill-refunded-requests.ts`:

```ts
import prisma from "../src/lib/prisma";

async function main() {
  const result = await prisma.documentRequest.updateMany({
    where: {
      status: { notIn: ["Completed", "Rejected", "Cancelled"] },
      payment: { is: { status: "Refunded" } },
    },
    data: { status: "Cancelled" },
  });
  console.log(`Cancelled ${result.count} refunded request(s).`);
}

main()
  .catch((error) => {
    console.error(error);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
```

- [ ] **Step 2: Lint the script**

Run: `npx eslint scripts/backfill-refunded-requests.ts`
Expected: clean (no errors).

- [ ] **Step 3: Run it twice against the development database**

Run: `npx dotenv -e .env.local -- tsx scripts/backfill-refunded-requests.ts`
Expected: prints `Cancelled N refunded request(s).` where N ≥ 0 matches the number of stuck rows in the dev database (0 is acceptable if none exist locally; the production run is where the count matters).

Run the same command again.
Expected: prints `Cancelled 0 refunded request(s).` — proves idempotency and that `Completed`+`Refunded` / `Pending`+`Paid` rows were not touched (they cannot match the `where` clause on either run).

If no database is reachable from the execution environment, record that the run was skipped and why; the script still ships, and the production runbook step is: deploy Task 1, then run this command once per environment.

- [ ] **Step 4: Commit**

```bash
git add scripts/backfill-refunded-requests.ts
git commit -m "chore(scripts): backfill refunded requests to Cancelled"
```

### Task 3: Manual verification of the fixed surfaces

**Files:** none (verification only; no commit).

**Interfaces:**

- Consumes: Tasks 1–2 (a request that is `Cancelled` with a `Refunded` payment).
- Produces: confirmation that existing `Cancelled` rendering carries the fix with zero UI changes.

- [ ] **Step 1: Student Transactions card**

Run: `npm run dev`, sign in as a student who owns a refunded, backfilled request, open `/dashboard/transactions`.
Expected: badge reads “Cancelled” (not “Submitted”), no progress strip, payment box reads `₱<amount> · Refunded`, pickup reads “Not scheduled”, no action buttons, and the card sorts with finished requests rather than at the top with live ones.

- [ ] **Step 2: Student request detail**

Open the same request’s detail page (`/dashboard/requests/<id>`).
Expected: banner reads “This request is cancelled — no further steps are available.”; payment and appointment steps are disabled.

- [ ] **Step 3: Admin request record**

As admin, open the same request in Admin → Requests.
Expected: status filter/badge shows `Cancelled`, and no next-action buttons are offered (no “Process request”, no Reject loop).
