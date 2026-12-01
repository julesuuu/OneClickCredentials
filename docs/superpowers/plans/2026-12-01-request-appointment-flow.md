# Request → Payment → Appointment Flow — Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Replace three unrelated screens with one resumable per-request stepper — Details → Payment → Appointment — gated on the payment channel, with admin-controlled pickup dates.

**Architecture:** Pure rules in `src/lib/appointment-rules.ts` are called by both server actions and UI. A server-only `flow-data.ts` composes the three step predicates; `RequestFlow.tsx` renders one step at a time. Booking writes both sides of the `DocumentRequest` ↔ `Appointment` link, and rebooks a `Cancelled` row in place.

**Tech Stack:** Next.js 16 App Router, React server components + server actions, Prisma 7, PostgreSQL, Tailwind/shadcn, Vitest, Resend + `@react-email/components`.

**Spec:** `docs/superpowers/specs/2026-11-29-request-payment-appointment-flow-design.md`

**Prerequisite:** `docs/superpowers/plans/2026-12-01-xendit-payments.md` is implemented. It provides `Payment.channel`, `startOnlinePayment(paymentId, channel)`, `crow` cancellation, and the success-page confirmation.

**Deviation from the spec's order:** these phases run **rules → stepper → admin → email**, not the spec's stepper-before-rules order. The stepper's step 3 calls `createAppointment`, so booking must already understand `channel` and open dates or phase 2 would ship a broken button.

---

## File Structure

| File | Responsibility |
|---|---|
| `prisma/schema.prisma` | `AppointmentDate` model |
| `src/lib/appointment-rules.ts` | Window, gating, date parsing — pure |
| `src/lib/appointment-rules.test.ts` | Rules coverage |
| `src/app/(student)/dashboard/requests/[id]/flow-data.ts` | Server-only request query + step composition |
| `src/app/(student)/dashboard/requests/[id]/flow-types.ts` | Serializable view types shared with client components |
| `src/app/(student)/dashboard/requests/[id]/page.tsx` | Server entry, `notFound()`, deep-link clamping |
| `src/app/(student)/dashboard/requests/[id]/RequestFlow.tsx` | Stepper shell + step switching |
| `…/[id]/DetailsStep.tsx` | Read-only summary |
| `…/[id]/PaymentStep.tsx` | Four-card channel picker |
| `…/[id]/AppointmentStep.tsx` | Calendar + slot + confirm |
| `src/app/(student)/dashboard/requests/flow-actions.ts` | `selectCashPayment`, `getAvailableAppointmentDates` |
| `src/components/dashboard/flow-step-indicator.tsx` | Stepper header |
| `src/app/(admin)/admin/appointments/AppointmentsTabs.tsx` | Appointments / Availability tabs |
| `src/app/(admin)/admin/appointments/AvailabilityManager.tsx` | Open/close calendar |
| `src/lib/email.ts` | Resend wrapper |
| `src/components/emails/*.tsx` | Four templates |

---

## Phase 1 — Data and rules

### Task 1: `AppointmentDate` model and backfill

**Files:**
- Modify: `prisma/schema.prisma`
- Create: `prisma/migrations/20261201120000_appointment_dates/migration.sql`

- [ ] **Step 1: Add the model**

Append to `prisma/schema.prisma`:

```prisma
model AppointmentDate {
  id        String   @id @default(cuid())
  date      DateTime @unique
  isOpen    Boolean  @default(true)
  createdAt DateTime @default(now())
  updatedAt DateTime @updatedAt

  @@map("appointmentDate")
}
```

- [ ] **Step 2: Write the migration SQL**

Create `prisma/migrations/20261201120000_appointment_dates/migration.sql`:

```sql
CREATE TABLE "appointmentDate" (
    "id" TEXT NOT NULL,
    "date" TIMESTAMP(3) NOT NULL,
    "isOpen" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    CONSTRAINT "appointmentDate_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "appointmentDate_date_key" ON "appointmentDate"("date");

-- Existing bookings never set the reverse link, so the stepper and requests
-- list would misreport them as unbooked.
UPDATE "documentRequest" dr
SET "appointmentId" = a."id"
FROM "appointment" a
WHERE a."documentRequestId" = dr."id"
  AND dr."appointmentId" IS NULL;
```

- [ ] **Step 3: Apply**

This database has no migration history (all 18 earlier migrations show unapplied), so use the repo's push workflow:

```bash
npx prisma db push
```

Expected: `appointmentDate` created, client regenerated.

- [ ] **Step 4: Run the backfill**

`db push` does not run migration SQL. Execute the `UPDATE` through a throwaway script using the app client:

```ts
// /tmp/backfill.ts — run with: npx dotenv -e .env.local -- tsx /tmp/backfill.ts
import prisma from "/home/jules/Documents/OneClickCredentials/src/lib/prisma";

async function main() {
  const count = await prisma.$executeRawUnsafe(`
    UPDATE "documentRequest" dr
    SET "appointmentId" = a."id"
    FROM "appointment" a
    WHERE a."documentRequestId" = dr."id"
      AND dr."appointmentId" IS NULL
  `);
  console.log("linked", count);
  await prisma.$disconnect();
}

main();
```

Expected: prints `linked <n>`, then delete the script.

- [ ] **Step 5: Commit**

```bash
git add prisma/schema.prisma prisma/migrations
git commit -m "feat(appointments): add bookable date table"
```

---

### Task 2: Event vocabulary tests

`METHOD_SELECTED`, `student_flow`, the `method` namespace, and the `cash`
suffix were added by the Xendit plan. Only the assertion is missing.

**Files:**
- Modify: `src/lib/payment-events.test.ts`

- [ ] **Step 1: Add the test**

```ts
describe("flow event vocabulary", () => {
  it("accepts the cash selection type and source", () => {
    expect(PAYMENT_EVENT_TYPES).toContain("METHOD_SELECTED");
    expect(PAYMENT_EVENT_SOURCES).toContain("student_flow");
  });
});
```

Add `PAYMENT_EVENT_TYPES` and `PAYMENT_EVENT_SOURCES` to the import.

- [ ] **Step 2: Run**

```bash
npx vitest run src/lib/payment-events.test.ts
```

Expected: PASS, 7 tests.

- [ ] **Step 3: Commit**

```bash
git add src/lib/payment-events.test.ts
git commit -m "test(payments): cover student flow event vocabulary"
```

---

### Task 3: `appointment-rules.ts`

**Files:**
- Create: `src/lib/appointment-rules.test.ts`
- Create: `src/lib/appointment-rules.ts`

- [ ] **Step 1: Write the failing tests**

```ts
import { describe, expect, it } from "vitest";
import {
  APPOINTMENT_LEAD_DAYS,
  APPOINTMENT_MAX_DAYS,
  canBookAppointment,
  earliestBookableDate,
  isPaymentStepComplete,
  isTerminalRequest,
  isWithinBookingWindow,
  latestBookableDate,
  parseDateOnly,
} from "./appointment-rules";

const today = new Date(2026, 0, 15); // local 15 Jan 2026

describe("parseDateOnly", () => {
  it("returns local midnight", () => {
    const date = parseDateOnly("2026-02-01");
    expect(date.getFullYear()).toBe(2026);
    expect(date.getMonth()).toBe(1);
    expect(date.getDate()).toBe(1);
    expect(date.getHours()).toBe(0);
  });

  it.each(["", "2026-2-1", "not-a-date", "2026-02-31"])(
    "rejects %s",
    (value) => {
      expect(() => parseDateOnly(value)).toThrow();
    },
  );
});

describe("booking window", () => {
  it("starts exactly 7 days out", () => {
    expect(APPOINTMENT_LEAD_DAYS).toBe(7);
    expect(earliestBookableDate(today).getDate()).toBe(22);
    expect(isWithinBookingWindow(new Date(2026, 0, 22), today)).toBe(true);
    expect(isWithinBookingWindow(new Date(2026, 0, 21), today)).toBe(false);
  });

  it("ends exactly 90 days out", () => {
    expect(APPOINTMENT_MAX_DAYS).toBe(90);
    expect(latestBookableDate(today).getDate()).toBe(15);
    expect(isWithinBookingWindow(new Date(2026, 3, 15), today)).toBe(true);
    expect(isWithinBookingWindow(new Date(2026, 3, 16), today)).toBe(false);
  });
});

describe("isTerminalRequest", () => {
  it.each(["Rejected", "Cancelled", "Completed"])(
    "is terminal for a %s request",
    (requestStatus) => {
      expect(
        isTerminalRequest({ requestStatus, paymentStatus: "Paid" }),
      ).toBe(true);
    },
  );

  it.each(["Refunded", "Cancelled"])(
    "is terminal for a %s payment",
    (paymentStatus) => {
      expect(
        isTerminalRequest({ requestStatus: "Pending", paymentStatus }),
      ).toBe(true);
    },
  );

  it("is not terminal for an active request", () => {
    expect(
      isTerminalRequest({ requestStatus: "Pending", paymentStatus: "Paid" }),
    ).toBe(false);
  });
});

describe("isPaymentStepComplete", () => {
  it("is true for a paid payment", () => {
    expect(
      isPaymentStepComplete({ paymentStatus: "Paid", paymentChannel: null }),
    ).toBe(true);
  });

  it("is true for pending cash", () => {
    expect(
      isPaymentStepComplete({ paymentStatus: "Pending", paymentChannel: "CASH" }),
    ).toBe(true);
  });

  it.each([
    ["Pending", null],
    ["Pending", "GCASH"],
    ["Failed", "CASH"],
    ["Failed", "GCASH"],
    [null, "CASH"],
  ])("is false for %s / %s", (paymentStatus, paymentChannel) => {
    expect(
      isPaymentStepComplete({
        paymentStatus: paymentStatus as string | null,
        paymentChannel: paymentChannel as string | null,
      }),
    ).toBe(false);
  });
});

describe("canBookAppointment", () => {
  const base = {
    requestStatus: "Pending",
    paymentStatus: "Paid",
    paymentChannel: null,
    existingAppointmentStatus: null,
  };

  it("allows a paid request", () => {
    expect(canBookAppointment(base)).toBe(true);
  });

  it("allows pending cash with no or a cancelled appointment", () => {
    const cash = {
      ...base,
      paymentStatus: "Pending",
      paymentChannel: "CASH",
    };
    expect(canBookAppointment(cash)).toBe(true);
    expect(
      canBookAppointment({ ...cash, existingAppointmentStatus: "Cancelled" }),
    ).toBe(true);
  });

  it.each([
    { paymentStatus: "Pending", paymentChannel: "GCASH" },
    { paymentStatus: "Pending", paymentChannel: null },
    { paymentStatus: "Failed", paymentChannel: "CASH" },
    { paymentStatus: "Refunded", paymentChannel: null },
    { paymentStatus: "Cancelled", paymentChannel: "CASH" },
  ])("blocks %o", (patch) => {
    expect(canBookAppointment({ ...base, ...patch })).toBe(false);
  });

  it.each(["Scheduled", "Completed", "No-show"])(
    "blocks an existing %s appointment",
    (existingAppointmentStatus) => {
      expect(canBookAppointment({ ...base, existingAppointmentStatus })).toBe(
        false,
      );
    },
  );

  it("blocks a terminal request", () => {
    expect(canBookAppointment({ ...base, requestStatus: "Rejected" })).toBe(
      false,
    );
  });
});
```

- [ ] **Step 2: Run to verify failure**

```bash
npx vitest run src/lib/appointment-rules.test.ts
```

Expected: FAIL — module not found.

- [ ] **Step 3: Implement**

```ts
export const APPOINTMENT_LEAD_DAYS = 7;
export const APPOINTMENT_MAX_DAYS = 90;

const TERMINAL_REQUEST_STATUSES = ["Rejected", "Cancelled", "Completed"];
const TERMINAL_PAYMENT_STATUSES = ["Refunded", "Cancelled"];
const BOOKABLE_APPOINTMENT_STATUSES = [null, "Cancelled"];

export function startOfLocalDay(date: Date): Date {
  return new Date(date.getFullYear(), date.getMonth(), date.getDate());
}

export function parseDateOnly(value: string): Date {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value);
  if (!match) throw new Error(`Invalid date: ${value}`);

  const [, year, month, day] = match;
  const date = new Date(Number(year), Number(month) - 1, Number(day));

  // Reject overflow such as 2026-02-31.
  if (
    date.getFullYear() !== Number(year) ||
    date.getMonth() !== Number(month) - 1 ||
    date.getDate() !== Number(day)
  ) {
    throw new Error(`Invalid date: ${value}`);
  }

  return date;
}

export function earliestBookableDate(today: Date = new Date()): Date {
  const date = startOfLocalDay(today);
  date.setDate(date.getDate() + APPOINTMENT_LEAD_DAYS);
  return date;
}

export function latestBookableDate(today: Date = new Date()): Date {
  const date = startOfLocalDay(today);
  date.setDate(date.getDate() + APPOINTMENT_MAX_DAYS);
  return date;
}

export function isWithinBookingWindow(
  date: Date,
  today: Date = new Date(),
): boolean {
  const day = startOfLocalDay(date);
  return day >= earliestBookableDate(today) && day <= latestBookableDate(today);
}

export function isTerminalRequest(input: {
  requestStatus: string;
  paymentStatus: string | null;
}): boolean {
  return (
    TERMINAL_REQUEST_STATUSES.includes(input.requestStatus) ||
    (input.paymentStatus !== null &&
      TERMINAL_PAYMENT_STATUSES.includes(input.paymentStatus))
  );
}

export function isPaymentStepComplete(input: {
  paymentStatus: string | null;
  paymentChannel: string | null;
}): boolean {
  if (input.paymentStatus === "Paid") return true;
  return input.paymentStatus === "Pending" && input.paymentChannel === "CASH";
}

export function canBookAppointment(input: {
  requestStatus: string;
  paymentStatus: string | null;
  paymentChannel: string | null;
  existingAppointmentStatus: string | null;
}): boolean {
  if (
    isTerminalRequest({
      requestStatus: input.requestStatus,
      paymentStatus: input.paymentStatus,
    })
  ) {
    return false;
  }

  if (!BOOKABLE_APPOINTMENT_STATUSES.includes(input.existingAppointmentStatus)) {
    return false;
  }

  if (!["Pending", "Paid"].includes(input.paymentStatus ?? "")) {
    return false;
  }

  return (
    input.paymentStatus === "Paid" || input.paymentChannel === "CASH"
  );
}
```

- [ ] **Step 4: Run**

```bash
npx vitest run src/lib/appointment-rules.test.ts
```

Expected: PASS. If the 90-day assertion fails at 15 April, check that `latestBookableDate` adds 90 days to 15 January (which is 15 April in a non-leap year).

- [ ] **Step 5: Commit**

```bash
git add src/lib/appointment-rules.ts src/lib/appointment-rules.test.ts
git commit -m "feat(appointments): add booking window and gating rules"
```

---

### Task 4: `createDocumentRequest` idempotency

**Files:**
- Modify: `src/app/(student)/dashboard/requests/actions.ts`
- Modify: `src/app/(student)/dashboard/requests/new/NewRequestForm.tsx`

- [ ] **Step 1: Update the action**

Replace the transaction body in `createDocumentRequest` so it returns the request id and honours `submitToken`:

```ts
const submitToken = (formData.get("submitToken") as string | null) || null;

try {
  const request = await prisma.$transaction(async (tx) => {
    const created = await tx.documentRequest.create({
      data: {
        userId: session.user.id,
        documentTypeId,
        quantity,
        totalPrice,
        notes: notes || null,
        status: "Pending",
        submitToken,
      },
    });

    const payment = await tx.payment.create({
      data: {
        documentRequestId: created.id,
        method: "Cash",
        amount: totalPrice,
        status: "Pending",
      },
    });

    await tx.payment.update({
      where: { id: payment.id },
      data: { referenceNumber: payment.id },
    });

    await recordPaymentEvent(tx, {
      paymentId: payment.id,
      type: "CREATED",
      fromStatus: null,
      toStatus: "Pending",
      amount: payment.amount,
      actor: {
        type: "Student",
        userId: session.user.id,
        name: session.user.name ?? session.user.email,
      },
      source: "request_created",
      message: "Payment created with document request.",
    });

    return created;
  });

  return { success: true as const, requestId: request.id };
} catch (error) {
  if (
    submitToken &&
    error instanceof Prisma.PrismaClientKnownRequestError &&
    error.code === "P2002"
  ) {
    const existing = await prisma.documentRequest.findUnique({
      where: { submitToken },
      select: { id: true, userId: true },
    });

    if (existing && existing.userId === session.user.id) {
      return { success: true as const, requestId: existing.id };
    }
  }

  throw error;
}
```

Add `import { Prisma } from "@/generated/prisma/client";` at the top if it is not already imported.

- [ ] **Step 2: Redirect to the stepper**

In `NewRequestForm.tsx`, replace the success branch:

```tsx
if (result.success) {
  submitTokenRef.current = null;
  router.push(`/dashboard/requests/${result.requestId}`);
}
```

Drop the `toast.success` call — the stepper is the confirmation.

- [ ] **Step 3: Typecheck**

```bash
npx tsc --noEmit
```

Expected: PASS.

- [ ] **Step 4: Commit**

```bash
git add "src/app/(student)/dashboard/requests/actions.ts" "src/app/(student)/dashboard/requests/new/NewRequestForm.tsx"
git commit -m "feat(requests): return request id and dedupe resubmits"
```

---

## Phase 2 — Booking rules

### Task 5: `createAppointment` rewrite

**Files:**
- Modify: `src/app/(student)/dashboard/appointments/actions.ts`

- [ ] **Step 1: Replace `createAppointment`**

```ts
export async function createAppointment(
  documentRequestId: string,
  date: string,
  timeSlot: string,
) {
  const session = await requireStudent();

  const request = await prisma.documentRequest.findFirst({
    where: { id: documentRequestId, userId: session.user.id },
    include: {
      documentType: { select: { name: true } },
      payment: { select: { status: true, channel: true } },
    },
  });

  if (!request) throw new Error("Invalid request");

  const existing = await prisma.appointment.findUnique({
    where: { documentRequestId },
    select: { id: true, status: true },
  });

  if (existing?.status === "Scheduled") {
    throw new Error("This request already has an appointment");
  }

  if (existing && ["Completed", "No-show"].includes(existing.status)) {
    throw new Error("This request can no longer be rebooked");
  }

  if (
    !canBookAppointment({
      requestStatus: request.status,
      paymentStatus: request.payment?.status ?? null,
      paymentChannel: request.payment?.channel ?? null,
      existingAppointmentStatus: existing?.status ?? null,
    })
  ) {
    throw new Error("Complete payment before booking an appointment");
  }

  if (!["AM", "PM"].includes(timeSlot)) {
    throw new Error("Time slot must be AM or PM");
  }

  const appointmentDate = parseDateOnly(date);

  if (!isWithinBookingWindow(appointmentDate)) {
    throw new Error(
      `Date must be between ${APPOINTMENT_LEAD_DAYS} and ${APPOINTMENT_MAX_DAYS} days from today`,
    );
  }

  const openDate = await prisma.appointmentDate.findUnique({
    where: { date: appointmentDate },
    select: { isOpen: true },
  });

  if (!openDate?.isOpen) {
    throw new Error("That date is not open for pickup");
  }

  const profile = await prisma.studentProfile.findUnique({
    where: { userId: session.user.id },
    select: { id: true },
  });

  if (!profile) throw new Error("Student profile not found");

  const dateLabel = appointmentDate.toLocaleDateString("en-US", {
    weekday: "long",
    month: "long",
    day: "numeric",
    year: "numeric",
  });

  try {
    return await prisma.$transaction(async (tx) => {
      const appointment = existing
        ? await tx.appointment.update({
            where: { id: existing.id },
            data: { date: appointmentDate, timeSlot, status: "Scheduled", notes: null },
          })
        : await tx.appointment.create({
            data: { documentRequestId, date: appointmentDate, timeSlot },
          });

      await tx.documentRequest.update({
        where: { id: documentRequestId },
        data: { appointmentId: appointment.id },
      });

      await tx.notification.create({
        data: {
          studentProfileId: profile.id,
          title: "Appointment Confirmed",
          message: `Your appointment for ${request.documentType.name} on ${dateLabel} (${
            timeSlot === "AM" ? "AM Session (8:00 - 12:00)" : "PM Session (1:00 - 5:00)"
          }) has been scheduled.`,
          type: "APPOINTMENT_SCHEDULED",
          relatedEntityType: "appointment",
          relatedEntityId: appointment.id,
        },
      });

      return appointment;
    });
  } catch (error) {
    if (
      error instanceof Prisma.PrismaClientKnownRequestError &&
      error.code === "P2002"
    ) {
      throw new Error("This request already has an appointment");
    }
    throw error;
  }
}
```

Add imports:

```ts
import { Prisma } from "@/generated/prisma/client";
import { requireStudent } from "@/lib/auth-guards";
import {
  APPOINTMENT_LEAD_DAYS,
  APPOINTMENT_MAX_DAYS,
  canBookAppointment,
  isWithinBookingWindow,
  parseDateOnly,
} from "@/lib/appointment-rules";
```

Keep the old `prisma.$transaction` notification text and the `include` if any UI reads `appointment.documentRequest`; add it back on the create branch if so.

- [ ] **Step 2: Update `rescheduleAppointment`**

Replace its date block:

```ts
const newDate = parseDateOnly(date);

if (!isWithinBookingWindow(newDate)) {
  throw new Error(
    `Date must be between ${APPOINTMENT_LEAD_DAYS} and ${APPOINTMENT_MAX_DAYS} days from today`,
  );
}

const openDate = await prisma.appointmentDate.findUnique({
  where: { date: newDate },
  select: { isOpen: true },
});

if (!openDate?.isOpen) {
  throw new Error("That date is not open for pickup");
}
```

Every `new Date(date + "T00:00:00")` in this file goes.

- [ ] **Step 3: Commit**

```bash
git add "src/app/(student)/dashboard/appointments/actions.ts"
git commit -m "feat(appointments): gate booking on payment and open dates"
```

---

### Task 6: `getEligibleRequests` uses the rules

**Files:**
- Modify: `src/app/(student)/dashboard/appointments/actions.ts`

- [ ] **Step 1: Replace the query**

```ts
export async function getEligibleRequests() {
  const session = await requireStudent();

  const requests = await prisma.documentRequest.findMany({
    where: {
      userId: session.user.id,
      status: { notIn: ["Rejected", "Cancelled", "Completed"] },
      payment: { status: { in: ["Pending", "Paid"] } },
    },
    select: {
      id: true,
      createdAt: true,
      status: true,
      documentType: { select: { name: true } },
      payment: { select: { status: true, channel: true } },
      appointment: { select: { status: true } },
    },
    orderBy: { createdAt: "desc" },
  });

  return requests.filter((request) =>
    canBookAppointment({
      requestStatus: request.status,
      paymentStatus: request.payment?.status ?? null,
      paymentChannel: request.payment?.channel ?? null,
      existingAppointmentStatus: request.appointment?.status ?? null,
    }),
  );
}
```

The `appointment` relation is null after cancellation (the link is cleared), so pass `null` in that case — `canBookAppointment` treats `null` and `"Cancelled"` the same.

- [ ] **Step 2: Typecheck**

```bash
npx tsc --noEmit
```

Expected: PASS. `BookingForm` still compiles because it only reads `id`, `createdAt`, and `documentType.name`.

- [ ] **Step 3: Commit**

```bash
git add "src/app/(student)/dashboard/appointments/actions.ts"
git commit -m "feat(appointments): derive eligible requests from booking rules"
```

---

## Phase 3 — Student stepper

### Task 7: `flow-types.ts` and `flow-data.ts`

**Files:**
- Create: `src/app/(student)/dashboard/requests/[id]/flow-types.ts`
- Create: `src/app/(student)/dashboard/requests/[id]/flow-data.ts`

- [ ] **Step 1: Define serializable types**

`flow-types.ts` (no imports from prisma — client components use this):

```ts
export type FlowStep = "details" | "payment" | "appointment";

export interface FlowPayment {
  id: string;
  amount: number;
  status: string;
  channel: string | null;
  method: string;
  failureReason: string | null;
  paidAt: string | null;
}

export interface FlowAppointment {
  id: string;
  date: string; // yyyy-MM-dd
  timeSlot: string;
  status: string;
}

export interface RequestFlowData {
  request: {
    id: string;
    quantity: number;
    totalPrice: number;
    notes: string | null;
    status: string;
    createdAt: string;
    documentTypeName: string;
    unitPrice: number;
  };
  payment: FlowPayment | null;
  appointment: FlowAppointment | null;
  steps: { details: boolean; payment: boolean; appointment: boolean };
  isTerminal: boolean;
  nextStep: FlowStep;
}
```

- [ ] **Step 2: Write `flow-data.ts`**

```ts
import { format } from "date-fns";
import prisma from "@/lib/prisma";
import { requireStudent } from "@/lib/auth-guards";
import {
  canBookAppointment,
  isPaymentStepComplete,
  isTerminalRequest,
} from "@/lib/appointment-rules";
import type { FlowStep, RequestFlowData } from "./flow-types";

export async function getRequestFlow(
  requestId: string,
): Promise<RequestFlowData | null> {
  const session = await requireStudent();

  const request = await prisma.documentRequest.findFirst({
    where: { id: requestId, userId: session.user.id },
    include: {
      documentType: { select: { name: true, price: true } },
      payment: true,
    },
  });

  if (!request) return null;

  const appointment = await prisma.appointment.findUnique({
    where: { documentRequestId: request.id },
    select: { id: true, date: true, timeSlot: true, status: true },
  });

  const paymentStatus = request.payment?.status ?? null;
  const paymentChannel = request.payment?.channel ?? null;

  const paymentDone = isPaymentStepComplete({
    paymentStatus,
    paymentChannel,
  });
  const terminal = isTerminalRequest({
    requestStatus: request.status,
    paymentStatus,
  });
  const appointmentBookable = canBookAppointment({
    requestStatus: request.status,
    paymentStatus,
    paymentChannel,
    existingAppointmentStatus: appointment?.status ?? null,
  });
  const appointmentDone = appointment?.status === "Scheduled";

  const steps = {
    details: true,
    payment: paymentDone,
    appointment: appointmentDone,
  };

  const nextStep: FlowStep = terminal
    ? "details"
    : !paymentDone
      ? "payment"
      : !appointmentDone && appointmentBookable
        ? "appointment"
        : "appointment";

  return {
    request: {
      id: request.id,
      quantity: request.quantity,
      totalPrice: request.totalPrice,
      notes: request.notes,
      status: request.status,
      createdAt: format(request.createdAt, "yyyy-MM-dd"),
      documentTypeName: request.documentType.name,
      unitPrice: request.documentType.price,
    },
    payment: request.payment
      ? {
          id: request.payment.id,
          amount: request.payment.amount,
          status: request.payment.status,
          channel: request.payment.channel,
          method: request.payment.method,
          failureReason: request.payment.failureReason,
          paidAt: request.payment.paidAt
            ? format(request.payment.paidAt, "yyyy-MM-dd")
            : null,
        }
      : null,
    appointment: appointment
      ? {
          id: appointment.id,
          date: format(appointment.date, "yyyy-MM-dd"),
          timeSlot: appointment.timeSlot,
          status: appointment.status,
        }
      : null,
    steps,
    isTerminal: terminal,
    nextStep,
  };
}
```

`flow-data.ts` is **not** `"use server"`; it is a server component helper.

- [ ] **Step 3: Commit**

```bash
git add "src/app/(student)/dashboard/requests/[id]/flow-types.ts" "src/app/(student)/dashboard/requests/[id]/flow-data.ts"
git commit -m "feat(requests): add stepper data loader"
```

---

### Task 8: `flow-actions.ts`

**Files:**
- Create: `src/app/(student)/dashboard/requests/flow-actions.ts`

- [ ] **Step 1: Implement both actions**

```ts
"use server";

import { format } from "date-fns";
import prisma from "@/lib/prisma";
import { requireStudent } from "@/lib/auth-guards";
import { canStartCheckout } from "@/lib/payment-rules";
import {
  buildExternalEventId,
  recordPaymentEvent,
} from "@/lib/payment-events";
import { cancelSession } from "@/lib/xendit";
import {
  earliestBookableDate,
  latestBookableDate,
} from "@/lib/appointment-rules";

export async function selectCashPayment(paymentId: string) {
  const session = await requireStudent();

  const payment = await prisma.payment.findUnique({
    where: { id: paymentId },
    include: {
      documentRequest: { select: { userId: true, status: true } },
    },
  });

  if (!payment || payment.documentRequest.userId !== session.user.id) {
    throw new Error("Unauthorized");
  }

  if (!canStartCheckout(payment.status, payment.documentRequest.status)) {
    throw new Error("This payment is no longer payable.");
  }

  if (payment.providerCheckoutId) {
    try {
      await cancelSession(payment.providerCheckoutId);
    } catch (error) {
      console.error("Could not cancel abandoned Xendit session", error);
    }
  }

  const fromStatus = payment.status;
  const toStatus = fromStatus === "Failed" ? "Pending" : fromStatus;

  await prisma.$transaction(async (tx) => {
    await tx.payment.update({
      where: { id: payment.id },
      data: {
        channel: "CASH",
        method: "Cash",
        failureReason: null,
        ...(fromStatus === "Failed" ? { status: "Pending" } : {}),
      },
    });

    await recordPaymentEvent(tx, {
      paymentId: payment.id,
      type: "METHOD_SELECTED",
      fromStatus,
      toStatus,
      amount: payment.amount,
      actor: {
        type: "Student",
        userId: session.user.id,
        name: session.user.name ?? session.user.email,
      },
      source: "student_flow",
      message: "Student selected cash at pickup.",
      metadata: { method: "Cash", channel: "CASH" },
      externalEventId: buildExternalEventId(
        "method",
        `${payment.id}:${fromStatus}`,
        "cash",
      ),
    });
  });

  return { success: true };
}

export async function getAvailableAppointmentDates() {
  await requireStudent();

  const dates = await prisma.appointmentDate.findMany({
    where: {
      isOpen: true,
      date: { gte: earliestBookableDate(), lte: latestBookableDate() },
    },
    orderBy: { date: "asc" },
    select: { date: true },
  });

  return dates.map((row) => ({ date: format(row.date, "yyyy-MM-dd") }));
}
```

`format` is intentional — `toISOString()` would shift the day in Asia/Manila.

- [ ] **Step 2: Typecheck and commit**

```bash
npx tsc --noEmit
git add "src/app/(student)/dashboard/requests/flow-actions.ts"
git commit -m "feat(requests): add cash selection and open-date actions"
```

---

### Task 9: Stepper shell and Details step

**Files:**
- Create: `src/components/dashboard/flow-step-indicator.tsx`
- Create: `src/app/(student)/dashboard/requests/[id]/page.tsx`
- Create: `src/app/(student)/dashboard/requests/[id]/RequestFlow.tsx`
- Create: `src/app/(student)/dashboard/requests/[id]/DetailsStep.tsx`

- [ ] **Step 1: Extract the stepper header**

Copy the `StepIndicator` markup from `src/app/(student)/dashboard/appointments/new/BookingForm.tsx` (lines ~34-70) into `flow-step-indicator.tsx` and generalise it:

```tsx
import { Check } from "lucide-react";
import { cn } from "@/lib/utils";
import type { FlowStep } from "@/app/(student)/dashboard/requests/[id]/flow-types";

const STEPS: { id: FlowStep; label: string }[] = [
  { id: "details", label: "Details" },
  { id: "payment", label: "Payment" },
  { id: "appointment", label: "Appointment" },
];

interface FlowStepIndicatorProps {
  currentStep: FlowStep;
  completed: Record<FlowStep, boolean>;
  disabled: FlowStep[];
  onSelect: (step: FlowStep) => void;
}

export function FlowStepIndicator({
  currentStep,
  completed,
  disabled,
  onSelect,
}: FlowStepIndicatorProps) {
  return (
    <ol className="flex items-center gap-2">
      {STEPS.map((step, index) => {
        const isDone = completed[step.id];
        const isCurrent = currentStep === step.id;
        const isDisabled = disabled.includes(step.id);

        return (
          <li key={step.id} className="flex flex-1 items-center gap-2">
            <button
              type="button"
              onClick={() => onSelect(step.id)}
              disabled={isDisabled}
              aria-current={isCurrent ? "step" : undefined}
              className={cn(
                "flex items-center gap-2 rounded-md px-2 py-1 text-sm",
                isCurrent && "font-semibold text-primary",
                isDisabled && "cursor-not-allowed opacity-50",
              )}
            >
              <span
                className={cn(
                  "flex h-6 w-6 items-center justify-center rounded-full border text-xs",
                  isDone && "border-primary bg-primary text-primary-foreground",
                  isCurrent && !isDone && "border-primary text-primary",
                )}
              >
                {isDone ? <Check className="h-3.5 w-3.5" /> : index + 1}
              </span>
              {step.label}
            </button>
            {index < STEPS.length - 1 && (
              <span className="h-px flex-1 bg-border" aria-hidden />
            )}
          </li>
        );
      })}
    </ol>
  );
}
```

- [ ] **Step 2: Page entry with deep-link clamping**

```tsx
import { notFound } from "next/navigation";
import { getRequestFlow } from "./flow-data";
import { RequestFlow } from "./RequestFlow";
import type { FlowStep } from "./flow-types";

const STEPS: FlowStep[] = ["details", "payment", "appointment"];

export default async function RequestFlowPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ step?: string }>;
}) {
  const { id } = await params;
  const { step } = await searchParams;
  const flow = await getRequestFlow(id);

  if (!flow) notFound();

  const requested = STEPS.find((candidate) => candidate === step);
  const maxIndex = flow.isTerminal
    ? 0
    : flow.steps.payment
      ? 2
      : 1;
  const clamped =
    requested && STEPS.indexOf(requested) <= maxIndex
      ? requested
      : flow.nextStep;

  return <RequestFlow flow={flow} initialStep={clamped} />;
}
```

- [ ] **Step 3: `RequestFlow.tsx`**

Client component. Keeps `activeStep` in state, renders the indicator and one step. Key behaviours:

```tsx
"use client";

import { useState } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { FlowStepIndicator } from "@/components/dashboard/flow-step-indicator";
import type { FlowStep, RequestFlowData } from "./flow-types";
import { DetailsStep } from "./DetailsStep";
import { PaymentStep } from "./PaymentStep";
import { AppointmentStep } from "./AppointmentStep";

interface RequestFlowProps {
  flow: RequestFlowData;
  initialStep: FlowStep;
}

export function RequestFlow({ flow, initialStep }: RequestFlowProps) {
  const [activeStep, setActiveStep] = useState<FlowStep>(initialStep);

  const disabled: FlowStep[] = flow.isTerminal
    ? ["payment", "appointment"]
    : flow.steps.payment
      ? []
      : ["appointment"];

  return (
    <div className="container mx-auto max-w-4xl space-y-6 py-8">
      <Card>
        <CardHeader>
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <CardTitle>Complete your order</CardTitle>
              <p className="text-sm text-muted-foreground">
                {flow.request.documentTypeName} · Request{" "}
                {flow.request.id.slice(0, 8)}
              </p>
            </div>
            <div className="text-right">
              <p className="text-sm text-muted-foreground">Total</p>
              <p className="text-lg font-semibold">
                ₱{flow.request.totalPrice.toLocaleString()}
              </p>
            </div>
          </div>
          {flow.isTerminal && (
            <Badge variant="destructive">
              This request is {flow.request.status.toLowerCase()} — no further
              steps are available.
            </Badge>
          )}
        </CardHeader>
        <CardContent>
          <FlowStepIndicator
            currentStep={activeStep}
            completed={flow.steps}
            disabled={disabled}
            onSelect={setActiveStep}
          />
        </CardContent>
      </Card>

      {activeStep === "details" && (
        <DetailsStep flow={flow} onContinue={() => setActiveStep("payment")} />
      )}
      {activeStep === "payment" && (
        <PaymentStep flow={flow} onContinue={() => setActiveStep("appointment")} />
      )}
      {activeStep === "appointment" && <AppointmentStep flow={flow} />}
    </div>
  );
}
```

Use `flow.steps.details` for the Details check in the indicator: pass `completed={{ ...flow.steps }}`.

- [ ] **Step 4: `DetailsStep.tsx`**

```tsx
"use client";

import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import type { RequestFlowData } from "./flow-types";

export function DetailsStep({
  flow,
  onContinue,
}: {
  flow: RequestFlowData;
  onContinue: () => void;
}) {
  const { request } = flow;

  return (
    <Card>
      <CardHeader>
        <CardTitle>Request details</CardTitle>
      </CardHeader>
      <CardContent className="space-y-4">
        <dl className="grid grid-cols-2 gap-3 text-sm">
          <dt className="text-muted-foreground">Document</dt>
          <dd>{request.documentTypeName}</dd>
          <dt className="text-muted-foreground">Quantity</dt>
          <dd>{request.quantity}</dd>
          <dt className="text-muted-foreground">Unit price</dt>
          <dd>₱{request.unitPrice.toLocaleString()}</dd>
          <dt className="text-muted-foreground">Total</dt>
          <dd className="font-semibold">₱{request.totalPrice.toLocaleString()}</dd>
          <dt className="text-muted-foreground">Notes</dt>
          <dd>{request.notes ?? "—"}</dd>
          <dt className="text-muted-foreground">Requested</dt>
          <dd>{request.createdAt}</dd>
        </dl>
        <Button onClick={onContinue}>Continue to payment</Button>
      </CardContent>
    </Card>
  );
}
```

- [ ] **Step 5: Commit**

```bash
npx tsc --noEmit
git add "src/components/dashboard/flow-step-indicator.tsx" "src/app/(student)/dashboard/requests/[id]"
git commit -m "feat(requests): add stepper shell and details step"
```

`PaymentStep` and `AppointmentStep` do not exist yet, so `tsc` will fail on their imports. Add both stubs in this commit if you prefer a green build:

```tsx
export function PaymentStep(_: { flow: RequestFlowData; onContinue: () => void }) { return null; }
export function AppointmentStep(_: { flow: RequestFlowData }) { return null; }
```

---

### Task 10: Payment step

**Files:**
- Create: `src/app/(student)/dashboard/requests/[id]/PaymentStep.tsx`

- [ ] **Step 1: Implement the four cards**

```tsx
"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { Banknote, Loader2, QrCode, Smartphone, Wallet } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { cn } from "@/lib/utils";
import { startOnlinePayment } from "@/app/(student)/dashboard/payments/actions";
import { selectCashPayment } from "../flow-actions";
import type { RequestFlowData } from "./flow-types";

type Channel = "GCASH" | "PAYMAYA" | "QRPH" | "CASH";

const CHANNELS: {
  id: Channel;
  label: string;
  description: string;
  icon: typeof Wallet;
}[] = [
  { id: "GCASH", label: "GCash", description: "Pay with your GCash wallet", icon: Smartphone },
  { id: "PAYMAYA", label: "Maya", description: "Pay with your Maya wallet", icon: Wallet },
  { id: "QRPH", label: "QR Ph", description: "Scan with any PH bank app", icon: QrCode },
  { id: "CASH", label: "Cash at pickup", description: "Pay the cashier when you collect", icon: Banknote },
];

export function PaymentStep({
  flow,
  onContinue,
}: {
  flow: RequestFlowData;
  onContinue: () => void;
}) {
  const router = useRouter();
  const payment = flow.payment;
  const [selected, setSelected] = useState<Channel | null>(
    (payment?.channel as Channel | null) ?? null,
  );
  const [isPending, startTransition] = useTransition();

  if (!payment) return null;

  if (payment.status === "Paid") {
    return (
      <Card>
        <CardHeader>
          <CardTitle>Payment confirmed</CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <p className="text-sm text-muted-foreground">
            ₱{payment.amount.toLocaleString()} paid
            {payment.channel ? ` via ${labelFor(payment.channel)}` : ""}
            {payment.paidAt ? ` on ${payment.paidAt}` : ""}.
          </p>
          <Button onClick={onContinue}>Continue to appointment</Button>
        </CardContent>
      </Card>
    );
  }

  const visibleChannels = CHANNELS.filter(
    (channel) => channel.id !== "QRPH" || payment.amount <= 50_000,
  );

  const handleContinue = () => {
    if (!selected) return;

    startTransition(async () => {
      try {
        if (selected === "CASH") {
          await selectCashPayment(payment.id);
          onContinue();
          return;
        }

        const { checkoutUrl } = await startOnlinePayment(payment.id, selected);
        window.location.assign(checkoutUrl);
      } catch (error) {
        toast.error(
          error instanceof Error ? error.message : "Could not start checkout.",
        );
      }
    });
  };

  return (
    <Card>
      <CardHeader>
        <CardTitle>How would you like to pay?</CardTitle>
        <p className="text-sm text-muted-foreground">
          Amount due: <span className="font-semibold">₱{payment.amount.toLocaleString()}</span>
        </p>
      </CardHeader>
      <CardContent className="space-y-4">
        {payment.status === "Failed" && payment.failureReason && (
          <Alert variant="destructive">
            <AlertDescription>{payment.failureReason}</AlertDescription>
          </Alert>
        )}

        <div className="grid gap-3 sm:grid-cols-2">
          {visibleChannels.map((channel) => {
            const Icon = channel.icon;
            const isActive = selected === channel.id;

            return (
              <button
                key={channel.id}
                type="button"
                aria-pressed={isActive}
                disabled={isPending}
                onClick={() => setSelected(channel.id)}
                className={cn(
                  "flex items-start gap-3 rounded-lg border p-4 text-left transition",
                  isActive ? "border-primary ring-2 ring-primary/30" : "hover:border-muted-foreground/40",
                )}
              >
                <Icon className="mt-0.5 h-5 w-5" />
                <span>
                  <span className="block font-medium">{channel.label}</span>
                  <span className="block text-xs text-muted-foreground">
                    {channel.description}
                  </span>
                </span>
              </button>
            );
          })}
        </div>

        <Button onClick={handleContinue} disabled={!selected || isPending}>
          {isPending && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
          {selected === "CASH"
            ? "Pay in cash at pickup"
            : selected === "QRPH"
              ? "Show QR code"
              : selected
                ? `Continue to ${labelFor(selected)}`
                : "Select a payment method"}
        </Button>

        <p className="text-xs text-muted-foreground">
          Online payments are processed by Xendit. Cash is paid at the cashier
          on pickup; the payment stays pending until staff confirm it.
        </p>
        <button
          type="button"
          className="text-xs underline"
          onClick={() => router.refresh()}
        >
          Refresh status
        </button>
      </CardContent>
    </Card>
  );
}

function labelFor(channel: string) {
  return CHANNELS.find((entry) => entry.id === channel)?.label ?? channel;
}
```

- [ ] **Step 2: Verify build**

```bash
npx tsc --noEmit
```

Expected: PASS. `Alert` and `AlertDescription` exist at `src/components/ui/alert.tsx`.

- [ ] **Step 3: Commit**

```bash
git add "src/app/(student)/dashboard/requests/[id]/PaymentStep.tsx"
git commit -m "feat(requests): add channel picker to payment step"
```

---

### Task 11: Appointment step

**Files:**
- Create: `src/app/(student)/dashboard/requests/[id]/AppointmentStep.tsx`

- [ ] **Step 1: Implement**

Client component with these props: `{ flow: RequestFlowData }`. It loads dates in `useEffect` via `getAvailableAppointmentDates()`, and calls `createAppointment(flow.request.id, format(date, "yyyy-MM-dd"), slot)`.

Behaviour to implement exactly:

- `Scheduled` appointment → read-only card: formatted date, `AM`/`PM` label (reuse the strings `AM Session (8:00 - 12:00)` / `PM Session (1:00 - 5:00)`), and links to `/dashboard/appointments` for reschedule/cancel.
- `Completed` / `No-show` → read-only terminal message, no calendar.
- `Cancelled` or `null` → calendar + slot radios + "Confirm appointment".
- Calendar: `<Calendar mode="single" selected={date} onSelect={setDate} disabled={(d) => !openDates.includes(format(d, "yyyy-MM-dd"))} />`.
- Empty `openDates` → "No pickup dates are open yet. Please check back later." plus a link to `/dashboard`.
- After a successful booking: success state with "View my appointments" and "Back to dashboard".
- Errors: `toast.error(error.message)`.

Skeleton:

```tsx
"use client";

import { useEffect, useState, useTransition } from "react";
import Link from "next/link";
import { format } from "date-fns";
import { Calendar as CalendarIcon } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Calendar } from "@/components/ui/calendar";
import { Label } from "@/components/ui/label";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import { createAppointment } from "@/app/(student)/dashboard/appointments/actions";
import { getAvailableAppointmentDates } from "../flow-actions";
import type { RequestFlowData } from "./flow-types";

export function AppointmentStep({ flow }: { flow: RequestFlowData }) {
  const [openDates, setOpenDates] = useState<string[]>([]);
  const [date, setDate] = useState<Date | undefined>();
  const [slot, setSlot] = useState("AM");
  const [booked, setBooked] = useState(flow.appointment?.status === "Scheduled");
  const [isPending, startTransition] = useTransition();

  useEffect(() => {
    let cancelled = false;
    getAvailableAppointmentDates()
      .then((rows) => !cancelled && setOpenDates(rows.map((row) => row.date)))
      .catch(() => !cancelled && toast.error("Could not load pickup dates"));
    return () => {
      cancelled = true;
    };
  }, []);

  const appointment = flow.appointment;
  const terminal = appointment && ["Completed", "No-show"].includes(appointment.status);

  if (booked || appointment?.status === "Scheduled") {
    return (
      <Card>
        <CardHeader>
          <CardTitle>Appointment booked</CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <p>
            {format(new Date(`${appointment!.date}T00:00:00`), "EEEE, MMMM d, yyyy")}
            {" · "}
            {appointment!.timeSlot === "AM"
              ? "AM Session (8:00 - 12:00)"
              : "PM Session (1:00 - 5:00)"}
          </p>
          <div className="flex gap-2">
            <Button asChild variant="outline">
              <Link href="/dashboard/appointments">Reschedule or cancel</Link>
            </Button>
            <Button asChild>
              <Link href="/dashboard">Back to dashboard</Link>
            </Button>
          </div>
        </CardContent>
      </Card>
    );
  }

  if (terminal) {
    return (
      <Card>
        <CardContent className="py-8 text-center text-sm text-muted-foreground">
          This appointment is {appointment!.status.toLowerCase()} and can no
          longer be changed.
        </CardContent>
      </Card>
    );
  }

  if (openDates.length === 0) {
    return (
      <Card>
        <CardContent className="space-y-4 py-8 text-center">
          <CalendarIcon className="mx-auto h-10 w-10 text-muted-foreground" />
          <p className="text-sm text-muted-foreground">
            No pickup dates are open yet. Please check back later.
          </p>
          <Button asChild variant="outline">
            <Link href="/dashboard">Back to dashboard</Link>
          </Button>
        </CardContent>
      </Card>
    );
  }

  const handleConfirm = () => {
    if (!date) return;
    startTransition(async () => {
      try {
        await createAppointment(
          flow.request.id,
          format(date, "yyyy-MM-dd"),
          slot,
        );
        setBooked(true);
        toast.success("Appointment booked");
      } catch (error) {
        toast.error(
          error instanceof Error ? error.message : "Could not book appointment",
        );
      }
    });
  };

  return (
    <Card>
      <CardHeader>
        <CardTitle>Choose a pickup date</CardTitle>
      </CardHeader>
      <CardContent className="space-y-6">
        <Calendar
          mode="single"
          selected={date}
          onSelect={setDate}
          disabled={(day) => !openDates.includes(format(day, "yyyy-MM-dd"))}
        />

        <RadioGroup value={slot} onValueChange={setSlot}>
          <div className="flex items-center gap-2">
            <RadioGroupItem value="AM" id="flow-am" />
            <Label htmlFor="flow-am">AM Session (8:00 - 12:00)</Label>
          </div>
          <div className="flex items-center gap-2">
            <RadioGroupItem value="PM" id="flow-pm" />
            <Label htmlFor="flow-pm">PM Session (1:00 - 5:00)</Label>
          </div>
        </RadioGroup>

        {date && (
          <p className="text-sm text-muted-foreground">
            {flow.request.documentTypeName} ·{" "}
            {format(date, "EEEE, MMMM d, yyyy")} · {slot}
          </p>
        )}

        <Button onClick={handleConfirm} disabled={!date || isPending}>
          Confirm appointment
        </Button>
      </CardContent>
    </Card>
  );
}
```

- [ ] **Step 2: Build**

```bash
npx tsc --noEmit
```

- [ ] **Step 3: Commit**

```bash
git add "src/app/(student)/dashboard/requests/[id]/AppointmentStep.tsx"
git commit -m "feat(requests): add appointment step"
```

---

### Task 12: Requests list CTA

**Files:**
- Modify: `src/app/(student)/dashboard/requests/RequestsList.tsx`

- [ ] **Step 1: Replace the booking button**

Around line 158, replace the `request.status === "Ready" && <Link … Book Appointment>` branch with:

```tsx
) : request.appointment?.status === "Scheduled" ? (
  <div className="text-xs text-muted-foreground">
    {format(new Date(request.appointment.date), "MMM d, yyyy")} ·{" "}
    {request.appointment.timeSlot}
  </div>
) : ["Rejected", "Cancelled", "Completed"].includes(request.status) ||
  ["Refunded", "Cancelled"].includes(request.payment?.status ?? "") ? (
  <span className="text-xs text-muted-foreground">No action needed</span>
) : (
  <Button asChild size="sm" variant="outline">
    <Link href={`/dashboard/requests/${request.id}`}>Continue</Link>
  </Button>
)
```

The existing appointment block above it already renders a booked date, so keep one of the two and delete the duplicate.

- [ ] **Step 2: Commit**

```bash
npx tsc --noEmit
git add "src/app/(student)/dashboard/requests/RequestsList.tsx"
git commit -m "feat(requests): continue into the stepper from the list"
```

---

### Task 13: Payments page and success page links

**Files:**
- Modify: `src/app/(student)/dashboard/payments/PaymentActions.tsx`
- Modify: `src/app/(student)/dashboard/payments/PaymentsList.tsx`
- Modify: `src/app/(student)/dashboard/payments/success/page.tsx`

- [ ] **Step 1: `PaymentActions` becomes a link**

Change the props to include `documentRequestId: string`, and replace the `handlePay` button with:

```tsx
<Button asChild size="sm">
  <Link href={`/dashboard/requests/${documentRequestId}?step=payment`}>
    Pay
  </Link>
</Button>
```

Remove `startOnlinePayment`, `useTransition`, `useRouter`, and `handlePay` from this file. Pass `documentRequestId` from `PaymentsList` (`payment.documentRequest.id`, already selected there — add `id` to that select if missing).

- [ ] **Step 2: Success page CTA**

In `success/page.tsx`, the `viewState === "paid"` block: replace the link target with `/dashboard/requests/${payment.documentRequest.id}` and label it "Continue to appointment". Ensure the page's `include` for `documentRequest` selects `id` (it already includes the whole relation).

- [ ] **Step 3: Commit**

```bash
npx tsc --noEmit
git add "src/app/(student)/dashboard/payments"
git commit -m "feat(payments): route payment entry points through the stepper"
```

---

### Task 14: Fallback chooser

**Files:**
- Delete: `src/app/(student)/dashboard/appointments/new/BookingForm.tsx`
- Create: `src/app/(student)/dashboard/appointments/new/EligibleRequestChooser.tsx`
- Modify: `src/app/(student)/dashboard/appointments/new/page.tsx`

- [ ] **Step 1: Replace the page**

```tsx
import { getEligibleRequests } from "../actions";
import { EligibleRequestChooser } from "./EligibleRequestChooser";

export default async function NewAppointmentPage() {
  const requests = await getEligibleRequests();
  return <EligibleRequestChooser requests={requests} />;
}
```

- [ ] **Step 2: Build the chooser**

Props: `{ requests: { id: string; createdAt: Date; documentType: { name: string } }[] }`.

Render a card per request with the document name and requested date, and a `Continue` button linking to `/dashboard/requests/${id}` **without** `?step=`. Empty state: "You have no active requests. Create a request first." with a link to `/dashboard/requests/new`.

- [ ] **Step 3: Delete the old form**

```bash
git rm "src/app/(student)/dashboard/appointments/new/BookingForm.tsx"
```

- [ ] **Step 4: Commit**

```bash
npx tsc --noEmit
git add -A "src/app/(student)/dashboard/appointments/new"
git commit -m "feat(appointments): replace booking form with request chooser"
```

---

### Task 15: Reschedule parity

**Files:**
- Modify: `src/app/(student)/dashboard/appointments/AppointmentsList.tsx`

- [ ] **Step 1: Feed the dialog from open dates**

In `RescheduleDialog`, load dates next to the existing `today`/`maxDate`:

```tsx
const [openDates, setOpenDates] = useState<string[]>([]);

useEffect(() => {
  getAvailableAppointmentDates()
    .then((rows) => setOpenDates(rows.map((row) => row.date)))
    .catch(() => toast.error("Could not load pickup dates"));
}, []);
```

Replace the calendar `disabled` prop:

```tsx
disabled={(day) => !openDates.includes(format(day, "yyyy-MM-dd"))}
```

Import `getAvailableAppointmentDates` from `../../requests/flow-actions`.

- [ ] **Step 2: Commit**

```bash
npx tsc --noEmit
git add "src/app/(student)/dashboard/appointments/AppointmentsList.tsx"
git commit -m "feat(appointments): reschedule against open pickup dates"
```

---

## Phase 4 — Admin

### Task 16: Admin guards and cancellation link

**Files:**
- Modify: `src/app/(admin)/admin/appointments/actions.ts`

- [ ] **Step 1: Guard both actions**

Add `await requireAdmin();` as the first line of `getAllAppointments` and `updateAppointmentStatus`. Import from `@/lib/auth-guards`.

`appointment.documentRequestId` is a scalar on `Appointment` and is returned by default, so no select change is needed — use it directly in the cancel block below.

- [ ] **Step 2: Clear the link on cancel**

Replace the transaction in `updateAppointmentStatus` with a callback so the link update is conditional:

```ts
await prisma.$transaction(async (tx) => {
  await tx.appointment.update({
    where: { id },
    data: {
      status,
      ...(notesUpdate !== undefined ? { notes: notesUpdate } : {}),
    },
  });

  if (status === "Cancelled") {
    await tx.documentRequest.update({
      where: { id: appointment.documentRequestId },
      data: { appointmentId: null },
    });
  }

  await tx.notification.create({
    data: {
      studentProfileId,
      title: content.title,
      message: content.message,
      type: content.type,
      relatedEntityType: "appointment",
      relatedEntityId: id,
    },
  });
});
```

Use `appointment.documentRequestId` (top-level scalar) in the cancel block below; no nested select change is required.

- [ ] **Step 3: Commit**

```bash
npx tsc --noEmit
git add "src/app/(admin)/admin/appointments/actions.ts"
git commit -m "fix(admin): guard appointment actions and clear the request link"
```

---

### Task 17: Availability actions

**Files:**
- Modify: `src/app/(admin)/admin/appointments/actions.ts`

- [ ] **Step 1: Add the actions**

```ts
import { revalidatePath } from "next/cache";
import {
  earliestBookableDate,
  latestBookableDate,
  parseDateOnly,
  startOfLocalDay,
} from "@/lib/appointment-rules";

export async function getAppointmentDates(from: string, to: string) {
  await requireAdmin();

  const dates = await prisma.appointmentDate.findMany({
    where: {
      date: { gte: startOfLocalDay(parseDateOnly(from)), lte: startOfLocalDay(parseDateOnly(to)) },
    },
    orderBy: { date: "asc" },
    select: { date: true, isOpen: true },
  });

  return dates.map((row) => ({
    date: format(row.date, "yyyy-MM-dd"),
    isOpen: row.isOpen,
  }));
}

export async function setAppointmentDate(date: string, isOpen: boolean) {
  await requireAdmin();

  const target = parseDateOnly(date);

  if (isOpen) {
    if (target < earliestBookableDate() || target > latestBookableDate()) {
      throw new Error("That date is outside the booking window.");
    }
  }

  await prisma.appointmentDate.upsert({
    where: { date: target },
    update: { isOpen },
    create: { date: target, isOpen },
  });

  revalidatePath("/admin/appointments");
  revalidatePath("/dashboard/requests");

  return { success: true };
}
```

Add `import { format } from "date-fns";` to this file.

- [ ] **Step 2: Commit**

```bash
npx tsc --noEmit
git add "src/app/(admin)/admin/appointments/actions.ts"
git commit -m "feat(admin): add pickup date availability actions"
```

---

### Task 18: Admin tabs and calendar editor

**Files:**
- Create: `src/app/(admin)/admin/appointments/AppointmentsTabs.tsx`
- Create: `src/app/(admin)/admin/appointments/AvailabilityManager.tsx`
- Modify: `src/app/(admin)/admin/appointments/page.tsx`

- [ ] **Step 1: Tabs shell**

`page.tsx`:

```tsx
import { AppointmentsTabs } from "./AppointmentsTabs";

export default function AdminAppointmentsPage() {
  return <AppointmentsTabs />;
}
```

`AppointmentsTabs.tsx` is a client component. There is **no** `src/components/ui/tabs.tsx` in this repo, so do not import one. Use two buttons and conditional rendering:

```tsx
"use client";

import { useState } from "react";
import { Button } from "@/components/ui/button";
import AppointmentsManager from "./AppointmentsManager";
import { AvailabilityManager } from "./AvailabilityManager";

type Tab = "appointments" | "availability";

export function AppointmentsTabs() {
  const [tab, setTab] = useState<Tab>("appointments");

  return (
    <div className="space-y-6">
      <div className="flex gap-2">
        <Button
          variant={tab === "appointments" ? "default" : "outline"}
          onClick={() => setTab("appointments")}
        >
          Appointments
        </Button>
        <Button
          variant={tab === "availability" ? "default" : "outline"}
          onClick={() => setTab("availability")}
        >
          Availability
        </Button>
      </div>

      {tab === "appointments" ? <AppointmentsManager /> : <AvailabilityManager />}
    </div>
  );
}
```

Confirm `AppointmentsManager`'s default export name before importing it.

- [ ] **Step 2: `AvailabilityManager`**

Client component. State: `month` (start of current month), `dates` (`Map<string, boolean>`), `isPending`.

- On mount and on month change: `getAppointmentDates(format(start, "yyyy-MM-dd"), format(endOfMonth, "yyyy-MM-dd"))`.
- Render shadcn `Calendar` with `mode="multiple"` replaced by a custom `components.DayButton` — simpler alternative: `mode="single"` plus a `<button>` per selected day is not enough. Use `calendar.tsx`'s `modifiers`/`modifiersClassNames` to tint open days, and toggle on `onSelect`:

```tsx
<Calendar
  month={month}
  onMonthChange={setMonth}
  onDayClick={(day) => toggle(day)}
  modifiers={{
    open: (day) => dates.get(format(day, "yyyy-MM-dd")) === true,
    closed: (day) => dates.get(format(day, "yyyy-MM-dd")) === false,
  }}
  modifiersClassNames={{
    open: "bg-primary/10 text-primary font-semibold",
    closed: "text-muted-foreground line-through",
  }}
/>
```

Inspect `src/components/ui/calendar.tsx` for the prop names react-day-picker v9 accepts (`onDayClick` exists; `modifiers` and `modifiersClassNames` exist). If `onDayClick` is not forwarded, wrap `Calendar` in a div and use `components={{ Day: CustomDay }}`.

- `toggle(day)`:
  - `if (format(day, "yyyy-MM-dd")` is outside the window and currently closed → `toast.error("That date is outside the booking window.")` and return.
  - Optimistically flip the map, then `await setAppointmentDate(date, next)`; on error revert and toast.

- Window bounds: `earliestBookableDate()` and `latestBookableDate()` from `@/lib/appointment-rules`, compare with `startOfLocalDay(day)`.

- Legend below the calendar: three swatches — **Open**, **Closed**, **Outside booking window**.

- [ ] **Step 3: Commit**

```bash
npx tsc --noEmit
npm run lint
git add "src/app/(admin)/admin/appointments"
git commit -m "feat(admin): add pickup availability calendar"
```

---

### Task 19: Auto-cancel on reject and refund

**Files:**
- Modify: `src/app/(admin)/admin/requests/actions.ts`
- Modify: `src/app/(admin)/admin/payments/actions.ts`

- [ ] **Step 1: Reject**

Inside `rejectRequest`'s transaction, after the payment cancellation block, add:

```ts
const scheduled = await tx.appointment.findUnique({
  where: { documentRequestId: requestId },
  select: { id: true, status: true },
});

if (scheduled?.status === "Scheduled") {
  await tx.appointment.update({
    where: { id: scheduled.id },
    data: { status: "Cancelled", notes: `Cancelled: request rejected` },
  });

  await tx.documentRequest.update({
    where: { id: requestId },
    data: { appointmentId: null },
  });

  await tx.notification.create({
    data: {
      studentProfileId,
      title: "Appointment Cancelled",
      message: `Your appointment for ${request.documentType.name} was cancelled because the request was rejected.`,
      type: "APPOINTMENT_CANCELLED",
      relatedEntityType: "appointment",
      relatedEntityId: scheduled.id,
    },
  });
}
```

`requestId` and `studentProfileId` are already in scope.

- [ ] **Step 2: Refund**

Inside `adminMarkPaymentRefunded`'s transaction, after the payment update, add the same block using `payment.documentRequestId` and the already-loaded `studentProfileId`:

```ts
const scheduled = await tx.appointment.findUnique({
  where: { documentRequestId: payment.documentRequestId },
  select: { id: true, status: true },
});

if (scheduled?.status === "Scheduled") {
  await tx.appointment.update({
    where: { id: scheduled.id },
    data: { status: "Cancelled", notes: "Cancelled: payment refunded" },
  });

  await tx.documentRequest.update({
    where: { id: payment.documentRequestId },
    data: { appointmentId: null },
  });

  if (studentProfileId) {
    await tx.notification.create({
      data: {
        studentProfileId,
        title: "Appointment Cancelled",
        message: `Your appointment for ${payment.documentRequest.documentType.name} was cancelled because the payment was refunded.`,
        type: "APPOINTMENT_CANCELLED",
        relatedEntityType: "appointment",
        relatedEntityId: scheduled.id,
      },
    });
  }
}
```

- [ ] **Step 3: Commit**

```bash
npx tsc --noEmit
git add "src/app/(admin)/admin/requests/actions.ts" "src/app/(admin)/admin/payments/actions.ts"
git commit -m "feat(admin): cancel appointments on reject and refund"
```

---

## Phase 5 — Email

### Task 20: `email.ts` and templates

**Files:**
- Create: `src/lib/email.ts`
- Create: `src/components/emails/request-received.tsx`
- Create: `src/components/emails/payment-received.tsx`
- Create: `src/components/emails/appointment-confirmed.tsx`
- Create: `src/components/emails/request-progress.tsx`

- [ ] **Step 1: Wrapper**

```ts
import type { ReactElement } from "react";
import { getResendClient } from "@/lib/auth";

interface SendStudentEmailInput {
  to: string;
  subject: string;
  react: ReactElement;
}

export async function sendStudentEmail(input: SendStudentEmailInput) {
  if (!process.env.RESEND_API_KEY) {
    console.warn("RESEND_API_KEY is not set; skipping email", {
      subject: input.subject,
    });
    return;
  }

  try {
    await getResendClient().emails.send({
      from: `${process.env.EMAIL_SENDER_NAME} <${process.env.EMAIL_SENDER_ADDRESS}>`,
      to: input.to,
      subject: input.subject,
      react: input.react,
    });
  } catch (error) {
    console.error("Failed to send student email", {
      subject: input.subject,
      error,
    });
  }
}
```

- [ ] **Step 2: Templates**

Each is a default-exported function following the structure of `src/components/emails/password-reset.tsx` (`Html`, `Tailwind`, `Head`, `Body`, `Container`, `Section`, `Text`, `Button`, `Hr`). Props:

| Template | Props | Subject |
|---|---|---|
| `RequestReceivedEmail` | `{ name, documentName, quantity, total, requestUrl }` | `We received your ${documentName} request` |
| `PaymentReceivedEmail` | `{ name, documentName, amount, paidAt }` | `Payment received — ${documentName}` |
| `AppointmentConfirmedEmail` | `{ name, documentName, date, timeSlot, appointmentsUrl }` | `Your pickup is booked — ${documentName}` |
| `RequestProgressEmail` | `{ name, documentName, status, requestsUrl }` | `Your ${documentName} request is ${status.toLowerCase()}` |

Copy voice from the existing templates; keep each under ~50 lines.

- [ ] **Step 3: Commit**

```bash
npx tsc --noEmit
git add src/lib/email.ts src/components/emails
git commit -m "feat(email): add student email wrapper and templates"
```

---

### Task 21: Wire the four triggers

**Files:**
- Modify: `src/app/(student)/dashboard/requests/actions.ts`
- Modify: `src/lib/payments.ts`
- Modify: `src/lib/payments.test.ts`
- Modify: `src/app/(admin)/admin/requests/actions.ts`
- Modify: `src/app/(student)/dashboard/appointments/actions.ts`

- [ ] **Step 1: Mock the email module in tests**

At the top of `src/lib/payments.test.ts`:

```ts
vi.mock("@/lib/email", () => ({
  sendStudentEmail: vi.fn().mockResolvedValue(undefined),
}));

import { sendStudentEmail } from "@/lib/email";
```

Add to the paid test:

```ts
expect(sendStudentEmail).toHaveBeenCalledTimes(1);
```

and to the no-op test:

```ts
expect(sendStudentEmail).not.toHaveBeenCalled();
```

- [ ] **Step 2: `confirmPaymentPaid`**

Add `email: true` to the `user` select in `paymentContextSelect`. After the transaction commits, send the email once:

```ts
if (studentProfileId) {
  // notification already created inside the transaction
}

await sendStudentEmail({
  to: payment.documentRequest.user.email,
  subject: `Payment received — ${payment.documentRequest.documentType.name}`,
  react: PaymentReceivedEmail({
    name: payment.documentRequest.user.name ?? "there",
    documentName: payment.documentRequest.documentType.name,
    amount: payment.amount,
    paidAt: new Date().toLocaleDateString("en-PH", {
      month: "long",
      day: "numeric",
      year: "numeric",
    }),
  }),
});
```

Place it after `return true` is impossible (the function returns inside the transaction callback), so restructure: have the transaction return the context it needs, then send after:

```ts
const result = await prisma.$transaction(async (tx) => { /* ... */ return { payment, studentProfileId }; });
if (!result) return false;
await sendStudentEmail({ ... });
return true;
```

`user` select becomes `{ select: { id: true, name: true, email: true, studentProfile: { select: { id: true } } } }`.

- [ ] **Step 3: Request created**

In `createDocumentRequest`, after the transaction and only in the created branch (not the `P2002` recovery branch):

```ts
await sendStudentEmail({
  to: session.user.email,
  subject: `We received your ${documentType.name} request`,
  react: RequestReceivedEmail({
    name: session.user.name ?? "there",
    documentName: documentType.name,
    quantity,
    total: totalPrice,
    requestUrl: `${process.env.NEXT_PUBLIC_BASE_URL}/dashboard/requests/${request.id}`,
  }),
});
```

- [ ] **Step 4: Appointment booked**

At the end of `createAppointment`, after the transaction resolves:

```ts
await sendStudentEmail({
  to: session.user.email,
  subject: `Your pickup is booked — ${request.documentType.name}`,
  react: AppointmentConfirmedEmail({
    name: session.user.name ?? "there",
    documentName: request.documentType.name,
    date: dateLabel,
    timeSlot:
      timeSlot === "AM"
        ? "AM Session (8:00 - 12:00)"
        : "PM Session (1:00 - 5:00)",
    appointmentsUrl: `${process.env.NEXT_PUBLIC_BASE_URL}/dashboard/appointments`,
  }),
});
```

- [ ] **Step 5: Progress**

In `updateRequestStatus`, add `email: true` and `name: true` to the `user` select, capture `const previousStatus = request.status;`, and after the transaction:

```ts
if (
  previousStatus !== status &&
  ["Processing", "Ready", "Completed"].includes(status)
) {
  await sendStudentEmail({
    to: request.user.email,
    subject: `Your ${request.documentType.name} request is ${status.toLowerCase()}`,
    react: RequestProgressEmail({
      name: request.user.name ?? "there",
      documentName: request.documentType.name,
      status,
      requestsUrl: `${process.env.NEXT_PUBLIC_BASE_URL}/dashboard/requests`,
    }),
  });
}
```

- [ ] **Step 6: Full verification**

```bash
npm test && npm run lint && npm run build
```

Expected: all suites pass, lint 0 errors, build succeeds.

- [ ] **Step 7: Commit**

```bash
git add -A
git commit -m "feat(email): notify students on request, payment, booking, and progress"
```

---

## Manual QA

Run the spec's 19 scenarios from `2026-11-29-request-payment-appointment-flow-design.md`. Before starting, open a few dates in `/admin/appointments → Availability`, including one exactly 7 days out and one exactly 90 days out, and create a `DocumentType` (the database was reset and the catalog is empty).

The highest-value checks:

1. New request lands on the stepper with step 3 disabled.
2. Cash unlocks step 3 immediately; online does not until paid.
3. Channel switch relocks step 3 and cancels the old Xendit session.
4. `today + 6` cannot be opened by an admin; `today + 7` can.
5. Cancelling then rebooking reuses the same appointment row.
6. Rejecting a request or refunding a payment cancels a `Scheduled` appointment.

## Risks

- **Timezone:** the window is computed in server-local time. If the deployment runs UTC, `today + 7` lands a day early for Manila users. Verify `TZ` on the host; the existing appointment code already has this assumption.
- **Calendar prop drift:** `react-day-picker` v9 renamed several props. Task 18 depends on `onDayClick` / `modifiers`; check `src/components/ui/calendar.tsx` before wiring the availability editor.
- **Double email:** `adminMarkPaymentPaid` calls `confirmPaymentPaid`, so it must not send its own payment email. The plan only wires the email inside `confirmPaymentPaid`.
