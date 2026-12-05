# Dashboard Hub Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Turn the student dashboard into a profile-first hub, reduce the sidebar to Application/Transactions/Legal, rename student-facing Request/Appointment/Settings, and let students cancel unpaid applications.

**Architecture:** Keep the existing Prisma models and the three-step application flow. Move the student request route tree to `applications`, replace old routes with redirect pages, add a read-only profile overview on `/dashboard`, and build a stacked Transactions page that reuses the existing payments and appointments components.

**Tech Stack:** Next.js 16 App Router, React 19, TypeScript, Prisma, Vitest, Tailwind/shadcn, UploadThing, Xendit.

---

## File Structure

### New files

| File | Responsibility |
|---|---|
| `src/lib/application-rules.ts` | Pure cancellation eligibility rule |
| `src/lib/application-rules.test.ts` | Unit tests for the rule |
| `src/app/(student)/dashboard/applications/…` | Moved request tree (page, new form, stepper, actions, list) |
| `src/app/(student)/dashboard/applications/cancel.test.ts` | Cancellation server-action tests |
| `src/app/(student)/dashboard/requests/page.tsx` | Redirect to applications |
| `src/app/(student)/dashboard/requests/new/page.tsx` | Redirect to new application |
| `src/app/(student)/dashboard/requests/[id]/page.tsx` | Redirect to application detail, preserving query |
| `src/app/(student)/dashboard/profile/page.tsx` | Edit profile page (moved from settings) |
| `src/app/(student)/dashboard/profile/actions.ts` | `getProfile`, `updateProfile` (moved) |
| `src/app/(student)/dashboard/profile/image-actions.ts` | `updateProfileImage` (moved) |
| `src/app/(student)/dashboard/profile/ProfileForm.tsx` | Profile edit form (moved) |
| `src/app/(student)/dashboard/settings/page.tsx` | Redirect to `/dashboard/profile` |
| `src/app/(student)/dashboard/documents/page.tsx` | Redirect to new application |
| `src/app/(student)/dashboard/notifications/page.tsx` | Redirect to dashboard |
| `src/app/(student)/dashboard/appointments/page.tsx` | Redirect to transactions |
| `src/app/(student)/dashboard/appointments/new/page.tsx` | Redirect to applications |
| `src/app/(student)/dashboard/payments/page.tsx` | Redirect to transactions |
| `src/app/(student)/dashboard/transactions/page.tsx` | Stacked transactions page |
| `src/app/(student)/dashboard/transactions/CancellableApplications.tsx` | Client cancel list and dialog |
| `src/components/dashboard/profile-avatar.tsx` | Avatar upload with empty silhouette |
| `src/components/dashboard/info-card.tsx` | Read-only profile info card |

### Modified files

| File | Change |
|---|---|
| `src/components/app-sidebar.tsx` | Application + Transactions + Legal only; logo links home |
| `src/components/dashboard-header.tsx` | New breadcrumb labels and application-detail fallback |
| `src/app/(student)/dashboard/page.tsx` | Replace overview with profile overview |
| `src/app/(student)/dashboard/loading.tsx` | Simplify skeleton |
| `src/app/(student)/dashboard/appointments/AppointmentsList.tsx` | Import moved flow actions; repoint booking CTAs |
| `src/components/dashboard/flow-step-indicator.tsx` | Import flow types from applications |
| `src/app/(student)/dashboard/applications/…` | Rename links/copy to applications |
| `src/app/(student)/dashboard/payments/…` | Repoint links to applications/transactions |
| `src/app/(student)/dashboard/appointments/actions.ts` | Remove chooser action; repoint email path |
| `src/lib/notifications.ts` | Repoint notification URLs |
| `src/lib/email.ts` | Repoint email URLs and rename student copy |
| `src/components/emails/document-request-status.tsx` | Rename Request to Application |
| `src/lib/payments.ts` | Repoint payment notification URLs |
| `src/lib/email.test.ts` | Update expected URLs and copy |
| `src/app/(admin)/admin/students/actions.ts` | Repoint application CTA |
| `src/app/(admin)/admin/appointments/actions.ts` | Repoint appointment email/revalidate |
| `src/app/(admin)/admin/payments/actions.ts` | Repoint payment email |
| `src/app/(admin)/admin/requests/RequestsManager.tsx` | Add Cancelled badge/filter |
| `src/app/(admin)/admin/requests/RequestDetailDialog.tsx` | Add Cancelled badge/no-action |

### Deleted files

- `src/app/(student)/dashboard/actions.ts`
- `src/components/dashboard/activity-feed.tsx`
- `src/components/dashboard/balance-card.tsx`
- `src/components/dashboard/quick-actions.tsx`
- `src/components/dashboard/upcoming-appointment.tsx`
- `src/app/(student)/dashboard/appointments/new/EligibleRequestChooser.tsx`

---

## Task 1: Add the Cancellation Rule

**Files:**
- Create: `src/lib/application-rules.ts`
- Create: `src/lib/application-rules.test.ts`

- [ ] **Step 1: Write the failing tests**

Create `src/lib/application-rules.test.ts`:

```ts
import { describe, expect, it } from "vitest";
import { canCancelApplication } from "./application-rules";

describe("canCancelApplication", () => {
  const base = {
    requestStatus: "Pending",
    paymentStatus: "Pending",
    appointmentStatus: null,
  };

  it("allows an unpaid application with no appointment", () => {
    expect(canCancelApplication(base)).toBe(true);
  });

  it("allows an application whose appointment was cancelled", () => {
    expect(
      canCancelApplication({ ...base, appointmentStatus: "Cancelled" }),
    ).toBe(true);
  });

  it("rejects a paid application", () => {
    expect(canCancelApplication({ ...base, paymentStatus: "Paid" })).toBe(
      false,
    );
  });

  it("rejects a refunded application", () => {
    expect(canCancelApplication({ ...base, paymentStatus: "Refunded" })).toBe(
      false,
    );
  });

  it.each(["Scheduled", "Completed", "No-show"])(
    "rejects an application with a %s appointment",
    (appointmentStatus) => {
      expect(canCancelApplication({ ...base, appointmentStatus })).toBe(false);
    },
  );

  it.each(["Completed", "Rejected", "Cancelled"])(
    "rejects a %s request",
    (requestStatus) => {
      expect(canCancelApplication({ ...base, requestStatus })).toBe(false);
    },
  );
});
```

- [ ] **Step 2: Run the tests to verify they fail**

Run:

```bash
npx vitest run src/lib/application-rules.test.ts
```

Expected: FAIL because `./application-rules` cannot be resolved.

- [ ] **Step 3: Write the rule**

Create `src/lib/application-rules.ts`:

```ts
const TERMINAL_REQUEST_STATUSES = ["Completed", "Rejected", "Cancelled"];
const BLOCKING_PAYMENT_STATUSES = ["Paid", "Refunded"];
const BLOCKING_APPOINTMENT_STATUSES = ["Scheduled", "Completed", "No-show"];

export interface CancelApplicationInput {
  requestStatus: string;
  paymentStatus: string | null | undefined;
  appointmentStatus: string | null | undefined;
}

/**
 * A student may cancel only before money is committed and before an active
 * pickup exists. A previously cancelled appointment does not block.
 */
export function canCancelApplication({
  requestStatus,
  paymentStatus,
  appointmentStatus,
}: CancelApplicationInput): boolean {
  if (TERMINAL_REQUEST_STATUSES.includes(requestStatus)) return false;
  if (paymentStatus && BLOCKING_PAYMENT_STATUSES.includes(paymentStatus)) {
    return false;
  }
  if (
    appointmentStatus &&
    BLOCKING_APPOINTMENT_STATUSES.includes(appointmentStatus)
  ) {
    return false;
  }
  return true;
}
```

- [ ] **Step 4: Run the tests to verify they pass**

Run:

```bash
npx vitest run src/lib/application-rules.test.ts
```

Expected: PASS, 12 tests.

- [ ] **Step 5: Commit**

```bash
git add src/lib/application-rules.ts src/lib/application-rules.test.ts
git commit -m "feat: add application cancellation rule"
```

---

## Task 2: Move the Request Route Tree to Applications

**Files:**
- Move: `src/app/(student)/dashboard/requests` → `src/app/(student)/dashboard/applications`
- Create: `src/app/(student)/dashboard/requests/page.tsx`
- Create: `src/app/(student)/dashboard/requests/new/page.tsx`
- Create: `src/app/(student)/dashboard/requests/[id]/page.tsx`
- Modify: `src/app/(student)/dashboard/appointments/AppointmentsList.tsx:42`
- Modify: `src/components/dashboard/flow-step-indicator.tsx:3`

- [ ] **Step 1: Move the tree**

Run:

```bash
git mv "src/app/(student)/dashboard/requests" "src/app/(student)/dashboard/applications"
```

If `applications` already exists, move the contents into it instead.

- [ ] **Step 2: Update imports that still point at the old tree**

In `src/app/(student)/dashboard/appointments/AppointmentsList.tsx`, change:

```tsx
import { getAvailableAppointmentDates } from "../requests/flow-actions";
```

to:

```tsx
import { getAvailableAppointmentDates } from "../applications/flow-actions";
```

In `src/components/dashboard/flow-step-indicator.tsx`, change:

```tsx
import type { FlowStep } from "@/app/(student)/dashboard/requests/[id]/flow-types";
```

to:

```tsx
import type { FlowStep } from "@/app/(student)/dashboard/applications/[id]/flow-types";
```

- [ ] **Step 3: Update links inside the moved tree**

In `src/app/(student)/dashboard/applications/RequestsList.tsx`, replace every `/dashboard/requests` with `/dashboard/applications`:

```tsx
<Link href="/dashboard/applications/new">
```

and:

```tsx
<Link href={`/dashboard/applications/${request.id}`}>
```

In `src/app/(student)/dashboard/applications/new/NewRequestForm.tsx`, replace the three `/dashboard/requests` paths:

```tsx
router.push(`/dashboard/applications/${result.requestId}`);
```

```tsx
onClick={() => router.push("/dashboard/applications")}
```

```tsx
onClick={() => router.push("/dashboard/applications")}
```

In `src/app/(student)/dashboard/applications/actions.ts`, change the email action path:

```ts
actionPath: `/dashboard/applications/${request.id}`,
```

In `src/app/(student)/dashboard/applications/[id]/AppointmentStep.tsx`, change:

```tsx
<Link href="/dashboard/transactions">Reschedule or cancel</Link>
```

- [ ] **Step 4: Create the old-route redirect pages**

Create `src/app/(student)/dashboard/requests/page.tsx`:

```tsx
import { redirect } from "next/navigation";

export default function RequestsRedirectPage() {
  redirect("/dashboard/applications");
}
```

Create `src/app/(student)/dashboard/requests/new/page.tsx`:

```tsx
import { redirect } from "next/navigation";

export default function NewRequestRedirectPage() {
  redirect("/dashboard/applications/new");
}
```

Create `src/app/(student)/dashboard/requests/[id]/page.tsx`:

```tsx
import { redirect } from "next/navigation";

export default async function RequestDetailRedirectPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const { id } = await params;
  const search = await searchParams;
  const query = new URLSearchParams();

  for (const [key, value] of Object.entries(search)) {
    if (Array.isArray(value)) {
      value.forEach((entry) => query.append(key, entry));
    } else if (value !== undefined) {
      query.set(key, value);
    }
  }

  const suffix = query.toString();
  redirect(
    `/dashboard/applications/${encodeURIComponent(id)}${
      suffix ? `?${suffix}` : ""
    }`,
  );
}
```

- [ ] **Step 5: Run the moved tests and typecheck**

Run:

```bash
npm test
npx tsc --noEmit
```

Expected: all existing tests pass and no TypeScript errors.

- [ ] **Step 6: Commit**

```bash
git add -A
git commit -m "refactor: move student request routes to applications"
```

---

## Task 3: Add the Student Cancellation Action

**Files:**
- Modify: `src/app/(student)/dashboard/applications/actions.ts`
- Modify: `src/app/(student)/dashboard/applications/actions.test.ts`
- Create: `src/app/(student)/dashboard/applications/cancel.test.ts`

- [ ] **Step 1: Write the failing cancellation tests**

Create `src/app/(student)/dashboard/applications/cancel.test.ts`:

```ts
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
```

- [ ] **Step 2: Run the tests to verify they fail**

Run:

```bash
npx vitest run "src/app/(student)/dashboard/applications/cancel.test.ts"
```

Expected: FAIL because `cancelApplication` is not exported.

- [ ] **Step 3: Add the server action**

At the top of `src/app/(student)/dashboard/applications/actions.ts`, add:

```ts
import { revalidatePath } from "next/cache";
import { requireStudent } from "@/lib/auth-guards";
import { canCancelApplication } from "@/lib/application-rules";
import { cancelSession } from "@/lib/xendit";
```

Then append:

```ts
export async function cancelApplication(requestId: string) {
  const session = await requireStudent();

  const request = await prisma.documentRequest.findFirst({
    where: { id: requestId, userId: session.user.id },
    include: {
      payment: {
        select: {
          id: true,
          status: true,
          amount: true,
          providerCheckoutId: true,
        },
      },
      appointment: { select: { status: true } },
    },
  });

  if (!request) {
    throw new Error("Application not found");
  }

  const profile = await prisma.studentProfile.findUnique({
    where: { userId: session.user.id },
    select: { id: true },
  });

  if (!profile) {
    throw new Error("Student profile not found");
  }

  if (
    !canCancelApplication({
      requestStatus: request.status,
      paymentStatus: request.payment?.status ?? null,
      appointmentStatus: request.appointment?.status ?? null,
    })
  ) {
    throw new Error("This application can no longer be cancelled.");
  }

  if (request.payment?.providerCheckoutId) {
    try {
      await cancelSession(request.payment.providerCheckoutId);
    } catch (error) {
      console.error("Could not cancel Xendit session for application", error);
    }
  }

  await prisma.$transaction(async (tx) => {
    const current = await tx.documentRequest.findFirst({
      where: { id: requestId, userId: session.user.id },
      include: {
        payment: { select: { id: true, status: true, amount: true } },
        appointment: { select: { status: true } },
      },
    });

    if (!current) {
      throw new Error("Application not found");
    }

    if (
      !canCancelApplication({
        requestStatus: current.status,
        paymentStatus: current.payment?.status ?? null,
        appointmentStatus: current.appointment?.status ?? null,
      })
    ) {
      throw new Error("This application can no longer be cancelled.");
    }

    await tx.documentRequest.update({
      where: { id: current.id },
      data: { status: "Cancelled" },
    });

    if (
      current.payment &&
      ["Pending", "Failed"].includes(current.payment.status)
    ) {
      await tx.payment.update({
        where: { id: current.payment.id },
        data: { status: "Cancelled", failureReason: null },
      });

      await recordPaymentEvent(tx, {
        paymentId: current.payment.id,
        type: "CANCELLED",
        fromStatus: current.payment.status,
        toStatus: "Cancelled",
        amount: current.payment.amount,
        actor: {
          type: "Student",
          userId: session.user.id,
          name: session.user.name ?? session.user.email,
        },
        source: "student_flow",
        message: "Cancelled by student",
      });
    }

    await tx.notification.create({
      data: {
        studentProfileId: profile.id,
        title: "Application Cancelled",
        message: `Your application ${current.referenceNumber} has been cancelled.`,
        type: "CANCELLED",
        relatedEntityType: "document_request",
        relatedEntityId: current.id,
      },
    });
  });

  revalidatePath("/dashboard");
  revalidatePath("/dashboard/applications");
  revalidatePath("/dashboard/transactions");

  return { success: true as const };
}
```

- [ ] **Step 4: Mock the cache in the existing action tests**

In `src/app/(student)/dashboard/applications/actions.test.ts`, add next to the other mocks:

```ts
vi.mock("next/cache", () => ({
  revalidatePath: vi.fn(),
}));
```

- [ ] **Step 5: Run the tests to verify they pass**

Run:

```bash
npx vitest run "src/app/(student)/dashboard/applications/cancel.test.ts"
npm test
```

Expected: the cancellation tests pass and the full suite stays green.

- [ ] **Step 6: Commit**

```bash
git add "src/app/(student)/dashboard/applications/actions.ts" "src/app/(student)/dashboard/applications/actions.test.ts" "src/app/(student)/dashboard/applications/cancel.test.ts"
git commit -m "feat: let students cancel unpaid applications"
```

---

## Task 4: Move Settings to Profile and Redirect the Other Old Routes

**Files:**
- Move: `src/app/(student)/dashboard/settings/profile/actions.ts` → `src/app/(student)/dashboard/profile/actions.ts`
- Move: `src/app/(student)/dashboard/settings/profile/ProfileForm.tsx` → `src/app/(student)/dashboard/profile/ProfileForm.tsx`
- Move: `src/app/(student)/dashboard/settings/actions.ts` → `src/app/(student)/dashboard/profile/image-actions.ts`
- Move: `src/app/(student)/dashboard/settings/page.tsx` → `src/app/(student)/dashboard/profile/page.tsx`
- Create: `src/app/(student)/dashboard/settings/page.tsx`
- Create: `src/app/(student)/dashboard/documents/page.tsx`
- Create: `src/app/(student)/dashboard/notifications/page.tsx`
- Create: `src/app/(student)/dashboard/appointments/page.tsx`
- Create: `src/app/(student)/dashboard/appointments/new/page.tsx`
- Create: `src/app/(student)/dashboard/payments/page.tsx`
- Delete: `src/app/(student)/dashboard/appointments/new/EligibleRequestChooser.tsx`
- Modify: `src/app/(student)/dashboard/appointments/actions.ts` (remove `getEligibleRequests`)
- Modify: `src/app/(student)/dashboard/profile/ProfileForm.tsx`

- [ ] **Step 1: Move the settings files**

Run:

```bash
mkdir -p "src/app/(student)/dashboard/profile"
git mv "src/app/(student)/dashboard/settings/profile/actions.ts" "src/app/(student)/dashboard/profile/actions.ts"
git mv "src/app/(student)/dashboard/settings/profile/ProfileForm.tsx" "src/app/(student)/dashboard/profile/ProfileForm.tsx"
git mv "src/app/(student)/dashboard/settings/actions.ts" "src/app/(student)/dashboard/profile/image-actions.ts"
git mv "src/app/(student)/dashboard/settings/page.tsx" "src/app/(student)/dashboard/profile/page.tsx"
rmdir "src/app/(student)/dashboard/settings/profile" "src/app/(student)/dashboard/settings"
```

- [ ] **Step 2: Fix the moved profile form imports**

In `src/app/(student)/dashboard/profile/ProfileForm.tsx`, change:

```tsx
import { updateProfile } from "./actions";
import { updateProfileImage } from "../actions";
```

to:

```tsx
import { updateProfile } from "./actions";
import { updateProfileImage } from "./image-actions";
```

Change:

```tsx
import { course, yearLevel, gender } from "../../onboarding/data";
```

to:

```tsx
import { course, yearLevel, gender } from "../onboarding/data";
```

- [ ] **Step 3: Rename the moved profile page**

Replace the imports and copy in `src/app/(student)/dashboard/profile/page.tsx`:

```tsx
import { getProfile } from "./actions";
import { ProfileForm } from "./ProfileForm";

export default async function ProfilePage() {
  const data = await getProfile();

  if (!data) {
    return (
      <div className="max-w-2xl">
        <p className="text-muted-foreground">
          Complete your onboarding first to access your profile.
        </p>
      </div>
    );
  }

  return (
    <div className="space-y-8 mx-auto max-w-2xl">
      <div>
        <h1 className="text-3xl font-bold tracking-tight">Profile</h1>
        <p className="text-muted-foreground mt-1.5">
          Manage your personal information
        </p>
      </div>
      <ProfileForm initialData={data} />
    </div>
  );
}
```

- [ ] **Step 4: Create the redirect pages**

Create `src/app/(student)/dashboard/settings/page.tsx`:

```tsx
import { redirect } from "next/navigation";

export default function SettingsRedirectPage() {
  redirect("/dashboard/profile");
}
```

Create `src/app/(student)/dashboard/documents/page.tsx`:

```tsx
import { redirect } from "next/navigation";

export default function DocumentsRedirectPage() {
  redirect("/dashboard/applications/new");
}
```

Create `src/app/(student)/dashboard/notifications/page.tsx`:

```tsx
import { redirect } from "next/navigation";

export default function NotificationsRedirectPage() {
  redirect("/dashboard");
}
```

Create `src/app/(student)/dashboard/appointments/page.tsx`:

```tsx
import { redirect } from "next/navigation";

export default function AppointmentsRedirectPage() {
  redirect("/dashboard/transactions");
}
```

Create `src/app/(student)/dashboard/payments/page.tsx`:

```tsx
import { redirect } from "next/navigation";

export default function PaymentsRedirectPage() {
  redirect("/dashboard/transactions");
}
```

Create `src/app/(student)/dashboard/appointments/new/page.tsx`:

```tsx
import { redirect } from "next/navigation";

export default function NewAppointmentRedirectPage() {
  redirect("/dashboard/applications");
}
```

- [ ] **Step 5: Delete the standalone booking chooser**

Run:

```bash
git rm "src/app/(student)/dashboard/appointments/new/EligibleRequestChooser.tsx"
```

In `src/app/(student)/dashboard/appointments/actions.ts`, delete the whole `getEligibleRequests` function (from `export async function getEligibleRequests()` through its closing `}`). Leave `createAppointment` and the rest of the file untouched.

- [ ] **Step 6: Typecheck**

Run:

```bash
npx tsc --noEmit
```

Expected: no TypeScript errors. If `getEligibleRequests` is still imported anywhere, remove the import.

- [ ] **Step 7: Commit**

```bash
git add -A
git commit -m "refactor: move settings to profile and redirect old routes"
```

---

## Task 5: Restructure the Sidebar

**Files:**
- Modify: `src/components/app-sidebar.tsx`

- [ ] **Step 1: Replace the navigation arrays and icons**

Replace the import block in `src/components/app-sidebar.tsx` with:

```tsx
import Image from "next/image";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  ClipboardList,
  CreditCard,
  Lock,
  Scale,
  ShieldCheck,
} from "lucide-react";
```

Remove `LayoutDashboard`, `FileText`, `Calendar`, `Bell`, `Settings`, and `PhilippinePeso`.

Replace `mainNavigation` with:

```tsx
const studentNavigation = [
  {
    title: "Menu",
    items: [
      {
        title: "Application",
        url: "/dashboard/applications",
        icon: ClipboardList,
      },
      {
        title: "Transactions",
        url: "/dashboard/transactions",
        icon: CreditCard,
      },
    ],
  },
];
```

Keep `legalNavigation` unchanged.

- [ ] **Step 2: Replace the main navigation render**

Replace the existing `{mainNavigation.map((group) => (` block with `{studentNavigation.map((group) => (`. Inside the item loop, change the active check to:

```tsx
const isActive =
  pathname === item.url || pathname.startsWith(`${item.url}/`);
```

- [ ] **Step 3: Make the logo link home**

Replace the header block with:

```tsx
<SidebarHeader>
  <SidebarMenu>
    <SidebarMenuItem>
      <SidebarMenuButton size="lg" asChild>
        <Link href="/dashboard" onClick={() => setOpenMobile(false)}>
          <div className="flex aspect-square size-8 items-center justify-center rounded-lg">
            <Image
              src="/icon.svg"
              alt="OneClick Credentials"
              width={20}
              height={20}
              className="size-7"
            />
          </div>
          <div className="grid flex-1 text-left leading-tight text-base">
            <span className="truncate font-semibold">
              OneClick Credentials
            </span>
          </div>
        </Link>
      </SidebarMenuButton>
    </SidebarMenuItem>
  </SidebarMenu>
</SidebarHeader>
```

- [ ] **Step 4: Typecheck and lint**

Run:

```bash
npx tsc --noEmit
npm run lint
```

Expected: no new errors or warnings.

- [ ] **Step 5: Commit**

```bash
git add src/components/app-sidebar.tsx
git commit -m "feat: simplify student sidebar to application, transactions, and legal"
```

---

## Task 6: Update Header Breadcrumb Labels

**Files:**
- Modify: `src/components/dashboard-header.tsx:19-32`

- [ ] **Step 1: Replace the label map**

Replace:

```tsx
const routeLabels: Record<string, string> = {
  onboarding: "Onboarding",
  requests: "Requests",
  documents: "Documents",
  appointments: "Appointments",
  settings: "Settings",
};
```

with:

```tsx
const routeLabels: Record<string, string> = {
  onboarding: "Onboarding",
  verification: "Verification",
  applications: "Applications",
  transactions: "Transactions",
  profile: "Profile",
  new: "New Application",
};
```

- [ ] **Step 2: Add the application-detail fallback**

Replace:

```tsx
const currentSegment = segments[segments.length - 1];
const currentLabel = currentSegment ? routeLabels[currentSegment] : null;
```

with:

```tsx
const section = segments[1];
const currentSegment = segments[segments.length - 1];
const isApplicationDetail =
  section === "applications" &&
  segments.length > 2 &&
  currentSegment !== "new";
const currentLabel = isApplicationDetail
  ? "Applications"
  : currentSegment
    ? routeLabels[currentSegment]
    : null;
```

- [ ] **Step 3: Typecheck**

Run:

```bash
npx tsc --noEmit
```

Expected: no TypeScript errors.

- [ ] **Step 4: Commit**

```bash
git add src/components/dashboard-header.tsx
git commit -m "feat: update dashboard breadcrumb labels"
```

---

## Task 7: Build the Profile Overview Dashboard

**Files:**
- Create: `src/components/dashboard/info-card.tsx`
- Create: `src/components/dashboard/profile-avatar.tsx`
- Replace: `src/app/(student)/dashboard/page.tsx`
- Replace: `src/app/(student)/dashboard/loading.tsx`
- Delete: `src/app/(student)/dashboard/actions.ts`
- Delete: `src/components/dashboard/activity-feed.tsx`
- Delete: `src/components/dashboard/balance-card.tsx`
- Delete: `src/components/dashboard/quick-actions.tsx`
- Delete: `src/components/dashboard/upcoming-appointment.tsx`

- [ ] **Step 1: Create the info card**

Create `src/components/dashboard/info-card.tsx`:

```tsx
import type { LucideIcon } from "lucide-react";
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";

interface InfoRow {
  label: string;
  value: string;
}

interface InfoCardProps {
  title: string;
  icon: LucideIcon;
  rows: InfoRow[];
}

export function InfoCard({ title, icon: Icon, rows }: InfoCardProps) {
  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2 text-base">
          <Icon className="h-4 w-4 text-muted-foreground" />
          {title}
        </CardTitle>
      </CardHeader>
      <CardContent className="space-y-3">
        {rows.map((row) => (
          <div
            key={row.label}
            className="flex items-start justify-between gap-4 text-sm"
          >
            <span className="text-muted-foreground">{row.label}</span>
            <span className="text-right font-medium">{row.value}</span>
          </div>
        ))}
      </CardContent>
    </Card>
  );
}
```

- [ ] **Step 2: Create the avatar uploader**

Create `src/components/dashboard/profile-avatar.tsx`:

```tsx
"use client";

import { useRef, useState, type ChangeEvent } from "react";
import { useRouter } from "next/navigation";
import Image from "next/image";
import { Camera, Loader2, User } from "lucide-react";
import { toast } from "sonner";
import { useUploadThing } from "@/utils/uploadthing";
import { updateProfileImage } from "@/app/(student)/dashboard/profile/image-actions";

interface ProfileAvatarProps {
  image: string | null;
  name: string;
}

export function ProfileAvatar({ image, name }: ProfileAvatarProps) {
  const router = useRouter();
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [imageUrl, setImageUrl] = useState<string | null>(image);
  const [uploading, setUploading] = useState(false);
  const { startUpload } = useUploadThing("profileImage");

  async function handleFileChange(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    if (!file) return;

    setUploading(true);

    try {
      const result = await startUpload([file], {});
      const url = result?.[0]?.ufsUrl;

      if (!url) {
        throw new Error("Upload failed");
      }

      const saved = await updateProfileImage(url);
      if (!saved.success) {
        throw new Error(saved.error ?? "Failed to save image");
      }

      setImageUrl(url);
      router.refresh();
      toast.success("Profile picture updated");
    } catch (error) {
      console.error("Profile image upload failed", error);
      toast.error(
        error instanceof Error ? error.message : "Failed to upload image",
      );
    } finally {
      setUploading(false);
      event.target.value = "";
    }
  }

  return (
    <div className="relative shrink-0">
      <button
        type="button"
        onClick={() => fileInputRef.current?.click()}
        disabled={uploading}
        className="group relative flex size-24 items-center justify-center overflow-hidden rounded-full border bg-muted"
        aria-label={`Upload profile picture for ${name}`}
      >
        {imageUrl ? (
          <Image
            src={imageUrl}
            alt={name}
            width={96}
            height={96}
            className="size-24 object-cover"
            unoptimized
          />
        ) : (
          <User className="size-12 text-muted-foreground" aria-hidden />
        )}
        <span className="absolute inset-0 flex items-center justify-center bg-black/40 opacity-0 transition-opacity group-hover:opacity-100">
          {uploading ? (
            <Loader2 className="size-5 animate-spin text-white" />
          ) : (
            <Camera className="size-5 text-white" />
          )}
        </span>
      </button>
      <input
        ref={fileInputRef}
        type="file"
        accept="image/*"
        className="hidden"
        onChange={handleFileChange}
      />
    </div>
  );
}
```

- [ ] **Step 3: Replace the dashboard page**

Replace `src/app/(student)/dashboard/page.tsx` with:

```tsx
import Link from "next/link";
import { format } from "date-fns";
import { AlertCircle, GraduationCap, Mail, User } from "lucide-react";
import { getProfile } from "./profile/actions";
import { InfoCard } from "@/components/dashboard/info-card";
import { ProfileAvatar } from "@/components/dashboard/profile-avatar";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { parseDateOnly } from "@/lib/appointment-rules";
import { course, gender, yearLevel } from "./onboarding/data";

function labelFor(
  options: { value: string; name: string }[],
  value: string,
): string {
  return options.find((option) => option.value === value)?.name ?? value;
}

export default async function DashboardPage() {
  const data = await getProfile();

  if (!data) {
    return (
      <Card>
        <CardContent className="py-12 text-center">
          <p className="text-muted-foreground">
            Complete your profile to see your student information.
          </p>
          <Button className="mt-4" asChild>
            <Link href="/dashboard/onboarding">Complete Profile</Link>
          </Button>
        </CardContent>
      </Card>
    );
  }

  return (
    <div className="space-y-6">
      <Card>
        <CardContent className="flex flex-col gap-5 p-6 sm:flex-row sm:items-center">
          <ProfileAvatar image={data.image} name={data.fullName} />

          <div className="min-w-0 flex-1 space-y-2">
            <h1 className="truncate text-2xl font-bold tracking-tight">
              {data.fullName}
            </h1>
            <p className="truncate text-sm text-muted-foreground">
              {data.email}
            </p>
            <div className="flex flex-wrap gap-2">
              <Badge variant={data.isVerified ? "default" : "secondary"}>
                {data.isVerified ? "Verified" : "Unverified"}
              </Badge>
              <Badge variant="outline">{data.studentNumber}</Badge>
            </div>
          </div>

          <div className="flex flex-wrap gap-2">
            <Button asChild>
              <Link href="/dashboard/applications/new">New Application</Link>
            </Button>
            <Button asChild variant="outline">
              <Link href="/dashboard/profile">Edit Information</Link>
            </Button>
          </div>
        </CardContent>
      </Card>

      {!data.isVerified && data.declineReason && (
        <div className="flex items-start gap-3 rounded-lg border border-destructive/30 bg-destructive/10 px-4 py-3 text-sm">
          <AlertCircle className="mt-0.5 h-4 w-4 text-destructive" />
          <p>
            <span className="font-medium">Verification declined:</span>{" "}
            {data.declineReason}
          </p>
        </div>
      )}

      <div className="grid gap-4 md:grid-cols-2">
        <InfoCard
          title="School Information"
          icon={GraduationCap}
          rows={[
            { label: "Student Number", value: data.studentNumber },
            { label: "LRN", value: data.lrn },
            { label: "Course", value: labelFor(course, data.course) },
            { label: "Year Level", value: labelFor(yearLevel, data.yearLevel) },
            {
              label: "Verification",
              value: data.isVerified ? "Verified" : "Unverified",
            },
          ]}
        />

        <InfoCard
          title="Personal Information"
          icon={User}
          rows={[
            { label: "Full Name", value: data.fullName },
            { label: "Gender", value: labelFor(gender, data.gender) },
            {
              label: "Birth Date",
              value: format(parseDateOnly(data.birthDate), "MMMM d, yyyy"),
            },
          ]}
        />

        <InfoCard
          title="Contact Details"
          icon={Mail}
          rows={[
            { label: "Email", value: data.email },
            { label: "Phone Number", value: data.phoneNumber },
          ]}
        />
      </div>
    </div>
  );
}
```

Note: `data.image` is `string | null`. `getProfile` currently returns `image: user?.image ?? null`, so the type is correct.

- [ ] **Step 4: Simplify the loading skeleton**

Replace `src/app/(student)/dashboard/loading.tsx` with:

```tsx
import { Skeleton } from "@/components/ui/skeleton";

export default function DashboardLoading() {
  return (
    <div className="space-y-6">
      <Skeleton className="h-40 rounded-xl" />
      <div className="grid gap-4 md:grid-cols-2">
        <Skeleton className="h-56 rounded-xl" />
        <Skeleton className="h-56 rounded-xl" />
      </div>
    </div>
  );
}
```

- [ ] **Step 5: Delete the unused overview files**

Run:

```bash
git rm "src/app/(student)/dashboard/actions.ts"
git rm "src/components/dashboard/activity-feed.tsx"
git rm "src/components/dashboard/balance-card.tsx"
git rm "src/components/dashboard/quick-actions.tsx"
git rm "src/components/dashboard/upcoming-appointment.tsx"
```

Do not delete `src/components/dashboard/stat-card.tsx`; the admin dashboard still uses it.

- [ ] **Step 6: Typecheck and build-check imports**

Run:

```bash
npx tsc --noEmit
npm run lint
```

Expected: no errors. If TypeScript reports an unused import or a broken path, fix the import and rerun.

- [ ] **Step 7: Commit**

```bash
git add -A
git commit -m "feat: replace student dashboard overview with profile hub"
```

---

## Task 8: Return to the Dashboard After Saving the Profile

**Files:**
- Modify: `src/app/(student)/dashboard/profile/ProfileForm.tsx:85-92`

- [ ] **Step 1: Navigate after a successful save**

In `src/app/(student)/dashboard/profile/ProfileForm.tsx`, replace:

```tsx
    if (result.success) {
      toast.success("Profile updated successfully");
    } else {
      toast.error(result.error ?? "Failed to update profile");
    }

    setSaving(false);
```

with:

```tsx
    if (result.success) {
      toast.success("Profile updated successfully");
      router.push("/dashboard");
    } else {
      toast.error(result.error ?? "Failed to update profile");
    }

    setSaving(false);
```

- [ ] **Step 2: Typecheck**

Run:

```bash
npx tsc --noEmit
```

Expected: no TypeScript errors.

- [ ] **Step 3: Commit**

```bash
git add "src/app/(student)/dashboard/profile/ProfileForm.tsx"
git commit -m "feat: return to dashboard after profile save"
```

---

## Task 9: Rename Application List Copy

**Files:**
- Modify: `src/app/(student)/dashboard/applications/RequestsList.tsx`

- [ ] **Step 1: Replace the request copy**

In `src/app/(student)/dashboard/applications/RequestsList.tsx`:

Change:

```tsx
<h1 className="text-2xl font-bold tracking-tight">
  My Document Requests
</h1>
<p className="mt-1 text-muted-foreground">
  Track and manage your document requests
</p>
```

to:

```tsx
<h1 className="text-2xl font-bold tracking-tight">
  My Applications
</h1>
<p className="mt-1 text-muted-foreground">
  Track and manage your applications
</p>
```

Change:

```tsx
<Plus className="mr-2 h-4 w-4" />
New Request
```

to:

```tsx
<Plus className="mr-2 h-4 w-4" />
New Application
```

Change:

```tsx
<h3 className="text-lg font-semibold">No Requests Yet</h3>
<p className="mt-2 text-muted-foreground">
  You haven&apos;t made any document requests yet.
</p>
<Button className="mt-4" asChild>
  <Link href="/dashboard/applications/new">
    Make Your First Request
  </Link>
</Button>
```

to:

```tsx
<h3 className="text-lg font-semibold">No Applications Yet</h3>
<p className="mt-2 text-muted-foreground">
  You haven&apos;t submitted any applications yet.
</p>
<Button className="mt-4" asChild>
  <Link href="/dashboard/applications/new">
    Start Your First Application
  </Link>
</Button>
```

- [ ] **Step 2: Typecheck**

Run:

```bash
npx tsc --noEmit
```

Expected: no TypeScript errors.

- [ ] **Step 3: Commit**

```bash
git add "src/app/(student)/dashboard/applications/RequestsList.tsx"
git commit -m "feat: rename request list copy to applications"
```

---

## Task 10: Build the Transactions Page

**Files:**
- Create: `src/app/(student)/dashboard/transactions/CancellableApplications.tsx`
- Create: `src/app/(student)/dashboard/transactions/page.tsx`

- [ ] **Step 1: Create the cancellable list**

Create `src/app/(student)/dashboard/transactions/CancellableApplications.tsx`:

```tsx
"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { format } from "date-fns";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from "@/components/ui/alert-dialog";
import { cancelApplication } from "../applications/actions";

export interface CancellableApplication {
  id: string;
  referenceNumber: string;
  documentSummary: string;
  totalPrice: number;
  createdAt: Date;
}

interface CancellableApplicationsProps {
  applications: CancellableApplication[];
}

export function CancellableApplications({
  applications,
}: CancellableApplicationsProps) {
  const router = useRouter();
  const [pendingId, setPendingId] = useState<string | null>(null);

  async function handleCancel(id: string) {
    setPendingId(id);

    try {
      await cancelApplication(id);
      toast.success("Application cancelled");
      router.refresh();
    } catch (error) {
      toast.error(
        error instanceof Error ? error.message : "Failed to cancel application",
      );
    } finally {
      setPendingId(null);
    }
  }

  return (
    <Card>
      <CardContent className="divide-y p-0">
        {applications.map((application) => (
          <div
            key={application.id}
            className="flex flex-col gap-3 p-4 sm:flex-row sm:items-center sm:justify-between"
          >
            <div className="min-w-0">
              <p className="font-mono text-xs text-muted-foreground">
                {application.referenceNumber}
              </p>
              <p className="font-medium">{application.documentSummary}</p>
              <p className="text-sm text-muted-foreground">
                ₱{application.totalPrice.toLocaleString()} ·{" "}
                {format(new Date(application.createdAt), "MMM d, yyyy")}
              </p>
            </div>

            <AlertDialog>
              <AlertDialogTrigger asChild>
                <Button
                  variant="destructive"
                  size="sm"
                  disabled={pendingId === application.id}
                >
                  {pendingId === application.id
                    ? "Cancelling..."
                    : "Cancel application"}
                </Button>
              </AlertDialogTrigger>
              <AlertDialogContent>
                <AlertDialogHeader>
                  <AlertDialogTitle>
                    Cancel {application.referenceNumber}?
                  </AlertDialogTitle>
                  <AlertDialogDescription>
                    This cannot be undone. The application will stay in your
                    history as cancelled.
                  </AlertDialogDescription>
                </AlertDialogHeader>
                <AlertDialogFooter>
                  <AlertDialogCancel>Keep application</AlertDialogCancel>
                  <AlertDialogAction
                    onClick={() => handleCancel(application.id)}
                  >
                    Cancel application
                  </AlertDialogAction>
                </AlertDialogFooter>
              </AlertDialogContent>
            </AlertDialog>
          </div>
        ))}
      </CardContent>
    </Card>
  );
}
```

- [ ] **Step 2: Create the transactions page**

Create `src/app/(student)/dashboard/transactions/page.tsx`:

```tsx
import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { auth } from "@/lib/auth";
import prisma from "@/lib/prisma";
import { canCancelApplication } from "@/lib/application-rules";
import { summarizeDocuments } from "@/lib/request-documents";
import { getMyPayments } from "../payments/actions";
import { getMyAppointments } from "../appointments/actions";
import { PaymentsList } from "../payments/PaymentsList";
import { AppointmentsList } from "../appointments/AppointmentsList";
import { CancellableApplications } from "./CancellableApplications";

export default async function TransactionsPage({
  searchParams,
}: {
  searchParams: Promise<{ canceled?: string }>;
}) {
  const session = await auth.api.getSession({ headers: await headers() });
  if (!session?.user?.id) redirect("/auth/sign-in");
  if (session.user.role === "admin") redirect("/admin");

  const profile = await prisma.studentProfile.findUnique({
    where: { userId: session.user.id },
    select: { id: true },
  });

  if (!profile) redirect("/dashboard/onboarding");

  const [payments, appointments, requests] = await Promise.all([
    getMyPayments(),
    getMyAppointments(),
    prisma.documentRequest.findMany({
      where: {
        userId: session.user.id,
        status: { notIn: ["Completed", "Rejected", "Cancelled"] },
      },
      include: {
        items: { select: { documentType: { select: { name: true } } } },
        payment: { select: { status: true } },
        appointment: { select: { status: true } },
      },
      orderBy: { createdAt: "desc" },
    }),
  ]);

  const { canceled } = await searchParams;

  const cancellable = requests
    .filter((request) =>
      canCancelApplication({
        requestStatus: request.status,
        paymentStatus: request.payment?.status ?? null,
        appointmentStatus: request.appointment?.status ?? null,
      }),
    )
    .map((request) => ({
      id: request.id,
      referenceNumber: request.referenceNumber,
      documentSummary: summarizeDocuments(
        request.items.map((item) => item.documentType.name),
      ),
      totalPrice: request.totalPrice,
      createdAt: request.createdAt,
    }));

  return (
    <div className="space-y-10">
      <div>
        <h1 className="text-3xl font-bold tracking-tight">Transactions</h1>
        <p className="mt-1.5 text-muted-foreground">
          Manage your payments, pickups, and cancellable applications.
        </p>
      </div>

      {cancellable.length > 0 && (
        <section className="space-y-4">
          <h2 className="text-xl font-semibold">Unpaid applications</h2>
          <CancellableApplications applications={cancellable} />
        </section>
      )}

      <section className="space-y-4">
        <h2 className="text-xl font-semibold">Payments</h2>
        <PaymentsList
          canceled={canceled === "1"}
          payments={payments.map((payment) => ({
            id: payment.id,
            amount: payment.amount,
            method: payment.method,
            status: payment.status,
            referenceNumber: payment.referenceNumber,
            failureReason: payment.failureReason,
            createdAt: payment.createdAt,
            paidAt: payment.paidAt,
            documentRequest: {
              id: payment.documentRequest.id,
              referenceNumber: payment.documentRequest.referenceNumber,
              documentSummary: summarizeDocuments(
                payment.documentRequest.items.map(
                  (item) => item.documentType.name,
                ),
              ),
              totalPrice: payment.documentRequest.totalPrice,
              status: payment.documentRequest.status,
            },
            uploads: payment.uploads,
          }))}
        />
      </section>

      <section className="space-y-4">
        <h2 className="text-xl font-semibold">Pickup appointments</h2>
        <AppointmentsList appointments={appointments} />
      </section>
    </div>
  );
}
```

- [ ] **Step 3: Typecheck**

Run:

```bash
npx tsc --noEmit
```

Expected: no TypeScript errors. If `PaymentsList` or `AppointmentsList` prop types reject the mapped values, compare them with the old payments/appointments pages and adjust the map.

- [ ] **Step 4: Commit**

```bash
git add "src/app/(student)/dashboard/transactions"
git commit -m "feat: add stacked transactions page"
```

---

## Task 11: Repoint Cross-App Links and Student Copy

**Files:**
- Modify: `src/lib/notifications.ts`
- Modify: `src/lib/email.ts`
- Modify: `src/lib/payments.ts`
- Modify: `src/components/emails/document-request-status.tsx`
- Modify: `src/lib/email.test.ts`
- Modify: `src/app/(student)/dashboard/payments/actions.ts`
- Modify: `src/app/(student)/dashboard/payments/PaymentsList.tsx`
- Modify: `src/app/(student)/dashboard/payments/PaymentActions.tsx`
- Modify: `src/app/(student)/dashboard/payments/success/page.tsx`
- Modify: `src/app/(student)/dashboard/appointments/actions.ts`
- Modify: `src/app/(student)/dashboard/appointments/AppointmentsList.tsx`
- Modify: `src/app/(admin)/admin/students/actions.ts`
- Modify: `src/app/(admin)/admin/appointments/actions.ts`
- Modify: `src/app/(admin)/admin/payments/actions.ts`

- [ ] **Step 1: Update notification URLs**

Replace `src/lib/notifications.ts` with:

```ts
import type { Notification as PrismaNotification } from "@/generated/prisma/client";

export type Notification = Pick<
  PrismaNotification,
  | "id"
  | "title"
  | "message"
  | "isRead"
  | "type"
  | "relatedEntityId"
  | "relatedEntityType"
  | "createdAt"
>;

export async function fetchNotifications(): Promise<Notification[]> {
  const res = await fetch("/api/notifications");
  if (!res.ok) throw new Error(`Failed to fetch notifications (${res.status})`);
  return res.json() as Promise<Notification[]>;
}

export async function markAsRead(id: string): Promise<void> {
  const res = await fetch(`/api/notifications/${id}`, { method: "PATCH" });
  if (!res.ok) throw new Error("Failed to mark notification as read");
}

export async function markAllAsRead(): Promise<void> {
  const res = await fetch("/api/notifications/read-all", { method: "PATCH" });
  if (!res.ok) throw new Error("Failed to mark all notifications as read");
}

export function getNotificationUrl(
  notification: Pick<Notification, "relatedEntityType" | "type">,
): string {
  if (notification.relatedEntityType === "payment") {
    return "/dashboard/transactions";
  }
  if (notification.relatedEntityType === "document_request") {
    return "/dashboard/applications";
  }
  if (notification.relatedEntityType === "verification") {
    return "/dashboard/verification";
  }
  if (notification.relatedEntityType === "appointment") {
    return "/dashboard/transactions";
  }
  if (["PROCESSING", "READY", "COMPLETED"].includes(notification.type)) {
    return "/dashboard/applications";
  }
  return "/dashboard/verification";
}
```

- [ ] **Step 2: Update email URLs and student copy**

In `src/lib/email.ts`, change the `actionPath` in `sendDocumentRequestStatusEmail`:

```ts
const actionPath =
  status === "Ready"
    ? `/dashboard/applications/${encodeURIComponent(requestId)}?step=appointment`
    : "/dashboard/applications";
```

In `getDocumentRequestEmailSubject`, replace the word `request` with `application` in all four student-facing strings:

```ts
case "Processing":
  return `Your ${label} application is being processed`;
case "Ready":
  return documentNames.length === 1
    ? `Your ${label} is ready for pickup`
    : `Your ${label} are ready for pickup`;
case "Completed":
  return `Your ${label} application has been completed`;
case "Rejected":
  return `Your ${label} application was rejected`;
default:
  return `Application update: ${label} (${status})`;
```

- [ ] **Step 3: Update the status email template**

In `src/components/emails/document-request-status.tsx`, replace the switch copy:

```tsx
case "Processing":
  return {
    preview: `Your application for ${itemLabel} is now being processed`,
    heading: "Application Being Processed",
    badgeText: "Processing",
    badgeClassName: "bg-blue-50 text-blue-700 border border-blue-200",
    body: `Your application for ${itemLabel} is now being processed by the registrar's office. We will send you another update as soon as it is ready.`,
    ctaLabel: "View Application Status",
  };
case "Ready":
  return {
    preview: `Your application for ${itemLabel} is ready for pickup`,
    heading: "Ready for Pickup",
    badgeText: "Ready for Pickup",
    badgeClassName: "bg-green-50 text-green-700 border border-green-200",
    body: `Great news! Your ${itemLabel} ${
      count === 1 ? "is" : "are"
    } now ready for pickup. Please schedule an appointment to claim your documents.`,
    ctaLabel: "Book Pickup Appointment",
  };
case "Completed":
  return {
    preview: `Your application for ${itemLabel} has been completed`,
    heading: "Application Completed",
    badgeText: "Completed",
    badgeClassName:
      "bg-emerald-50 text-emerald-700 border border-emerald-200",
    body: `Your application for ${itemLabel} has been marked as completed. Thank you for using OneClickCredentials.`,
    ctaLabel: "View My Applications",
  };
case "Rejected":
  return {
    preview: `Update on your application for ${itemLabel}`,
    heading: "Application Rejected",
    badgeText: "Rejected",
    badgeClassName: "bg-red-50 text-red-700 border border-red-200",
    body: `Unfortunately, your application for ${itemLabel} could not be approved.`,
    ctaLabel: "View My Applications",
  };
```

Update the default branch similarly:

```tsx
default:
  return {
    preview: `Application update: ${itemLabel}`,
    heading: "Application Update",
    badgeText: status,
    badgeClassName: "bg-gray-100 text-gray-700 border border-gray-200",
    body: `Your application for ${itemLabel} has a new status: ${status}.`,
    ctaLabel: "View My Applications",
  };
```

Also change the summary label:

```tsx
Application Summary
```

and the footer sentence:

```tsx
You are receiving this email because you submitted an application on
OneClickCredentials.
```

- [ ] **Step 4: Update the email tests**

In `src/lib/email.test.ts`:

Replace the URL expectations:

```ts
expectedUrl: "https://oneclickapp.online/dashboard/applications",
```

and:

```ts
expectedUrl:
  "https://oneclickapp.online/dashboard/applications/req_1?step=appointment",
```

Replace the subject/text expectations:

```ts
expectedSubject: "Your Transcript of Records application is being processed",
expectedText: "Application Being Processed",
```

```ts
expectedSubject: "Your Transcript of Records application has been completed",
expectedText: "Application Completed",
```

```ts
expectedSubject: "Your Transcript of Records application was rejected",
expectedText: "Missing clearance",
```

In the `getAppUrl` tests, replace `/dashboard/requests` with `/dashboard/applications`.

In the `sendStudentNotificationEmail` test, replace `actionPath: "/dashboard/requests/new"` with `actionPath: "/dashboard/applications/new"` and the expected URL accordingly.

- [ ] **Step 5: Repoint payment links and copy**

In `src/lib/payments.ts`, replace both:

```ts
actionPath: "/dashboard/payments",
```

with:

```ts
actionPath: "/dashboard/transactions",
```

In `src/app/(student)/dashboard/payments/actions.ts`, change:

```ts
const cancelUrl = `${baseUrl}/dashboard/requests/${payment.documentRequestId}?step=payment`;
```

to:

```ts
const cancelUrl = `${baseUrl}/dashboard/applications/${payment.documentRequestId}?step=payment`;
```

In `src/app/(student)/dashboard/payments/PaymentActions.tsx`, change:

```tsx
<Link href={`/dashboard/requests/${documentRequestId}?step=payment`}>
```

to:

```tsx
<Link href={`/dashboard/applications/${documentRequestId}?step=payment`}>
```

In `src/app/(student)/dashboard/payments/PaymentsList.tsx`, change:

```tsx
<p className="mt-2 text-muted-foreground">
  Create a document request to get started.
</p>
<Button className="mt-4" asChild>
  <Link href="/dashboard/requests/new">New Request</Link>
</Button>
```

to:

```tsx
<p className="mt-2 text-muted-foreground">
  Create an application to get started.
</p>
<Button className="mt-4" asChild>
  <Link href="/dashboard/applications/new">New Application</Link>
</Button>
```

- [ ] **Step 6: Repoint payment success page**

In `src/app/(student)/dashboard/payments/success/page.tsx`:

Replace the missing-payment redirect:

```tsx
if (!paymentId) redirect("/dashboard/payments");
```

with:

```tsx
if (!paymentId) redirect("/dashboard/transactions");
```

Replace the ownership redirect:

```tsx
redirect("/dashboard/payments");
```

with:

```tsx
redirect("/dashboard/transactions");
```

Replace:

```tsx
<Link
  href={`/dashboard/requests/${payment.documentRequest.id}`}
>
  Continue to appointment
</Link>
```

with:

```tsx
<Link
  href={`/dashboard/applications/${payment.documentRequest.id}`}
>
  Continue to appointment
</Link>
```

Replace both:

```tsx
<Link href="/dashboard/payments">Back to payments</Link>
```

with:

```tsx
<Link href="/dashboard/transactions">Back to transactions</Link>
```

Keep `href={`/dashboard/payments/success?paymentId=${payment.id}`}` unchanged.

- [ ] **Step 7: Repoint appointment links**

In `src/app/(student)/dashboard/appointments/actions.ts`, change:

```ts
actionPath: "/dashboard/appointments",
```

to:

```ts
actionPath: "/dashboard/transactions",
```

In `src/app/(student)/dashboard/appointments/AppointmentsList.tsx`, replace both booking CTAs:

```tsx
<Link href="/dashboard/appointments/new">Book New Appointment</Link>
```

and:

```tsx
<Link href="/dashboard/appointments/new">
  Book New Appointment
</Link>
```

with:

```tsx
<Link href="/dashboard/applications">Choose an application</Link>
```

Keep the label consistent:

```tsx
Choose an application
```

- [ ] **Step 8: Repoint admin student/appointment/payment links**

In `src/app/(admin)/admin/students/actions.ts`, change:

```ts
actionPath: "/dashboard/applications/new",
```

In `src/app/(admin)/admin/appointments/actions.ts`, change:

```ts
actionPath: "/dashboard/transactions",
```

and:

```ts
revalidatePath("/dashboard/applications");
```

In `src/app/(admin)/admin/payments/actions.ts`, change:

```ts
actionPath: "/dashboard/transactions",
```

- [ ] **Step 9: Run tests and typecheck**

Run:

```bash
npm test
npx tsc --noEmit
```

Expected: all tests pass and no TypeScript errors. If a test still expects old copy, update the expectation to the new Application wording.

- [ ] **Step 10: Commit**

```bash
git add -A
git commit -m "refactor: repoint student links and copy to applications and transactions"
```

---

## Task 12: Show Cancelled Applications in the Admin Queue

**Files:**
- Modify: `src/app/(admin)/admin/requests/RequestsManager.tsx`
- Modify: `src/app/(admin)/admin/requests/RequestDetailDialog.tsx`

- [ ] **Step 1: Add the admin badge and filter**

In `src/app/(admin)/admin/requests/RequestsManager.tsx`, add `Cancelled` to `statusBadge`:

```tsx
const statusBadge: Record<
  string,
  "default" | "secondary" | "outline" | "destructive"
> = {
  Pending: "secondary",
  Processing: "default",
  Ready: "outline",
  Completed: "default",
  Rejected: "destructive",
  Cancelled: "outline",
};
```

Add a filter option:

```tsx
const filterOptions = [
  { value: "all", label: "All" },
  { value: "Pending", label: "Pending" },
  { value: "Processing", label: "Processing" },
  { value: "Ready", label: "Ready" },
  { value: "Completed", label: "Completed" },
  { value: "Rejected", label: "Rejected" },
  { value: "Cancelled", label: "Cancelled" },
];
```

- [ ] **Step 2: Add the detail badge and no-action entry**

In `src/app/(admin)/admin/requests/RequestDetailDialog.tsx`, add `Cancelled` to `statusBadge`:

```tsx
const statusBadge: Record<
  string,
  "default" | "secondary" | "outline" | "destructive"
> = {
  Pending: "secondary",
  Processing: "default",
  Ready: "outline",
  Completed: "default",
  Rejected: "destructive",
  Cancelled: "outline",
};
```

Add `Cancelled: null` to `nextActions`:

```tsx
const nextActions: Record<
  string,
  { label: string; nextStatus: string; variant: "default" | "destructive" } | null
> = {
  Pending: { label: "Process", nextStatus: "Processing", variant: "default" },
  Processing: { label: "Mark Ready", nextStatus: "Ready", variant: "default" },
  Ready: { label: "Mark Completed", nextStatus: "Completed", variant: "default" },
  Completed: null,
  Rejected: null,
  Cancelled: null,
};
```

- [ ] **Step 3: Typecheck and lint**

Run:

```bash
npx tsc --noEmit
npm run lint
```

Expected: no new errors or warnings.

- [ ] **Step 4: Commit**

```bash
git add "src/app/(admin)/admin/requests/RequestsManager.tsx" "src/app/(admin)/admin/requests/RequestDetailDialog.tsx"
git commit -m "feat: show cancelled applications in admin queue"
```

---

## Task 13: Final Verification

**Files:** none.

- [ ] **Step 1: Run the full test suite**

Run:

```bash
npm test
```

Expected: all test files pass, including the new application-rule and cancellation tests.

- [ ] **Step 2: Run the typecheck**

Run:

```bash
npx tsc --noEmit
```

Expected: no output.

- [ ] **Step 3: Run lint**

Run:

```bash
npm run lint
```

Expected: 0 errors. Existing unrelated warnings are acceptable.

- [ ] **Step 4: Run the production build**

Run:

```bash
npm run build
```

Expected: build succeeds. If the build fails on a route/type issue, fix it and rerun.

- [ ] **Step 5: Boot the dev server and smoke-check routes**

Run:

```bash
npm run dev
```

In another terminal, check:

```bash
curl -I http://localhost:3000/dashboard
curl -I http://localhost:3000/dashboard/requests
curl -I http://localhost:3000/dashboard/applications
curl -I http://localhost:3000/dashboard/transactions
curl -I http://localhost:3000/dashboard/profile
```

Expected: unauthenticated requests redirect to `/auth/sign-in`; authenticated browser checks show the new pages.

- [ ] **Step 6: Commit any verification fixes**

If verification required changes:

```bash
git add -A
git commit -m "chore: fix dashboard hub verification issues"
```

---

## Self-Review

- **Spec coverage:** Navigation (Tasks 2, 5, 6), profile overview (Task 7), profile edit (Tasks 4, 8), applications (Tasks 2, 9), transactions (Task 10), cancellation (Tasks 1, 3, 12), links/emails/notifications (Task 11), verification (Task 13).
- **No schema changes:** the plan never edits `prisma/schema.prisma`.
- **No placeholder steps:** every code step includes the actual code or exact replacement text.
- **Type consistency:** `canCancelApplication` is defined in Task 1 and used by Tasks 3 and 10; `cancelApplication` is defined in Task 3 and used by Task 10; `ProfileAvatar` and `InfoCard` are defined in Task 7 and used by the dashboard page in the same task.
