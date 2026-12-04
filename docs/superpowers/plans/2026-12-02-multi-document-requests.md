# Multi-Document Requests Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Replace the single-document request with a multi-document order (one payment, one pickup) and add a human-readable pickup reference `OCC-YYYY-NNNN`.

**Architecture:** Add a `DocumentRequestItem` relation and a per-year `RequestReferenceCounter`, drop `documentTypeId`/`quantity`/`notes` from `DocumentRequest`, and route every request-facing view through two pure helpers (`summarizeDocuments`, `formatRequestReference`). The existing stepper, payment gating, appointment rules, and Xendit integration stay intact.

**Tech Stack:** Next.js 16 App Router, TypeScript, Prisma 7, PostgreSQL (Prisma Accelerate), Better Auth, Vitest, React Email/Resend, Tailwind + shadcn/ui.

---

## Before You Start

- Work on `feat/request-flow` (the branch from the spec). It is `main` + the request-flow work and has not merged.
- Never run `prisma migrate dev`; this database is managed with `db push`. Always run `npx prisma generate` after a schema change.
- Task 1 resets the database. **Confirm with the user immediately before running the reset command** even though they pre-approved the strategy in the spec.
- `DATABASE_URL` is hosted Prisma Accelerate: DML works, `TRUNCATE` is denied. `db push --force-reset` is the approved reset.
- Test command: `npm test`. Type check: `npx tsc --noEmit`. Lint: `npm run lint`. Build: `npm run build`.

---

## File Structure

Create:

- `src/lib/request-documents.ts` — `summarizeDocuments`, `documentCountLabel` (pure, used by server and client).
- `src/lib/request-documents.test.ts`
- `src/lib/request-reference.ts` — `formatRequestReference`.
- `src/lib/request-reference.test.ts`
- `src/app/(student)/dashboard/requests/actions.test.ts`
- `prisma/migrations/20261202090000_multi_document_requests/migration.sql`

Modify (high level):

- `prisma/schema.prisma`
- `src/app/(student)/dashboard/requests/new/NewRequestForm.tsx`
- `src/app/(student)/dashboard/requests/actions.ts`
- `src/app/(student)/dashboard/requests/page.tsx`
- `src/app/(student)/dashboard/requests/RequestsList.tsx`
- `src/app/(student)/dashboard/requests/[id]/{flow-types.ts,flow-data.ts,RequestFlow.tsx,DetailsStep.tsx,AppointmentStep.tsx}`
- `src/app/(student)/dashboard/payments/{actions.ts,page.tsx,PaymentsList.tsx,success/page.tsx}`
- `src/app/(student)/dashboard/{actions.ts,page.tsx}`
- `src/app/(student)/dashboard/appointments/{actions.ts,AppointmentsList.tsx,new/EligibleRequestChooser.tsx}`
- `src/components/dashboard/{activity-feed.tsx,upcoming-appointment.tsx}`
- `src/app/(admin)/admin/{actions.ts,page.tsx,activity.ts,activity.test.ts}`
- `src/app/(admin)/admin/requests/{actions.ts,actions.test.ts,RequestsManager.tsx,RequestDetailDialog.tsx}`
- `src/app/(admin)/admin/payments/{actions.ts,page.tsx,PaymentsManager.tsx,PaymentDetailDialog.tsx}`
- `src/app/(admin)/admin/appointments/{actions.ts,AppointmentsManager.tsx,AppointmentDetailDialog.tsx}`
- `src/lib/{payments.ts,payments.test.ts,email.ts,email.test.ts}`
- `src/components/emails/document-request-status.tsx`

---

## Task 1: Schema, reset, and client generation

**Files:**
- Modify: `prisma/schema.prisma:148-185`
- Create: `prisma/migrations/20261202090000_multi_document_requests/migration.sql`

- [ ] **Step 1: Confirm the destructive reset with the user**

Ask once: "This wipes all users, profiles, requests, and auth accounts. Proceed with the reset?" Do not continue until they confirm. The spec approved the strategy; this step is the execution-time confirmation.

- [ ] **Step 2: Replace the `DocumentType` and `DocumentRequest` models**

In `prisma/schema.prisma`, change the relation on `DocumentType`:

```prisma
model DocumentType {
  id          String   @id @default(cuid())
  name        String
  description String?
  price       Int
  isActive    Boolean  @default(true)
  createdAt   DateTime @default(now())
  updatedAt   DateTime @updatedAt

  requestItems DocumentRequestItem[]

  @@map("documentType")
}
```

Replace the whole `DocumentRequest` model and add the two new models after it:

```prisma
model DocumentRequest {
  id              String       @id @default(cuid())
  userId          String
  user            User         @relation(fields: [userId], references: [id], onDelete: Cascade)
  referenceNumber String       @unique
  totalPrice      Int
  status          String       @default("Pending")
  declineReason   String?
  submitToken     String?      @unique

  createdAt DateTime @default(now())
  updatedAt DateTime @updatedAt

  items         DocumentRequestItem[]
  paymentId     String?      @unique
  payment       Payment?
  appointmentId String?      @unique
  appointment   Appointment?

  @@index([userId])
  @@map("documentRequest")
}

model DocumentRequestItem {
  id                String          @id @default(cuid())
  documentRequestId String
  documentRequest   DocumentRequest @relation(fields: [documentRequestId], references: [id], onDelete: Cascade)
  documentTypeId    String
  documentType      DocumentType    @relation(fields: [documentTypeId], references: [id])
  unitPrice         Int

  @@unique([documentRequestId, documentTypeId])
  @@index([documentTypeId])
  @@map("documentRequestItem")
}

model RequestReferenceCounter {
  year       Int @id
  lastNumber Int

  @@map("requestReferenceCounter")
}
```

- [ ] **Step 3: Add the migration SQL for the record**

Create `prisma/migrations/20261202090000_multi_document_requests/migration.sql`:

```sql
-- CreateTable
CREATE TABLE "requestReferenceCounter" (
    "year" INTEGER NOT NULL,
    "lastNumber" INTEGER NOT NULL,

    CONSTRAINT "requestReferenceCounter_pkey" PRIMARY KEY ("year")
);

-- CreateTable
CREATE TABLE "documentRequestItem" (
    "id" TEXT NOT NULL,
    "documentRequestId" TEXT NOT NULL,
    "documentTypeId" TEXT NOT NULL,
    "unitPrice" INTEGER NOT NULL,

    CONSTRAINT "documentRequestItem_pkey" PRIMARY KEY ("id")
);

-- AlterTable
ALTER TABLE "documentRequest"
    DROP COLUMN IF EXISTS "documentTypeId",
    DROP COLUMN IF EXISTS "quantity",
    DROP COLUMN IF EXISTS "notes",
    ADD COLUMN "referenceNumber" TEXT;

-- This database is reset instead of backfilled; on a non-empty database a
-- reference backfill would be required before this constraint.
ALTER TABLE "documentRequest" ALTER COLUMN "referenceNumber" SET NOT NULL;

-- CreateIndex
CREATE UNIQUE INDEX "documentRequest_referenceNumber_key" ON "documentRequest"("referenceNumber");

-- CreateIndex
CREATE UNIQUE INDEX "documentRequestItem_documentRequestId_documentTypeId_key" ON "documentRequestItem"("documentRequestId", "documentTypeId");

-- CreateIndex
CREATE INDEX "documentRequestItem_documentTypeId_idx" ON "documentRequestItem"("documentTypeId");

-- AddForeignKey
ALTER TABLE "documentRequestItem"
    ADD CONSTRAINT "documentRequestItem_documentRequestId_fkey"
    FOREIGN KEY ("documentRequestId") REFERENCES "documentRequest"("id")
    ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "documentRequestItem"
    ADD CONSTRAINT "documentRequestItem_documentTypeId_fkey"
    FOREIGN KEY ("documentTypeId") REFERENCES "documentType"("id")
    ON DELETE RESTRICT ON UPDATE CASCADE;
```

- [ ] **Step 4: Reset the database to the new schema**

Run:

```bash
npx prisma db push --force-reset
```

Expected: Prisma reports the database was reset and the schema is now in sync. All rows are gone.

- [ ] **Step 5: Regenerate the client**

`db push` does not regenerate the client.

Run:

```bash
npx prisma generate
```

Expected: "Generated Prisma Client" with no errors.

- [ ] **Step 6: Confirm the old fields are gone**

Run:

```bash
npx tsc --noEmit
```

Expected: FAIL with errors in the request consumers (`quantity`, `notes`, `documentType` on `DocumentRequest`). This is expected until later tasks fix them. Record the list; it is your checklist.

- [ ] **Step 7: Commit**

```bash
git add prisma/schema.prisma prisma/migrations/20261202090000_multi_document_requests/migration.sql
git commit -m "feat: add multi-document request schema and pickup reference counter"
```

---

## Task 2: Shared helpers

**Files:**
- Create: `src/lib/request-documents.ts`
- Create: `src/lib/request-documents.test.ts`
- Create: `src/lib/request-reference.ts`
- Create: `src/lib/request-reference.test.ts`

- [ ] **Step 1: Write the failing document-summary tests**

Create `src/lib/request-documents.test.ts`:

```ts
import { describe, expect, it } from "vitest";
import { documentCountLabel, summarizeDocuments } from "./request-documents";

describe("summarizeDocuments", () => {
  it("returns a placeholder for an empty list", () => {
    expect(summarizeDocuments([])).toBe("No documents");
  });

  it("returns a single name unchanged", () => {
    expect(summarizeDocuments(["Transcript of Records"])).toBe(
      "Transcript of Records",
    );
  });

  it("joins names up to the default maximum", () => {
    expect(
      summarizeDocuments(["Transcript of Records", "Certificate of Enrollment"]),
    ).toBe("Transcript of Records, Certificate of Enrollment");
  });

  it("truncates with a remainder count past the default maximum", () => {
    expect(
      summarizeDocuments([
        "Transcript of Records",
        "Certificate of Enrollment",
        "Good Moral Certificate",
      ]),
    ).toBe("Transcript of Records, Certificate of Enrollment + 1 more");
  });

  it("honours a custom maximum", () => {
    expect(
      summarizeDocuments(["A", "B", "C"], 1),
    ).toBe("A + 2 more");
  });

  it("treats a non-positive maximum as one", () => {
    expect(summarizeDocuments(["A", "B"], 0)).toBe("A + 1 more");
  });
});

describe("documentCountLabel", () => {
  it("singularises one document", () => {
    expect(documentCountLabel(1)).toBe("1 document");
  });

  it("pluralises other counts", () => {
    expect(documentCountLabel(0)).toBe("0 documents");
    expect(documentCountLabel(3)).toBe("3 documents");
  });
});
```

- [ ] **Step 2: Run the tests to verify they fail**

Run: `npx vitest run src/lib/request-documents.test.ts`

Expected: FAIL — cannot resolve `./request-documents`.

- [ ] **Step 3: Implement the helper**

Create `src/lib/request-documents.ts`:

```ts
export function summarizeDocuments(names: string[], max = 2): string {
  if (names.length === 0) return "No documents";

  const limit = Math.max(1, max);
  if (names.length <= limit) return names.join(", ");

  const shown = names.slice(0, limit).join(", ");
  return `${shown} + ${names.length - limit} more`;
}

export function documentCountLabel(count: number): string {
  return `${count} document${count === 1 ? "" : "s"}`;
}
```

- [ ] **Step 4: Run the tests to verify they pass**

Run: `npx vitest run src/lib/request-documents.test.ts`

Expected: PASS (8 tests).

- [ ] **Step 5: Write the failing reference-format tests**

Create `src/lib/request-reference.test.ts`:

```ts
import { describe, expect, it } from "vitest";
import { formatRequestReference } from "./request-reference";

describe("formatRequestReference", () => {
  it("formats a padded sequence", () => {
    expect(formatRequestReference(2026, 42)).toBe("OCC-2026-0042");
  });

  it("pads the first request of the year", () => {
    expect(formatRequestReference(2027, 1)).toBe("OCC-2027-0001");
  });

  it("does not truncate sequences past four digits", () => {
    expect(formatRequestReference(2026, 10000)).toBe("OCC-2026-10000");
  });
});
```

- [ ] **Step 6: Run the tests to verify they fail**

Run: `npx vitest run src/lib/request-reference.test.ts`

Expected: FAIL — cannot resolve `./request-reference`.

- [ ] **Step 7: Implement the formatter**

Create `src/lib/request-reference.ts`:

```ts
export function formatRequestReference(year: number, sequence: number): string {
  return `OCC-${year}-${String(sequence).padStart(4, "0")}`;
}
```

- [ ] **Step 8: Run the tests to verify they pass**

Run: `npx vitest run src/lib/request-reference.test.ts`

Expected: PASS (3 tests).

- [ ] **Step 9: Commit**

```bash
git add src/lib/request-documents.ts src/lib/request-documents.test.ts src/lib/request-reference.ts src/lib/request-reference.test.ts
git commit -m "feat: add request document summary and reference helpers"
```

---

## Task 3: Request creation and the multi-select form

**Files:**
- Modify: `src/app/(student)/dashboard/requests/actions.ts`
- Modify: `src/app/(student)/dashboard/requests/new/NewRequestForm.tsx`
- Create: `src/app/(student)/dashboard/requests/actions.test.ts`

- [ ] **Step 1: Write the failing server-action tests**

Create `src/app/(student)/dashboard/requests/actions.test.ts`:

```ts
import { beforeEach, describe, expect, it, vi } from "vitest";
import prisma from "@/lib/prisma";
import { auth } from "@/lib/auth";
import { sendStudentNotificationEmail } from "@/lib/email";
import { createDocumentRequest } from "./actions";

vi.mock("@/lib/prisma", () => ({
  default: {
    documentType: { findMany: vi.fn() },
    documentRequest: { findUnique: vi.fn() },
    $transaction: vi.fn(),
  },
}));

vi.mock("@/lib/auth", () => ({
  auth: { api: { getSession: vi.fn() } },
}));

vi.mock("next/headers", () => ({
  headers: vi.fn(async () => new Headers()),
}));

vi.mock("@/lib/email", () => ({
  sendStudentNotificationEmail: vi.fn(),
}));

vi.mock("@/lib/payment-events", () => ({
  recordPaymentEvent: vi.fn(),
}));

const sessionMock = auth.api.getSession as unknown as ReturnType<typeof vi.fn>;
const findManyMock = prisma.documentType.findMany as unknown as ReturnType<
  typeof vi.fn
>;
const findUniqueMock = prisma.documentRequest.findUnique as unknown as ReturnType<
  typeof vi.fn
>;
const transactionMock = prisma.$transaction as unknown as ReturnType<
  typeof vi.fn
>;
const emailMock = sendStudentNotificationEmail as unknown as ReturnType<
  typeof vi.fn
>;

const documents = [
  { id: "doc_1", name: "Transcript of Records", price: 200 },
  { id: "doc_2", name: "Certificate of Enrollment", price: 100 },
];

function makeFormData(ids: string[], token: string | null = "token_1") {
  const formData = new FormData();
  ids.forEach((id) => formData.append("documentTypeId", id));
  if (token) formData.append("submitToken", token);
  return formData;
}

function makeTransaction() {
  return {
    $queryRaw: vi.fn().mockResolvedValue([{ lastNumber: 7 }]),
    documentRequest: {
      create: vi.fn().mockResolvedValue({
        id: "req_1",
        referenceNumber: "OCC-2026-0007",
      }),
    },
    payment: {
      create: vi.fn().mockResolvedValue({ id: "pay_1", amount: 300 }),
      update: vi.fn(),
    },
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
  emailMock.mockResolvedValue({ sent: true, id: "email_1" });
});

describe("createDocumentRequest", () => {
  it("creates one request with an item per document and a snapshot price", async () => {
    findManyMock.mockResolvedValue(documents);
    const tx = makeTransaction();
    transactionMock.mockImplementation(
      async (callback: (client: typeof tx) => Promise<unknown>) =>
        callback(tx),
    );

    const result = await createDocumentRequest(
      makeFormData(["doc_2", "doc_1"]),
    );

    expect(result).toEqual({ success: true, requestId: "req_1" });
    expect(findManyMock).toHaveBeenCalledWith({
      where: { id: { in: ["doc_2", "doc_1"] }, isActive: true },
      select: { id: true, name: true, price: true },
    });
    expect(tx.documentRequest.create).toHaveBeenCalledWith({
      data: expect.objectContaining({
        userId: "user_1",
        referenceNumber: `OCC-${new Date().getFullYear()}-0007`,
        totalPrice: 300,
        status: "Pending",
        submitToken: "token_1",
        items: {
          create: [
            { documentTypeId: "doc_2", unitPrice: 100 },
            { documentTypeId: "doc_1", unitPrice: 200 },
          ],
        },
      }),
    });
    expect(tx.payment.create).toHaveBeenCalledWith({
      data: expect.objectContaining({
        documentRequestId: "req_1",
        amount: 300,
        status: "Pending",
      }),
    });
    expect(emailMock).toHaveBeenCalledWith(
      expect.objectContaining({
        subject:
          "We received your Certificate of Enrollment, Transcript of Records request",
        details: expect.arrayContaining([
          {
            label: "Reference",
            value: `OCC-${new Date().getFullYear()}-0007`,
          },
          {
            label: "Documents",
            value: "Certificate of Enrollment, Transcript of Records",
          },
        ]),
      }),
    );
  });

  it("dedupes repeated document ids", async () => {
    findManyMock.mockResolvedValue([documents[0]]);
    const tx = makeTransaction();
    transactionMock.mockImplementation(
      async (callback: (client: typeof tx) => Promise<unknown>) =>
        callback(tx),
    );

    await createDocumentRequest(makeFormData(["doc_1", "doc_1"]));

    expect(findManyMock).toHaveBeenCalledWith(
      expect.objectContaining({ where: { id: { in: ["doc_1"] }, isActive: true } }),
    );
    expect(tx.documentRequest.create).toHaveBeenCalledWith({
      data: expect.objectContaining({
        items: { create: [{ documentTypeId: "doc_1", unitPrice: 200 }] },
      }),
    });
  });

  it("rejects an empty selection", async () => {
    await expect(createDocumentRequest(makeFormData([]))).rejects.toThrow(
      "Select at least one document",
    );
    expect(findManyMock).not.toHaveBeenCalled();
  });

  it("rejects a document that is missing or inactive", async () => {
    findManyMock.mockResolvedValue([documents[0]]);

    await expect(
      createDocumentRequest(makeFormData(["doc_1", "doc_2"])),
    ).rejects.toThrow("One or more selected documents are no longer available");
    expect(transactionMock).not.toHaveBeenCalled();
  });

  it("returns the first request when a submit token is replayed", async () => {
    findManyMock.mockResolvedValue([documents[0]]);
    const duplicate = Object.assign(new Error("duplicate"), {
      code: "P2002",
      name: "PrismaClientKnownRequestError",
      meta: { target: ["submitToken"] },
    });
    const { Prisma } = await import("@/generated/prisma/client");
    Object.setPrototypeOf(duplicate, Prisma.PrismaClientKnownRequestError.prototype);
    transactionMock.mockRejectedValue(duplicate);
    findUniqueMock.mockResolvedValue({ id: "req_existing", userId: "user_1" });

    const result = await createDocumentRequest(makeFormData(["doc_1"]));

    expect(result).toEqual({ success: true, requestId: "req_existing" });
    expect(findUniqueMock).toHaveBeenCalledWith({
      where: { submitToken: "token_1" },
      select: { id: true, userId: true },
    });
  });

  it("surfaces a reference allocation error when the counter drifts", async () => {
    findManyMock.mockResolvedValue([documents[0]]);
    const duplicate = Object.assign(new Error("duplicate"), {
      code: "P2002",
      name: "PrismaClientKnownRequestError",
      meta: { target: ["referenceNumber"] },
    });
    const { Prisma } = await import("@/generated/prisma/client");
    Object.setPrototypeOf(duplicate, Prisma.PrismaClientKnownRequestError.prototype);
    transactionMock.mockRejectedValue(duplicate);
    findUniqueMock.mockResolvedValue(null);

    await expect(
      createDocumentRequest(makeFormData(["doc_1"])),
    ).rejects.toThrow(
      "Could not allocate a request reference. Please try again.",
    );
  });
});
```

- [ ] **Step 2: Run the tests to verify they fail**

Run: `npx vitest run src/app/\(student\)/dashboard/requests/actions.test.ts`

Expected: FAIL — `createDocumentRequest` still reads `quantity`/`notes` and there is no `items` create.

- [ ] **Step 3: Rewrite `createDocumentRequest`**

In `src/app/(student)/dashboard/requests/actions.ts`, add imports:

```ts
import { summarizeDocuments } from "@/lib/request-documents";
import { formatRequestReference } from "@/lib/request-reference";
```

Replace the whole `createDocumentRequest` function with:

```ts
export async function createDocumentRequest(formData: FormData) {
  const session = await auth.api.getSession({
    headers: await headers(),
  });

  if (!session?.user?.id) {
    throw new Error("Unauthorized");
  }

  const submitToken = (formData.get("submitToken") as string | null) || null;
  const documentTypeIds = Array.from(
    new Set(
      formData
        .getAll("documentTypeId")
        .filter((value): value is string => typeof value === "string")
        .map((value) => value.trim())
        .filter(Boolean),
    ),
  );

  if (documentTypeIds.length === 0) {
    throw new Error("Select at least one document");
  }

  const documentTypes = await prisma.documentType.findMany({
    where: { id: { in: documentTypeIds }, isActive: true },
    select: { id: true, name: true, price: true },
  });

  if (documentTypes.length !== documentTypeIds.length) {
    throw new Error("One or more selected documents are no longer available");
  }

  const byId = new Map(documentTypes.map((type) => [type.id, type]));
  const ordered = documentTypeIds.map((id) => byId.get(id)!);
  const documentNames = ordered.map((type) => type.name);
  const totalPrice = ordered.reduce((sum, type) => sum + type.price, 0);

  try {
    const request = await prisma.$transaction(async (tx) => {
      const year = new Date().getFullYear();
      const [counter] = await tx.$queryRaw<{ lastNumber: number }[]>`
        INSERT INTO "requestReferenceCounter" ("year", "lastNumber")
        VALUES (${year}, 1)
        ON CONFLICT ("year") DO UPDATE
        SET "lastNumber" = "requestReferenceCounter"."lastNumber" + 1
        RETURNING "lastNumber"
      `;
      const referenceNumber = formatRequestReference(
        year,
        counter.lastNumber,
      );

      const created = await tx.documentRequest.create({
        data: {
          userId: session.user.id,
          referenceNumber,
          totalPrice,
          status: "Pending",
          submitToken,
          items: {
            create: ordered.map((type) => ({
              documentTypeId: type.id,
              unitPrice: type.price,
            })),
          },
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

    await sendStudentNotificationEmail({
      to: session.user.email,
      studentName: session.user.name ?? "Student",
      subject: `We received your ${summarizeDocuments(documentNames)} request`,
      title: "Request received",
      message: `We received your request for ${documentNames.join(", ")}. Choose a payment method to continue.`,
      tone: "info",
      badgeText: "Pending",
      details: [
        { label: "Reference", value: request.referenceNumber },
        { label: "Documents", value: documentNames.join(", ") },
        { label: "Total", value: `₱${totalPrice.toLocaleString()}` },
      ],
      actionLabel: "Continue your request",
      actionPath: `/dashboard/requests/${request.id}`,
    });

    return { success: true as const, requestId: request.id };
  } catch (error) {
    // A double submit reuses the token, so the unique index rejects the second
    // insert. Return the request the first attempt created instead of failing.
    if (
      error instanceof Prisma.PrismaClientKnownRequestError &&
      error.code === "P2002"
    ) {
      const target = p2002Target(error);

      if (submitToken && target.includes("submitToken")) {
        const existing = await prisma.documentRequest.findUnique({
          where: { submitToken },
          select: { id: true, userId: true },
        });

        if (existing && existing.userId === session.user.id) {
          return { success: true as const, requestId: existing.id };
        }
      }

      // A collision on referenceNumber means the counter drifted. The counter
      // increment rolls back with the transaction, so retrying immediately
      // would reuse the same number; say so instead of promising a retry.
      if (target.includes("referenceNumber")) {
        console.error(
          "Request reference collision; the reference counter may be out of sync.",
          error,
        );
        throw new Error(
          "Could not allocate a request reference. Please contact the registrar.",
        );
      }

      // Some other unique index broke; do not disguise it as a reference error.
      throw error;
    }

    throw error;
  }
}
```

- [ ] **Step 4: Update `getMyDocumentRequests`**

Replace its `include` with item-aware selections:

```ts
const requests = await prisma.documentRequest.findMany({
  where: { userId: session.user.id },
  include: {
    items: {
      include: {
        documentType: {
          select: { name: true, description: true, price: true },
        },
      },
    },
    payment: true,
    appointment: true,
  },
  orderBy: { createdAt: "desc" },
});
```

- [ ] **Step 5: Rewrite the new-request form**

Replace the entire contents of `src/app/(student)/dashboard/requests/new/NewRequestForm.tsx` with:

```tsx
"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Separator } from "@/components/ui/separator";
import { createDocumentRequest } from "../actions";
import { toast } from "sonner";
import { Check, FileText, Loader2 } from "lucide-react";

interface DocumentType {
  id: string;
  name: string;
  description: string | null;
  price: number;
}

interface NewRequestFormProps {
  documentTypes: DocumentType[];
}

export function NewRequestForm({ documentTypes }: NewRequestFormProps) {
  const router = useRouter();
  const [selectedIds, setSelectedIds] = React.useState<string[]>([]);
  const [isSubmitting, setIsSubmitting] = React.useState(false);
  const submittingRef = React.useRef(false);
  const submitTokenRef = React.useRef<string | null>(null);

  const selectedDocs = documentTypes.filter((doc) =>
    selectedIds.includes(doc.id),
  );
  const total = selectedDocs.reduce((sum, doc) => sum + doc.price, 0);

  const toggle = (id: string) => {
    setSelectedIds((current) =>
      current.includes(id)
        ? current.filter((value) => value !== id)
        : [...current, id],
    );
  };

  const handleSubmit = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (submittingRef.current) return;

    if (selectedIds.length === 0) {
      toast.error("Select at least one document");
      return;
    }

    submittingRef.current = true;
    setIsSubmitting(true);

    try {
      if (!submitTokenRef.current) {
        submitTokenRef.current = crypto.randomUUID();
      }

      const formData = new FormData();
      selectedIds.forEach((id) => formData.append("documentTypeId", id));
      formData.append("submitToken", submitTokenRef.current);

      const result = await createDocumentRequest(formData);
      if (result.success) {
        // A received response means this submit attempt is settled. Clear the
        // token so a later submit is treated as a new order.
        submitTokenRef.current = null;
        router.push(`/dashboard/requests/${result.requestId}`);
      }
    } catch (error) {
      toast.error(
        error instanceof Error ? error.message : "Failed to create request",
      );
    } finally {
      submittingRef.current = false;
      setIsSubmitting(false);
    }
  };

  if (documentTypes.length === 0) {
    return (
      <div className="container mx-auto max-w-2xl py-10">
        <Card>
          <CardContent className="py-10 text-center">
            <FileText className="mx-auto mb-4 h-12 w-12 text-muted-foreground" />
            <h3 className="text-lg font-semibold">No Document Types Available</h3>
            <p className="mt-2 text-muted-foreground">
              There are no active document types available for request at this
              time.
            </p>
            <Button
              variant="outline"
              className="mt-4"
              onClick={() => router.push("/dashboard/requests")}
            >
              Back to Requests
            </Button>
          </CardContent>
        </Card>
      </div>
    );
  }

  return (
    <div className="container mx-auto max-w-3xl py-10">
      <div className="mb-8">
        <h1 className="text-2xl font-bold tracking-tight">
          New Document Request
        </h1>
        <p className="mt-1 text-muted-foreground">
          Select one or more documents you need
        </p>
      </div>

      <form onSubmit={handleSubmit} className="space-y-6">
        <Card>
          <CardHeader>
            <CardTitle>Select Documents</CardTitle>
            <CardDescription>
              Each document is one copy. Choose as many as you need.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <div className="grid gap-3 sm:grid-cols-2">
              {documentTypes.map((doc) => {
                const isSelected = selectedIds.includes(doc.id);
                return (
                  <button
                    key={doc.id}
                    type="button"
                    aria-pressed={isSelected}
                    onClick={() => toggle(doc.id)}
                    className={`rounded-lg border-2 p-4 text-left transition-all ${
                      isSelected
                        ? "border-primary bg-primary/5"
                        : "border-border hover:border-primary/50 hover:bg-muted/50"
                    }`}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <span className="font-medium">{doc.name}</span>
                      <span
                        className={`flex h-5 w-5 shrink-0 items-center justify-center rounded-full border ${
                          isSelected
                            ? "border-primary bg-primary text-primary-foreground"
                            : "border-muted-foreground/40"
                        }`}
                      >
                        {isSelected && <Check className="h-3 w-3" />}
                      </span>
                    </div>
                    {doc.description && (
                      <p className="mt-1 text-sm text-muted-foreground">
                        {doc.description}
                      </p>
                    )}
                    <div className="mt-2 font-semibold text-primary">
                      ₱{doc.price.toLocaleString()}
                    </div>
                  </button>
                );
              })}
            </div>
          </CardContent>
        </Card>

        {selectedDocs.length > 0 && (
          <Card className="border-primary/20 bg-primary/5">
            <CardHeader>
              <CardTitle>Order Summary</CardTitle>
            </CardHeader>
            <CardContent className="space-y-3">
              {selectedDocs.map((doc) => (
                <div key={doc.id} className="flex justify-between">
                  <span className="text-muted-foreground">{doc.name}</span>
                  <span>₱{doc.price.toLocaleString()}</span>
                </div>
              ))}
              <Separator />
              <div className="flex justify-between text-lg font-semibold">
                <span>Total</span>
                <span className="text-primary">₱{total.toLocaleString()}</span>
              </div>
            </CardContent>
          </Card>
        )}

        <div className="flex gap-4">
          <Button
            type="button"
            variant="outline"
            onClick={() => router.push("/dashboard/requests")}
          >
            Cancel
          </Button>
          <Button
            type="submit"
            className="flex-1"
            disabled={selectedIds.length === 0 || isSubmitting}
          >
            {isSubmitting ? (
              <>
                <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                Submitting...
              </>
            ) : (
              "Submit Request"
            )}
          </Button>
        </div>
      </form>
    </div>
  );
}
```

- [ ] **Step 6: Run the action tests**

Run: `npx vitest run src/app/\(student\)/dashboard/requests/actions.test.ts`

Expected: PASS (6 tests).

- [ ] **Step 7: Run the full suite to catch regressions**

Run: `npm test`

Expected: the helper tests and action tests pass; any remaining failures are TypeScript-consumer tests that later tasks fix. Do not commit a broken test file.

- [ ] **Step 8: Commit**

```bash
git add "src/app/(student)/dashboard/requests/actions.ts" "src/app/(student)/dashboard/requests/actions.test.ts" "src/app/(student)/dashboard/requests/new/NewRequestForm.tsx"
git commit -m "feat: create multi-document requests from a multi-select form"
```

---

## Task 4: Stepper data and details view

**Files:**
- Modify: `src/app/(student)/dashboard/requests/[id]/flow-types.ts`
- Modify: `src/app/(student)/dashboard/requests/[id]/flow-data.ts`
- Modify: `src/app/(student)/dashboard/requests/[id]/RequestFlow.tsx`
- Modify: `src/app/(student)/dashboard/requests/[id]/DetailsStep.tsx`
- Modify: `src/app/(student)/dashboard/requests/[id]/AppointmentStep.tsx`

- [ ] **Step 1: Update the flow types**

Replace `src/app/(student)/dashboard/requests/[id]/flow-types.ts` with:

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

export interface FlowDocument {
  name: string;
  unitPrice: number;
}

export interface RequestFlowData {
  request: {
    id: string;
    referenceNumber: string;
    documents: FlowDocument[];
    documentSummary: string;
    totalPrice: number;
    status: string;
    createdAt: string;
  };
  payment: FlowPayment | null;
  appointment: FlowAppointment | null;
  steps: { details: boolean; payment: boolean; appointment: boolean };
  isTerminal: boolean;
  nextStep: FlowStep;
}
```

- [ ] **Step 2: Update `flow-data.ts`**

Replace the Prisma query and returned `request` block. The full file becomes:

```ts
import { format } from "date-fns";
import prisma from "@/lib/prisma";
import { requireStudent } from "@/lib/auth-guards";
import {
  canBookAppointment,
  isPaymentStepComplete,
  isTerminalRequest,
} from "@/lib/appointment-rules";
import { summarizeDocuments } from "@/lib/request-documents";
import type { FlowStep, RequestFlowData } from "./flow-types";

export async function getRequestFlow(
  requestId: string,
): Promise<RequestFlowData | null> {
  const session = await requireStudent();

  const request = await prisma.documentRequest.findFirst({
    where: { id: requestId, userId: session.user.id },
    include: {
      items: {
        select: {
          unitPrice: true,
          documentType: { select: { name: true } },
        },
      },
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

  const documents = request.items.map((item) => ({
    name: item.documentType.name,
    unitPrice: item.unitPrice,
  }));

  return {
    request: {
      id: request.id,
      referenceNumber: request.referenceNumber,
      documents,
      documentSummary: summarizeDocuments(
        documents.map((document) => document.name),
      ),
      totalPrice: request.totalPrice,
      status: request.status,
      createdAt: format(request.createdAt, "yyyy-MM-dd"),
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

- [ ] **Step 3: Update the stepper header**

In `RequestFlow.tsx`, replace the subtitle:

```tsx
<p className="text-sm text-muted-foreground">
  {flow.request.documentSummary} · {flow.request.referenceNumber}
</p>
```

- [ ] **Step 4: Update the details step**

Replace `DetailsStep.tsx` with:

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
        <div className="space-y-2 rounded-lg border p-4 text-sm">
          {request.documents.map((document) => (
            <div
              key={document.name}
              className="flex justify-between gap-4"
            >
              <span>{document.name}</span>
              <span>₱{document.unitPrice.toLocaleString()}</span>
            </div>
          ))}
        </div>

        <dl className="grid grid-cols-2 gap-3 text-sm">
          <dt className="text-muted-foreground">Reference</dt>
          <dd className="font-mono">{request.referenceNumber}</dd>
          <dt className="text-muted-foreground">Total</dt>
          <dd className="font-semibold">
            ₱{request.totalPrice.toLocaleString()}
          </dd>
          <dt className="text-muted-foreground">Requested</dt>
          <dd>{request.createdAt}</dd>
        </dl>
        <Button onClick={onContinue}>Continue to payment</Button>
      </CardContent>
    </Card>
  );
}
```

- [ ] **Step 5: Update the appointment step copy**

In `AppointmentStep.tsx`, in the booked card, add the reference before the date:

```tsx
<p className="font-mono text-sm text-muted-foreground">
  {flow.request.referenceNumber}
</p>
<p>
  {format(
    new Date(`${appointment!.date}T00:00:00`),
    "EEEE, MMMM d, yyyy",
  )}
  {" · "}
  {appointment!.timeSlot === "AM"
    ? "AM Session (8:00 - 12:00)"
    : "PM Session (1:00 - 5:00)"}
</p>
```

Replace the confirmation line:

```tsx
<p className="text-sm text-muted-foreground">
  {flow.request.documentSummary} ·{" "}
  {format(date, "EEEE, MMMM d, yyyy")} · {slot}
</p>
```

- [ ] **Step 6: Type-check the stepper files**

Run: `npx tsc --noEmit 2>&1 | grep "requests/\[id\]"`

Expected: no output (the stepper compiles).

- [ ] **Step 7: Commit**

```bash
git add "src/app/(student)/dashboard/requests/[id]"
git commit -m "feat: show multiple documents and reference in the request stepper"
```

---

## Task 5: Student requests list

**Files:**
- Modify: `src/app/(student)/dashboard/requests/page.tsx`
- Modify: `src/app/(student)/dashboard/requests/RequestsList.tsx`

- [ ] **Step 1: Update the page query and mapping**

Replace `src/app/(student)/dashboard/requests/page.tsx` with:

```tsx
import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { auth } from "@/lib/auth";
import prisma from "@/lib/prisma";
import { summarizeDocuments } from "@/lib/request-documents";
import { RequestsList } from "./RequestsList";

export default async function RequestsPage() {
  const session = await auth.api.getSession({
    headers: await headers(),
  });

  if (!session?.user?.id) {
    redirect("/auth/sign-in");
  }

  if (session.user.role === "admin") {
    redirect("/admin");
  }

  const requests = await prisma.documentRequest.findMany({
    where: { userId: session.user.id },
    include: {
      items: {
        select: { documentType: { select: { name: true } } },
      },
      payment: true,
      appointment: true,
    },
    orderBy: { createdAt: "desc" },
  });

  return (
    <RequestsList
      requests={requests.map((request) => ({
        id: request.id,
        referenceNumber: request.referenceNumber,
        documentSummary: summarizeDocuments(
          request.items.map((item) => item.documentType.name),
        ),
        totalPrice: request.totalPrice,
        declineReason: request.declineReason,
        status: request.status,
        createdAt: request.createdAt,
        payment: request.payment,
        appointment: request.appointment,
      }))}
    />
  );
}
```

- [ ] **Step 2: Update the list component**

Replace `src/app/(student)/dashboard/requests/RequestsList.tsx` with:

```tsx
"use client";

import Link from "next/link";
import { format } from "date-fns";
import { Button } from "@/components/ui/button";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent } from "@/components/ui/card";
import { Plus, FileText, Clock, CheckCircle, XCircle } from "lucide-react";

interface Request {
  id: string;
  referenceNumber: string;
  documentSummary: string;
  totalPrice: number;
  status: string;
  declineReason: string | null;
  createdAt: Date;
  payment: {
    id: string;
    status: string;
    method: string;
  } | null;
  appointment: {
    id: string;
    date: Date;
    timeSlot: string;
    status: string;
  } | null;
}

interface RequestsListProps {
  requests: Request[];
}

const statusConfig: Record<
  string,
  {
    variant: "default" | "secondary" | "outline" | "destructive";
    icon: typeof Clock;
  }
> = {
  Pending: { variant: "secondary", icon: Clock },
  Processing: { variant: "default", icon: Clock },
  Ready: { variant: "default", icon: CheckCircle },
  Completed: { variant: "default", icon: CheckCircle },
  Rejected: { variant: "destructive", icon: XCircle },
  Cancelled: { variant: "outline", icon: XCircle },
};

export function RequestsList({ requests }: RequestsListProps) {
  return (
    <div className="container mx-auto py-10">
      <div className="mb-6 flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">
            My Document Requests
          </h1>
          <p className="mt-1 text-muted-foreground">
            Track and manage your document requests
          </p>
        </div>
        <Button asChild>
          <Link href="/dashboard/requests/new">
            <Plus className="mr-2 h-4 w-4" />
            New Request
          </Link>
        </Button>
      </div>

      {requests.length === 0 ? (
        <Card>
          <CardContent className="py-10 text-center">
            <FileText className="mx-auto mb-4 h-12 w-12 text-muted-foreground" />
            <h3 className="text-lg font-semibold">No Requests Yet</h3>
            <p className="mt-2 text-muted-foreground">
              You haven&apos;t made any document requests yet.
            </p>
            <Button className="mt-4" asChild>
              <Link href="/dashboard/requests/new">
                Make Your First Request
              </Link>
            </Button>
          </CardContent>
        </Card>
      ) : (
        <Card>
          <CardContent className="p-0">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Reference</TableHead>
                  <TableHead>Documents</TableHead>
                  <TableHead>Total Price</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead>Date</TableHead>
                  <TableHead>Payment</TableHead>
                  <TableHead>Next Step</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {requests.map((request) => {
                  const StatusIcon =
                    statusConfig[request.status]?.icon || Clock;
                  return (
                    <TableRow key={request.id}>
                      <TableCell className="font-mono text-xs">
                        {request.referenceNumber}
                      </TableCell>
                      <TableCell className="font-medium">
                        {request.documentSummary}
                      </TableCell>
                      <TableCell>
                        ₱{request.totalPrice.toLocaleString()}
                      </TableCell>
                      <TableCell>
                        <Badge
                          variant={
                            statusConfig[request.status]?.variant ||
                            "secondary"
                          }
                        >
                          <StatusIcon className="mr-1 h-3 w-3" />
                          {request.status}
                        </Badge>
                        {request.declineReason && (
                          <div className="mt-1 max-w-[150px] truncate text-xs text-destructive">
                            {request.declineReason}
                          </div>
                        )}
                      </TableCell>
                      <TableCell>
                        <div className="text-sm">
                          {format(new Date(request.createdAt), "MMM d, yyyy")}
                        </div>
                        <div className="text-xs text-muted-foreground">
                          {format(new Date(request.createdAt), "h:mm a")}
                        </div>
                      </TableCell>
                      <TableCell>
                        {request.payment ? (
                          <Badge
                            variant={
                              request.payment.status === "Paid"
                                ? "default"
                                : request.payment.status === "Failed"
                                  ? "destructive"
                                  : request.payment.status === "Refunded" ||
                                      request.payment.status === "Cancelled"
                                    ? "outline"
                                    : "secondary"
                            }
                          >
                            {request.payment.method} -{" "}
                            {request.payment.status}
                          </Badge>
                        ) : (
                          <span className="text-sm text-muted-foreground">
                            Not paid
                          </span>
                        )}
                      </TableCell>
                      <TableCell>
                        {request.appointment ? (
                          <div className="text-sm">
                            <div>
                              {format(
                                new Date(request.appointment.date),
                                "MMM d, yyyy",
                              )}
                            </div>
                            <div className="text-xs text-muted-foreground">
                              {request.appointment.timeSlot}
                            </div>
                          </div>
                        ) : ["Rejected", "Cancelled", "Completed"].includes(
                            request.status,
                          ) ||
                          ["Refunded", "Cancelled"].includes(
                            request.payment?.status ?? "",
                          ) ? (
                          <span className="text-sm text-muted-foreground">
                            No action needed
                          </span>
                        ) : (
                          <Button asChild variant="outline" size="sm">
                            <Link href={`/dashboard/requests/${request.id}`}>
                              Continue
                            </Link>
                          </Button>
                        )}
                      </TableCell>
                    </TableRow>
                  );
                })}
              </TableBody>
            </Table>
          </CardContent>
        </Card>
      )}
    </div>
  );
}
```

- [ ] **Step 3: Type-check**

Run: `npx tsc --noEmit 2>&1 | grep "dashboard/requests"`

Expected: no output.

- [ ] **Step 4: Commit**

```bash
git add "src/app/(student)/dashboard/requests/page.tsx" "src/app/(student)/dashboard/requests/RequestsList.tsx"
git commit -m "feat: show documents and reference in the student requests list"
```

---

## Task 6: Student payments

**Files:**
- Modify: `src/app/(student)/dashboard/payments/actions.ts`
- Modify: `src/app/(student)/dashboard/payments/page.tsx`
- Modify: `src/app/(student)/dashboard/payments/PaymentsList.tsx`
- Modify: `src/app/(student)/dashboard/payments/success/page.tsx`

- [ ] **Step 1: Update the payment actions**

In `getMyPayments`, replace the `documentType` include with:

```ts
documentRequest: {
  include: {
    items: { select: { documentType: { select: { name: true } } } },
  },
},
```

In `startOnlinePayment`, replace the `documentType` include with the same `items` selection, and change the session description:

```ts
const documentSummary = summarizeDocuments(
  payment.documentRequest.items.map((item) => item.documentType.name),
);

const created = await createSession({
  paymentId: payment.id,
  amount: payment.amount,
  channel,
  description: documentSummary,
  successUrl,
  cancelUrl,
});
```

Add the import at the top:

```ts
import { summarizeDocuments } from "@/lib/request-documents";
```

- [ ] **Step 2: Update the payments page mapping**

Replace the `documentRequest` block in `src/app/(student)/dashboard/payments/page.tsx`:

```tsx
documentRequest: {
  id: payment.documentRequest.id,
  referenceNumber: payment.documentRequest.referenceNumber,
  documentSummary: summarizeDocuments(
    payment.documentRequest.items.map((item) => item.documentType.name),
  ),
  totalPrice: payment.documentRequest.totalPrice,
  status: payment.documentRequest.status,
},
```

Add the import:

```ts
import { summarizeDocuments } from "@/lib/request-documents";
```

- [ ] **Step 3: Update the payments table**

In `PaymentsList.tsx`, change `PaymentListItem.documentRequest`:

```ts
documentRequest: {
  id: string;
  referenceNumber: string;
  documentSummary: string;
  totalPrice: number;
  status: string;
};
```

Replace the Document cell:

```tsx
<TableCell>
  <div className="font-medium">
    {payment.documentRequest.documentSummary}
  </div>
  <div className="font-mono text-xs text-muted-foreground">
    {payment.documentRequest.referenceNumber}
  </div>
  {payment.failureReason && (
    <div className="text-xs text-destructive">
      {payment.failureReason}
    </div>
  )}
</TableCell>
```

- [ ] **Step 4: Update the success page**

In `src/app/(student)/dashboard/payments/success/page.tsx`:

Add the import:

```ts
import { summarizeDocuments } from "@/lib/request-documents";
```

Replace the `documentType` include:

```ts
documentRequest: {
  include: {
    items: { select: { documentType: { select: { name: true } } } },
  },
},
```

Replace the name extraction:

```ts
const documentName = summarizeDocuments(
  payment.documentRequest.items.map((item) => item.documentType.name),
);
const referenceNumber = payment.documentRequest.referenceNumber;
```

Replace the paid paragraph:

```tsx
<p className="text-muted-foreground">
  ₱{amount.toLocaleString()} for {documentName} has been received.
</p>
<p className="font-mono text-sm text-muted-foreground">
  {referenceNumber}
</p>
```

- [ ] **Step 5: Type-check payments**

Run: `npx tsc --noEmit 2>&1 | grep "dashboard/payments"`

Expected: no output.

- [ ] **Step 6: Commit**

```bash
git add "src/app/(student)/dashboard/payments"
git commit -m "feat: use document summaries and references on student payments"
```

---

## Task 7: Student dashboard

**Files:**
- Modify: `src/app/(student)/dashboard/actions.ts`
- Modify: `src/app/(student)/dashboard/page.tsx`
- Modify: `src/components/dashboard/activity-feed.tsx`
- Modify: `src/components/dashboard/upcoming-appointment.tsx`

- [ ] **Step 1: Update the dashboard query**

In `src/app/(student)/dashboard/actions.ts`:

Add the import:

```ts
import { summarizeDocuments } from "@/lib/request-documents";
```

Change the `ActivityItem` union:

```ts
type ActivityItem =
  | {
      id: string;
      type: "request";
      documentSummary: string;
      status: string;
      declineReason: string | null;
      createdAt: Date;
    }
  | {
      id: string;
      type: "appointment";
      documentSummary: string;
      status: string;
      date: Date;
      timeSlot: string;
      createdAt: Date;
    };
```

For both `documentRequest` includes (upcoming appointment and recent appointments), replace:

```ts
documentType: { select: { name: true } },
```

with:

```ts
items: { select: { documentType: { select: { name: true } } } },
```

For `recentRequests`, replace `documentType` the same way.

Update the mappers:

```ts
const requestActivityItems: ActivityItem[] = recentRequests.map((r) => ({
  id: r.id,
  type: "request" as const,
  documentSummary: summarizeDocuments(
    r.items.map((item) => item.documentType.name),
  ),
  status: r.status,
  declineReason: r.declineReason,
  createdAt: r.createdAt,
}));

const appointmentActivityItems: ActivityItem[] = recentAppointments.map((a) => ({
  id: a.id,
  type: "appointment" as const,
  documentSummary: summarizeDocuments(
    a.documentRequest.items.map((item) => item.documentType.name),
  ),
  status: a.status,
  date: a.date,
  timeSlot: a.timeSlot,
  createdAt: a.createdAt,
}));
```

- [ ] **Step 2: Update the dashboard page props**

In `src/app/(student)/dashboard/page.tsx`, change the `UpcomingAppointment` prop:

```tsx
<UpcomingAppointment
  appointment={
    data.upcomingAppointment
      ? {
          id: data.upcomingAppointment.id,
          date: data.upcomingAppointment.date,
          timeSlot: data.upcomingAppointment.timeSlot,
          documentRequest: {
            referenceNumber:
              data.upcomingAppointment.documentRequest.referenceNumber,
            documentSummary: summarizeDocuments(
              data.upcomingAppointment.documentRequest.items.map(
                (item) => item.documentType.name,
              ),
            ),
          },
        }
      : null
  }
/>
```

Add the import:

```ts
import { summarizeDocuments } from "@/lib/request-documents";
```

- [ ] **Step 3: Update the activity feed**

In `src/components/dashboard/activity-feed.tsx`, replace the `Request` interface:

```ts
interface Request {
  id: string;
  status: string;
  createdAt: Date;
  documentSummary: string;
}
```

Replace the name render:

```tsx
<p className="text-sm font-medium">{request.documentSummary}</p>
```

- [ ] **Step 4: Update the upcoming appointment card**

In `src/components/dashboard/upcoming-appointment.tsx`, replace the interface:

```ts
interface Appointment {
  id: string;
  date: Date;
  timeSlot: string;
  documentRequest: {
    referenceNumber: string;
    documentSummary: string;
  };
}
```

Replace the footer:

```tsx
<div className="space-y-1 border-t pt-1 text-xs text-muted-foreground">
  <div className="font-mono">
    {appointment.documentRequest.referenceNumber}
  </div>
  <div>For: {appointment.documentRequest.documentSummary}</div>
</div>
```

- [ ] **Step 5: Type-check the dashboard**

Run: `npx tsc --noEmit 2>&1 | grep "dashboard/\(actions\|page\)\|components/dashboard"`

Expected: no output.

- [ ] **Step 6: Commit**

```bash
git add "src/app/(student)/dashboard/actions.ts" "src/app/(student)/dashboard/page.tsx" src/components/dashboard/activity-feed.tsx src/components/dashboard/upcoming-appointment.tsx
git commit -m "feat: use document summaries on the student dashboard"
```

---

## Task 8: Student appointments

**Files:**
- Modify: `src/app/(student)/dashboard/appointments/actions.ts`
- Modify: `src/app/(student)/dashboard/appointments/AppointmentsList.tsx`
- Modify: `src/app/(student)/dashboard/appointments/new/EligibleRequestChooser.tsx`

- [ ] **Step 1: Add the helper import**

At the top of `src/app/(student)/dashboard/appointments/actions.ts`:

```ts
import { summarizeDocuments } from "@/lib/request-documents";
```

- [ ] **Step 2: Update `getMyAppointments`**

Replace its `documentRequest` select with:

```ts
documentRequest: {
  select: {
    referenceNumber: true,
    items: { select: { documentType: { select: { name: true } } } },
  },
},
```

- [ ] **Step 3: Update `getEligibleRequests`**

Replace its select fields:

```ts
select: {
  id: true,
  createdAt: true,
  status: true,
  referenceNumber: true,
  items: { select: { documentType: { select: { name: true } } } },
  payment: { select: { status: true, channel: true } },
  appointment: { select: { status: true } },
},
```

The filter call is unchanged.

- [ ] **Step 4: Update `createAppointment`**

Replace the request include:

```ts
include: {
  items: { select: { documentType: { select: { name: true } } } },
  payment: { select: { status: true, channel: true } },
},
```

After the open-date check, add:

```ts
const documentSummary = summarizeDocuments(
  request.items.map((item) => item.documentType.name),
);
```

Replace every `request.documentType.name` inside this function with `documentSummary`, including the notification, the subject, both message branches, and the email detail label:

```ts
details: [
  { label: "Reference", value: request.referenceNumber },
  { label: "Documents", value: documentSummary },
  {
    label: "Session",
    value:
      timeSlot === "AM"
        ? "AM Session (8:00 - 12:00)"
        : "PM Session (1:00 - 5:00)",
  },
],
```

- [ ] **Step 5: Update `cancelAppointment`**

Replace both `documentType: { select: { name: true } }` selections with:

```ts
referenceNumber: true,
items: { select: { documentType: { select: { name: true } } } },
```

Before the transaction, add:

```ts
const documentSummary = summarizeDocuments(
  appointment.documentRequest.items.map((item) => item.documentType.name),
);
```

Replace the notification message's `${appointment.documentRequest.documentType.name}` with `${documentSummary}`.

- [ ] **Step 6: Update `rescheduleAppointment`**

Replace both `documentType: { select: { name: true } }` selections with:

```ts
referenceNumber: true,
items: { select: { documentType: { select: { name: true } } } },
```

Before the transaction, add:

```ts
const documentSummary = summarizeDocuments(
  appointment.documentRequest.items.map((item) => item.documentType.name),
);
```

Replace the notification message's name with `${documentSummary}`.

- [ ] **Step 7: Update the appointments list**

In `AppointmentsList.tsx`, add the import:

```ts
import { summarizeDocuments } from "@/lib/request-documents";
```

Replace the `Appointment` interface's request shape:

```ts
documentRequest: {
  referenceNumber: string;
  items: { documentType: { name: string } }[];
};
```

Add this line inside `AppointmentCard` before `return`:

```ts
const documentSummary = summarizeDocuments(
  appointment.documentRequest.items.map((item) => item.documentType.name),
);
```

Replace both `appointment.documentRequest.documentType.name` renders in the card with `{documentSummary}`.

In `RescheduleDialog`, add the same `documentSummary` computation after the `dateIsOpen` line:

```ts
const documentSummary = appointment
  ? summarizeDocuments(
      appointment.documentRequest.items.map((item) => item.documentType.name),
    )
  : "";
```

Replace `{appointment?.documentRequest.documentType.name}` with `{documentSummary}`.

- [ ] **Step 8: Update the eligible-request chooser**

In `EligibleRequestChooser.tsx`, add the import:

```ts
import { summarizeDocuments } from "@/lib/request-documents";
```

Replace the interface:

```ts
interface EligibleRequest {
  id: string;
  createdAt: Date;
  referenceNumber: string;
  items: { documentType: { name: string } }[];
}
```

Replace the card body:

```tsx
<div>
  <p className="font-medium">
    {summarizeDocuments(
      request.items.map((item) => item.documentType.name),
    )}
  </p>
  <p className="font-mono text-xs text-muted-foreground">
    {request.referenceNumber}
  </p>
  <p className="text-xs text-muted-foreground">
    Requested {format(new Date(request.createdAt), "MMM d, yyyy")}
  </p>
</div>
```

- [ ] **Step 9: Check `appointments/new/page.tsx`**

Open `src/app/(student)/dashboard/appointments/new/page.tsx`. If it maps request fields manually, remove `documentType` and pass `referenceNumber` + `items` through unchanged from `getEligibleRequests`. The action already returns the right shape.

- [ ] **Step 10: Type-check appointments**

Run: `npx tsc --noEmit 2>&1 | grep "dashboard/appointments"`

Expected: no output.

- [ ] **Step 11: Commit**

```bash
git add "src/app/(student)/dashboard/appointments"
git commit -m "feat: use document summaries and references in student appointments"
```

---

## Task 9: Admin requests and activity

**Files:**
- Modify: `src/app/(admin)/admin/requests/actions.ts`
- Modify: `src/app/(admin)/admin/requests/RequestsManager.tsx`
- Modify: `src/app/(admin)/admin/requests/RequestDetailDialog.tsx`
- Modify: `src/app/(admin)/admin/activity.ts`
- Modify: `src/app/(admin)/admin/activity.test.ts`
- Modify: `src/app/(admin)/admin/requests/actions.test.ts`

- [ ] **Step 1: Update `getAllRequests`**

In `src/app/(admin)/admin/requests/actions.ts`, replace the `documentType` include with:

```ts
items: {
  select: {
    unitPrice: true,
    documentType: { select: { name: true } },
  },
},
```

- [ ] **Step 2: Update `updateRequestStatus`**

Replace its `documentType` select with:

```ts
items: { select: { documentType: { select: { name: true } } } },
```

After the request is loaded and before `notificationData`, add:

```ts
const documentSummary = summarizeDocuments(
  request.items.map((item) => item.documentType.name),
);
```

Replace every `request.documentType.name` in this function with `${documentSummary}`.

Replace the email call payload:

```ts
const emailResult = request.user.email
  ? await sendDocumentRequestStatusEmail({
      to: request.user.email,
      studentName:
        request.user.studentProfile?.fullName ??
        request.user.name ??
        "Student",
      requestId,
      documentNames: request.items.map((item) => item.documentType.name),
      referenceNumber: request.referenceNumber,
      status,
    })
  : { sent: false };
```

- [ ] **Step 3: Update `rejectRequest`**

Replace its `documentType` select with:

```ts
referenceNumber: true,
items: { select: { documentType: { select: { name: true } } } },
```

Before the transaction, add:

```ts
const documentSummary = summarizeDocuments(
  request.items.map((item) => item.documentType.name),
);
```

Replace every `request.documentType.name` in this function with `${documentSummary}`.

Replace the email call payload:

```ts
const emailResult = request.user.email
  ? await sendDocumentRequestStatusEmail({
      to: request.user.email,
      studentName:
        request.user.studentProfile?.fullName ??
        request.user.name ??
        "Student",
      requestId,
      documentNames: request.items.map((item) => item.documentType.name),
      referenceNumber: request.referenceNumber,
      status: "Rejected",
      declineReason: trimmedReason,
    })
  : { sent: false };
```

Add the import:

```ts
import { summarizeDocuments } from "@/lib/request-documents";
```

- [ ] **Step 3b: Update the admin request action tests**

Open `src/app/(admin)/admin/requests/actions.test.ts` and replace:

- `baseRequest.quantity: 2` → remove it.
- `documentType: { name: "Transcript of Records" }` → `referenceNumber: "OCC-2026-0042", items: [{ documentType: { name: "Transcript of Records" } }]`.
- Every `documentName: "Transcript of Records", quantity: 2` expectation → `documentNames: ["Transcript of Records"], referenceNumber: "OCC-2026-0042"`.
- Notification message expectations that reference the document stay the same because the summary of one document is its name.

Add a second-document case to `updateRequestStatus`:

```ts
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
```

- [ ] **Step 4: Update the admin requests table**

In `RequestsManager.tsx`, replace the `RequestWithRelations` fields:

```ts
export interface RequestWithRelations {
  id: string;
  referenceNumber: string;
  totalPrice: number;
  status: string;
  declineReason: string | null;
  createdAt: Date;
  user: {
    email: string;
    studentProfile: {
      fullName: string;
      studentNumber: string;
      course: string;
      yearLevel: string;
    } | null;
  };
  items: {
    unitPrice: number;
    documentType: {
      name: string;
    };
  }[];
  payment: {
    method: string;
    status: string;
  } | null;
  appointment: {
    date: Date;
    timeSlot: string;
    status: string;
  } | null;
}
```

Add the import:

```ts
import { summarizeDocuments } from "@/lib/request-documents";
```

Update the search filter:

```ts
const name = r.user.studentProfile?.fullName ?? "";
const num = r.user.studentProfile?.studentNumber ?? "";
const reference = r.referenceNumber;
return (
  name.toLowerCase().includes(q) ||
  num.toLowerCase().includes(q) ||
  reference.toLowerCase().includes(q)
);
```

Update the search placeholder:

```tsx
placeholder="Search by student name, number, or reference..."
```

Replace the header row:

```tsx
<TableHead>Reference</TableHead>
<TableHead>Student</TableHead>
<TableHead>Documents</TableHead>
<TableHead>Total</TableHead>
<TableHead>Status</TableHead>
<TableHead>Date</TableHead>
<TableHead className="text-center">Action</TableHead>
```

Change the empty-state `colSpan={7}` to `colSpan={7}` (already 7; keep it).

Replace the first two cells:

```tsx
<TableCell className="font-mono text-xs">
  {request.referenceNumber}
</TableCell>
<TableCell>
  <p className="font-medium">
    {request.user.studentProfile?.fullName ?? "Unknown"}
  </p>
  <p className="text-sm text-muted-foreground">
    {request.user.studentProfile?.studentNumber ?? "—"}
  </p>
</TableCell>
```

Replace the document and quantity cells with one:

```tsx
<TableCell>
  {summarizeDocuments(
    request.items.map((item) => item.documentType.name),
  )}
</TableCell>
```

- [ ] **Step 5: Update the request detail dialog**

In `RequestDetailDialog.tsx`, add the import:

```ts
import { summarizeDocuments } from "@/lib/request-documents";
```

Replace the Document and Quantity blocks with a wrapped list:

```tsx
<div className="col-span-2">
  <p className="text-sm text-muted-foreground">Reference</p>
  <p className="font-mono text-sm font-medium">
    {request.referenceNumber}
  </p>
</div>
<div className="col-span-2">
  <p className="text-sm text-muted-foreground">Documents</p>
  <div className="mt-1 space-y-1">
    {request.items.map((item) => (
      <div
        key={item.documentType.name}
        className="flex justify-between gap-4 text-sm"
      >
        <span>{item.documentType.name}</span>
        <span>₱{item.unitPrice.toLocaleString()}</span>
      </div>
    ))}
  </div>
</div>
```

Keep the Total Price and Status blocks. Delete the Notes block entirely.

Add a compact summary line where the timeline starts, if you want the summary visible without scanning the list:

```tsx
<p className="text-sm text-muted-foreground">
  {summarizeDocuments(
    request.items.map((item) => item.documentType.name),
  )}
</p>
```

- [ ] **Step 6: Update the admin activity builder**

In `src/app/(admin)/admin/activity.ts`, add the import:

```ts
import { summarizeDocuments } from "@/lib/request-documents";
```

Replace the three request-bearing interfaces:

```ts
export interface ActivityRequest {
  id: string;
  status: string;
  updatedAt: Date;
  items: { documentType: { name: string } }[];
  user: ActivityUser;
}

export interface ActivityPayment {
  id: string;
  amount: number;
  status: string;
  updatedAt: Date;
  documentRequest: {
    referenceNumber: string;
    items: { documentType: { name: string } }[];
    user: ActivityUser;
  };
}

export interface ActivityAppointment {
  id: string;
  date: Date;
  timeSlot: string;
  status: string;
  updatedAt: Date;
  documentRequest: {
    referenceNumber: string;
    items: { documentType: { name: string } }[];
    user: ActivityUser;
  };
}
```

Replace the request title:

```ts
title: summarizeDocuments(
  request.items.map((item) => item.documentType.name),
),
```

Replace the payment description:

```ts
description: `${displayStudentName(
  payment.documentRequest.user,
)} • ${summarizeDocuments(
  payment.documentRequest.items.map((item) => item.documentType.name),
)}`,
```

Replace the appointment description:

```ts
description: `${displayStudentName(
  appointment.documentRequest.user,
)} • ${summarizeDocuments(
  appointment.documentRequest.items.map((item) => item.documentType.name),
)} • ${format(appointment.date, "MMM d")}`,
```

- [ ] **Step 7: Update the admin activity tests**

In `src/app/(admin)/admin/activity.test.ts`, replace every `documentType: { name: ... }` on a request/payment/appointment fixture with `items: [{ documentType: { name: ... } }]`, add `referenceNumber: "OCC-2026-0042"` to payment/appointment `documentRequest` objects, and remove every `quantity` field.

Expected title changes:

- `"Transcript of Records ×2"` → `"Transcript of Records"`.
- The multi-item case (if you add one) → `"Transcript of Records, Good Moral Certificate"`.

- [ ] **Step 8: Run the admin tests**

Run: `npx vitest run "src/app/(admin)/admin"`

Expected: PASS. Fix any fixture field you missed.

- [ ] **Step 9: Commit**

```bash
git add "src/app/(admin)/admin/requests" "src/app/(admin)/admin/activity.ts" "src/app/(admin)/admin/activity.test.ts"
git commit -m "feat: show multi-document orders and references in the admin request queue"
```

---

## Task 10: Admin payments and appointments

**Files:**
- Modify: `src/app/(admin)/admin/payments/actions.ts`
- Modify: `src/app/(admin)/admin/payments/page.tsx`
- Modify: `src/app/(admin)/admin/payments/PaymentsManager.tsx`
- Modify: `src/app/(admin)/admin/payments/PaymentDetailDialog.tsx`
- Modify: `src/app/(admin)/admin/appointments/actions.ts`
- Modify: `src/app/(admin)/admin/appointments/AppointmentsManager.tsx`
- Modify: `src/app/(admin)/admin/appointments/AppointmentDetailDialog.tsx`
- Modify: `src/app/(admin)/admin/actions.ts`
- Modify: `src/app/(admin)/admin/page.tsx`

- [ ] **Step 1: Update admin payment actions**

In `src/app/(admin)/admin/payments/actions.ts`, add the import:

```ts
import { summarizeDocuments } from "@/lib/request-documents";
```

In `getAllPayments` and `adminMarkPaymentRefunded`, replace `documentType: { select: { name: true } }` with:

```ts
referenceNumber: true,
items: { select: { documentType: { select: { name: true } } } },
```

In `adminMarkPaymentRefunded`, after the payment is loaded, add:

```ts
const documentSummary = summarizeDocuments(
  payment.documentRequest.items.map((item) => item.documentType.name),
);
```

Replace every `payment.documentRequest.documentType.name` with `${documentSummary}`. In the email `details`, add:

```ts
{ label: "Reference", value: payment.documentRequest.referenceNumber },
```

- [ ] **Step 2: Update the admin payments page**

In `src/app/(admin)/admin/payments/page.tsx`, add the import:

```ts
import { summarizeDocuments } from "@/lib/request-documents";
```

Replace the `documentRequest` mapping:

```tsx
documentRequest: {
  id: payment.documentRequest.id,
  referenceNumber: payment.documentRequest.referenceNumber,
  documentSummary: summarizeDocuments(
    payment.documentRequest.items.map((item) => item.documentType.name),
  ),
  totalPrice: payment.documentRequest.totalPrice,
  status: payment.documentRequest.status,
  user: {
    email: payment.documentRequest.user.email,
    studentProfile: payment.documentRequest.user.studentProfile,
  },
},
```

- [ ] **Step 3: Update the admin payments manager**

In `PaymentsManager.tsx`, replace `AdminPayment.documentRequest`:

```ts
documentRequest: {
  id: string;
  referenceNumber: string;
  documentSummary: string;
  totalPrice: number;
  status: string;
  user: {
    email: string;
    studentProfile: {
      fullName: string;
      studentNumber: string;
    } | null;
  };
};
```

In the search filter, include the reference:

```ts
const reference = payment.documentRequest.referenceNumber;
return (
  name.toLowerCase().includes(query) ||
  number.toLowerCase().includes(query) ||
  reference.toLowerCase().includes(query)
);
```

Update the placeholder:

```tsx
placeholder="Search by student name, number, or reference..."
```

Replace the Document cell:

```tsx
<TableCell>
  <div>{payment.documentRequest.documentSummary}</div>
  <div className="font-mono text-xs text-muted-foreground">
    {payment.documentRequest.referenceNumber}
  </div>
</TableCell>
```

- [ ] **Step 4: Update the admin payment detail dialog**

In `PaymentDetailDialog.tsx`, replace the Document block:

```tsx
<div className="min-w-0">
  <p className="text-sm text-muted-foreground">Documents</p>
  <p className="font-medium break-words">
    {payment.documentRequest.documentSummary}
  </p>
  <p className="font-mono text-xs text-muted-foreground">
    {payment.documentRequest.referenceNumber}
  </p>
  <p className="text-sm text-muted-foreground">
    Request {payment.documentRequest.status}
  </p>
</div>
```

- [ ] **Step 5: Update admin appointment actions**

In `src/app/(admin)/admin/appointments/actions.ts`, add the import:

```ts
import { summarizeDocuments } from "@/lib/request-documents";
```

Replace `AppointmentWithRelations.documentRequest`:

```ts
documentRequest: {
  id: string;
  referenceNumber: string;
  items: { documentType: { name: string } }[];
  user: {
    email: string;
    studentProfile: {
      id: string;
      fullName: string;
      studentNumber: string;
      course: string;
      yearLevel: string;
    } | null;
  };
};
```

Replace both `documentType: { select: { name: true } }` selections with:

```ts
referenceNumber: true,
items: { select: { documentType: { select: { name: true } } } },
```

In `updateAppointmentStatus`, replace:

```ts
const documentName = appointment.documentRequest.documentType.name;
```

with:

```ts
const documentSummary = summarizeDocuments(
  appointment.documentRequest.items.map((item) => item.documentType.name),
);
const documentName = documentSummary;
```

Add the reference to the email details:

```ts
details: [
  { label: "Reference", value: appointment.documentRequest.referenceNumber },
  { label: "Documents", value: documentName },
  { label: "Date", value: dateLabel },
  { label: "Session", value: sessionLabel },
],
```

- [ ] **Step 6: Update the admin appointments manager**

In `AppointmentsManager.tsx`, add the import:

```ts
import { summarizeDocuments } from "@/lib/request-documents";
```

Replace the search filter so a counter clerk can find the order by reference:

```ts
const searchLower = search.toLowerCase();
return appointments.filter((a) => {
  const profile = a.documentRequest.user.studentProfile;
  const name = profile?.fullName?.toLowerCase() ?? "";
  const number = profile?.studentNumber?.toLowerCase() ?? "";
  const reference = a.documentRequest.referenceNumber.toLowerCase();
  const matchesSearch =
    !search ||
    name.includes(searchLower) ||
    number.includes(searchLower) ||
    reference.includes(searchLower);
  if (!matchesSearch) return false;
  if (filter === "all") return true;
  if (filter === "Overdue") return isOverdue(a);
  return a.status === filter;
});
```

Update the input placeholder:

```tsx
placeholder="Search by name, student number, or reference..."
```

Replace the document cell with a two-line cell:

```tsx
<TableCell>
  <div>
    {summarizeDocuments(
      a.documentRequest.items.map((item) => item.documentType.name),
    )}
  </div>
  <div className="font-mono text-xs text-muted-foreground">
    {a.documentRequest.referenceNumber}
  </div>
</TableCell>
```

- [ ] **Step 7: Update the admin appointment detail dialog**

In `AppointmentDetailDialog.tsx`, add the import:

```ts
import { summarizeDocuments } from "@/lib/request-documents";
```

Replace the document row:

```tsx
<dt className="text-muted-foreground">Reference</dt>
<dd className="font-mono">
  {appointment.documentRequest.referenceNumber}
</dd>
<dt className="text-muted-foreground">Documents</dt>
<dd>
  {summarizeDocuments(
    appointment.documentRequest.items.map(
      (item) => item.documentType.name,
    ),
  )}
</dd>
<dt className="text-muted-foreground">Created</dt>
```

Keep the "Created" and "Last updated" rows as they are.

- [ ] **Step 8: Update the admin dashboard data**

In `src/app/(admin)/admin/actions.ts`, replace each of the three `documentType: { select: { name: true } }` selections (next appointment, recent payments, recent appointments) with:

```ts
referenceNumber: true,
items: { select: { documentType: { select: { name: true } } } },
```

For `recentRequests`, replace `quantity: true` and `documentType: { select: { name: true } }` with:

```ts
referenceNumber: true,
items: { select: { documentType: { select: { name: true } } } },
```

- [ ] **Step 9: Update the admin dashboard page**

In `src/app/(admin)/admin/page.tsx`, add the import:

```ts
import { summarizeDocuments } from "@/lib/request-documents";
```

Replace the next-appointment label:

```ts
const nextAppointmentLabel = data.nextAppointment
  ? `Next: ${format(new Date(data.nextAppointment.date), "MMM d")} • ${summarizeDocuments(
      data.nextAppointment.documentRequest.items.map(
        (item) => item.documentType.name,
      ),
    )}`
  : "No upcoming appointments";
```

- [ ] **Step 10: Type-check the admin side**

Run: `npx tsc --noEmit 2>&1 | grep "admin"`

Expected: no output.

- [ ] **Step 11: Commit**

```bash
git add "src/app/(admin)/admin/payments" "src/app/(admin)/admin/appointments" "src/app/(admin)/admin/actions.ts" "src/app/(admin)/admin/page.tsx"
git commit -m "feat: use document summaries and references across admin payments and appointments"
```

---

## Task 11: Payment notifications and emails

**Files:**
- Modify: `src/lib/payments.ts`
- Modify: `src/lib/payments.test.ts`
- Modify: `src/lib/email.ts`
- Modify: `src/lib/email.test.ts`
- Modify: `src/components/emails/document-request-status.tsx`

- [ ] **Step 1: Update `paymentContextSelect`**

In `src/lib/payments.ts`, add the import:

```ts
import { summarizeDocuments } from "@/lib/request-documents";
```

Replace the `documentRequest` select:

```ts
documentRequest: {
  select: {
    referenceNumber: true,
    items: { select: { documentType: { select: { name: true } } } },
    user: {
      select: {
        email: true,
        name: true,
        studentProfile: { select: { id: true, fullName: true } },
      },
    },
  },
},
```

- [ ] **Step 2: Use the summary in `confirmPaymentPaid`**

Replace:

```ts
const documentName = payment.documentRequest.documentType.name;
```

with:

```ts
const documentName = summarizeDocuments(
  payment.documentRequest.items.map((item) => item.documentType.name),
);
```

- [ ] **Step 3: Use the summary in `confirmPaymentFailed`**

Replace the same line with the same expression.

- [ ] **Step 4: Update the payments tests**

In `src/lib/payments.test.ts`, change `paymentRow.documentRequest`:

```ts
const paymentRow = {
  status: "Pending",
  amount: 500,
  channel: null,
  documentRequest: {
    referenceNumber: "OCC-2026-0042",
    items: [{ documentType: { name: "Transcript" } }],
    user: { studentProfile: { id: "sp_1" } },
  },
};
```

The existing assertions on notification counts and events still pass. No other change is required.

- [ ] **Step 5: Rewrite the status email template**

Replace `src/components/emails/document-request-status.tsx` with:

```tsx
import * as React from "react";
import {
  Body,
  Button,
  Container,
  Head,
  Heading,
  Hr,
  Html,
  Preview,
  Section,
  Tailwind,
  Text,
} from "@react-email/components";
import { documentCountLabel } from "@/lib/request-documents";

export interface DocumentRequestStatusEmailProps {
  studentName: string;
  documentNames: string[];
  referenceNumber: string;
  status: string;
  declineReason?: string | null;
  actionUrl: string;
}

interface StatusCopy {
  preview: string;
  heading: string;
  badgeText: string;
  badgeClassName: string;
  body: string;
  ctaLabel: string;
}

function getStatusCopy(status: string, documentNames: string[]): StatusCopy {
  const count = documentNames.length;
  const itemLabel =
    count === 1 ? documentNames[0] : documentCountLabel(count);

  switch (status) {
    case "Processing":
      return {
        preview: `Your request for ${itemLabel} is now being processed`,
        heading: "Request Being Processed",
        badgeText: "Processing",
        badgeClassName: "bg-blue-50 text-blue-700 border border-blue-200",
        body: `Your request for ${itemLabel} is now being processed by the registrar's office. We will send you another update as soon as it is ready.`,
        ctaLabel: "View Request Status",
      };
    case "Ready":
      return {
        preview: `Your request for ${itemLabel} is ready for pickup`,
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
        preview: `Your request for ${itemLabel} has been completed`,
        heading: "Request Completed",
        badgeText: "Completed",
        badgeClassName:
          "bg-emerald-50 text-emerald-700 border border-emerald-200",
        body: `Your request for ${itemLabel} has been marked as completed. Thank you for using OneClickCredentials.`,
        ctaLabel: "View My Requests",
      };
    case "Rejected":
      return {
        preview: `Update on your request for ${itemLabel}`,
        heading: "Request Rejected",
        badgeText: "Rejected",
        badgeClassName: "bg-red-50 text-red-700 border border-red-200",
        body: `Unfortunately, your request for ${itemLabel} could not be approved.`,
        ctaLabel: "View My Requests",
      };
    default:
      return {
        preview: `Your request for ${itemLabel} was updated to ${status}`,
        heading: "Request Status Updated",
        badgeText: status,
        badgeClassName: "bg-gray-100 text-gray-700 border border-gray-200",
        body: `The status of your request for ${itemLabel} has been updated to ${status}.`,
        ctaLabel: "View My Requests",
      };
  }
}

const DocumentRequestStatusEmail = ({
  studentName,
  documentNames,
  referenceNumber,
  status,
  declineReason,
  actionUrl,
}: DocumentRequestStatusEmailProps) => {
  const copy = getStatusCopy(status, documentNames);

  return (
    <Html lang="en" dir="ltr">
      <Head />
      <Preview>{copy.preview}</Preview>
      <Tailwind>
        <Body className="bg-gray-100 font-sans py-10">
          <Container className="bg-white mx-auto px-8 py-8 rounded-[8px] shadow-sm max-w-[600px]">
            <Section className="text-center mb-6">
              <Text
                className={`inline-block px-3 py-1 rounded-full text-[12px] font-semibold m-0 mb-3 ${copy.badgeClassName}`}
              >
                {copy.badgeText}
              </Text>
              <Heading className="text-[24px] font-bold text-gray-900 m-0">
                {copy.heading}
              </Heading>
            </Section>

            <Section className="mb-6">
              <Text className="text-[16px] text-gray-700 leading-6 m-0 mb-4">
                Hi {studentName},
              </Text>
              <Text className="text-[16px] text-gray-700 leading-6 m-0 mb-6">
                {copy.body}
              </Text>

              <Section className="bg-gray-50 rounded-[6px] px-5 py-4 mb-6 border border-gray-200">
                <Text className="text-[13px] font-semibold text-gray-500 uppercase tracking-wide m-0 mb-2">
                  Request Summary
                </Text>
                <Text className="text-[14px] text-gray-800 m-0 mb-1">
                  <strong>Reference:</strong> {referenceNumber}
                </Text>
                <Text className="text-[14px] text-gray-800 m-0 mb-1">
                  <strong>Documents:</strong>
                </Text>
                {documentNames.map((name) => (
                  <Text
                    key={name}
                    className="text-[14px] text-gray-800 m-0 mb-1 pl-3"
                  >
                    • {name}
                  </Text>
                ))}
                <Text className="text-[14px] text-gray-800 m-0 mt-1">
                  <strong>Status:</strong> {status}
                </Text>
              </Section>

              {status === "Rejected" && declineReason ? (
                <Section className="bg-red-50 rounded-[6px] px-5 py-4 mb-6 border border-red-200">
                  <Text className="text-[13px] font-semibold text-red-700 m-0 mb-1">
                    Rejection Reason
                  </Text>
                  <Text className="text-[14px] text-red-700 m-0">
                    {declineReason}
                  </Text>
                </Section>
              ) : null}
            </Section>

            <Section className="text-center mb-6">
              <Button
                href={actionUrl}
                className="bg-blue-600 text-white px-8 py-3 rounded-[6px] text-[15px] font-semibold no-underline inline-block"
              >
                {copy.ctaLabel}
              </Button>
            </Section>

            <Hr className="border-gray-200 my-6" />

            <Section>
              <Text className="text-[12px] text-gray-400 text-center m-0 mb-1">
                You are receiving this email because you submitted a document
                request on OneClickCredentials.
              </Text>
              <Text className="text-[12px] text-gray-400 text-center m-0">
                © 2026 OneClickCredentials. All rights reserved.
              </Text>
            </Section>
          </Container>
        </Body>
      </Tailwind>
    </Html>
  );
};

export default DocumentRequestStatusEmail;
```

- [ ] **Step 6: Update the email sender**

In `src/lib/email.ts`, add the import:

```ts
import { documentCountLabel } from "@/lib/request-documents";
```

Replace `DocumentRequestEmailInput`:

```ts
export interface DocumentRequestEmailInput {
  to: string;
  studentName: string;
  requestId: string;
  documentNames: string[];
  referenceNumber: string;
  status: string;
  declineReason?: string | null;
}
```

Replace `getDocumentRequestEmailSubject`:

```ts
function getDocumentRequestEmailSubject(
  status: string,
  documentNames: string[],
): string {
  const label =
    documentNames.length === 1
      ? documentNames[0]
      : documentCountLabel(documentNames.length);

  switch (status) {
    case "Processing":
      return `Your ${label} request is being processed`;
    case "Ready":
      return documentNames.length === 1
        ? `Your ${label} is ready for pickup`
        : `Your ${label} are ready for pickup`;
    case "Completed":
      return `Your ${label} request has been completed`;
    case "Rejected":
      return `Your ${label} request was rejected`;
    default:
      return `Document request update: ${label} (${status})`;
  }
}
```

Replace `sendDocumentRequestStatusEmail`:

```ts
export async function sendDocumentRequestStatusEmail({
  to,
  studentName,
  requestId,
  documentNames,
  referenceNumber,
  status,
  declineReason,
}: DocumentRequestEmailInput): Promise<SendEmailResult> {
  const actionPath =
    status === "Ready"
      ? `/dashboard/requests/${encodeURIComponent(requestId)}?step=appointment`
      : "/dashboard/requests";

  return sendEmail({
    to,
    subject: getDocumentRequestEmailSubject(status, documentNames),
    react: DocumentRequestStatusEmail({
      studentName: studentName || "Student",
      documentNames,
      referenceNumber,
      status,
      declineReason,
      actionUrl: getAppUrl(actionPath),
    }),
  });
}
```

- [ ] **Step 7: Update the email tests**

In `src/lib/email.test.ts`, in the `sendDocumentRequestStatusEmail` table:

- Replace `documentName: "Transcript of Records", quantity: 2` with `documentNames: ["Transcript of Records"], referenceNumber: "OCC-2026-0042"`.
- Change the Ready expected URL to `https://oneclickapp.online/dashboard/requests/req_1?step=appointment`.
- The single-document subjects stay the same.
- Add an assertion that the HTML contains `OCC-2026-0042`.

Add a multi-document case:

```ts
it("renders every document and a count-aware subject", async () => {
  sendMock.mockResolvedValue({ data: { id: "email_multi" }, error: null });

  await sendDocumentRequestStatusEmail({
    to: "student@example.com",
    studentName: "Juan Dela Cruz",
    requestId: "req_2",
    documentNames: ["Transcript of Records", "Good Moral Certificate"],
    referenceNumber: "OCC-2026-0043",
    status: "Ready",
  });

  const payload = sendMock.mock.calls[0][0];
  expect(payload.subject).toBe("Your 2 documents are ready for pickup");
  const html = await render(payload.react);
  expect(html).toContain("Transcript of Records");
  expect(html).toContain("Good Moral Certificate");
  expect(html).toContain("OCC-2026-0043");
});
```

- [ ] **Step 8: Run the payment and email tests**

Run: `npx vitest run src/lib/payments.test.ts src/lib/email.test.ts`

Expected: PASS. The multi-document subject is `Your 2 documents are ready for pickup`.

- [ ] **Step 9: Commit**

```bash
git add src/lib/payments.ts src/lib/payments.test.ts src/lib/email.ts src/lib/email.test.ts src/components/emails/document-request-status.tsx
git commit -m "feat: list documents and reference in status emails and payment notifications"
```

---

## Task 12: Full verification and cleanup

**Files:**
- Modify: anything the compiler or tests still flag.

- [ ] **Step 1: Grep for stale request fields**

Run:

```bash
grep -rn "\.quantity\|\.notes\|documentType\.name" src --include=*.ts --include=*.tsx | grep -v "\.test\." | grep -v "generated"
```

Expected: only appointment `notes` (allowed) and expected `documentType.name` uses inside `items` selections. Fix any request-level `quantity`/`notes` left.

- [ ] **Step 2: Type-check**

Run: `npx tsc --noEmit`

Expected: PASS with no errors.

- [ ] **Step 3: Run the full test suite**

Run: `npm test`

Expected: all tests pass.

- [ ] **Step 4: Lint**

Run: `npm run lint`

Expected: 0 errors. Warnings may remain; do not add new ones.

- [ ] **Step 5: Build**

Run: `npm run build`

Expected: successful production build.

- [ ] **Step 6: Commit any remaining fixes**

```bash
git add -A
git commit -m "fix: finish multi-document request cleanup"
```

Skip this commit if the tree is clean.

- [ ] **Step 7: Update `.env.local` housekeeping**

Delete the three stale `PAYMONGO_*` lines from `.env.local` (do not commit the file). Leave `XENDIT_*` and `NEXT_PUBLIC_BASE_URL` as they are.

- [ ] **Step 8: Manual QA**

Start the dev server:

```bash
npm run dev
```

Then verify:

1. Sign up a fresh account (the reset wiped accounts). Set its `role` to `admin` with `npx prisma studio` or a one-off script. Create 2–3 document types.
2. As admin, open pickup dates at exactly `today + 7` and `today + 90` in `/admin/appointments`.
3. As the student, submit a request with two documents. Confirm:
   - The reference is `OCC-<year>-0001`.
   - The stepper shows both documents and the total.
   - The appointment step is disabled.
4. Submit a second request; confirm `OCC-<year>-0002`.
5. Pay by cash; the appointment step unlocks and one pickup books for the order. The confirmation shows the reference.
6. Pay online on another request; the success page shows the summary and reference and returns to the stepper. Only one payment row exists.
7. Check the student request list, payments list, dashboard cards, admin request queue, admin payment queue, and admin appointment list for the summary and reference.
8. Search the admin request queue, admin payments queue, and admin appointments list by reference.
9. Admin marks the request Ready; the email lists both documents, shows the reference, and links to `/dashboard/requests/<id>?step=appointment`.
10. Reject an unpaid request, then refund a paid one; each cancels the appointment and clears the link.
11. Cancel and rebook a pickup; the same appointment row is reused.
12. Edit a document type's price after an order exists; the stepper still shows the original `unitPrice` and unchanged `totalPrice`.

- [ ] **Step 9: Push the branch**

```bash
git push origin feat/request-flow
```

Expected: all commits pushed. Open the PR in the browser if `gh` is unavailable.

---

## Execution Notes

Adjustments made while executing the plan, folded into the landed code:

- **Task 3:** added a server-side `MAX_DOCUMENTS = 10` cap with a matching client guard; `P2002` handling now inspects `error.meta.target` so only `submitToken` replays and `referenceNumber` drift are interpreted (other unique violations are rethrown); the drift message is `Could not allocate a request reference. Please contact the registrar.` because the counter increment rolls back with the transaction, so an immediate retry would reuse the same number.
- **Task 4:** `FlowDocument` carries `documentTypeId` so the details list keys on identity rather than a non-unique name; items are ordered by document name for stable presentation; the booked-appointment view keeps the created appointment in state (previously it dereferenced a still-null `flow.appointment` after the first booking); a terminal request no longer offers "Continue to payment"; shipped requirement — Ready must not gate booking.
- **Task 5:** the Next Step column is status-driven: `Scheduled`/`Completed` appointments show the date, `Cancelled` appointments offer Continue (the stepper allows rebooking and reuses the row), `No-show` and terminal requests show "No action needed". The query selects only the payment/appointment fields the table renders.
- **Task 8:** the Ready email/notification links to the stepper so the student can book after pickup is ready.
