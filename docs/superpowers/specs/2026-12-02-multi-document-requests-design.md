# Multi-Document Requests — Design

**Date:** 2026-12-02
**Status:** Approved for planning
**Branch:** `feat/request-flow` (implementation lands before the flow branch merges)
**Related:** `docs/superpowers/specs/2026-11-29-request-payment-appointment-flow-design.md`

## Goal

Let a student request several different documents in one request, with one payment and one pickup appointment, instead of one document type with a copy count.

## Problem

Today a `DocumentRequest` stores exactly one `documentTypeId` plus a `quantity` (1–5). A student who needs a transcript **and** a certificate must submit two requests, pay twice, and book two pickups. The new per-request stepper makes that worse: it is keyed to one request, so a multi-document student juggles several steppers.

## Requirements

1. The new-request form lets a student select **one or more active document types** in a single submission.
2. Each selected document is **one copy**. There is no quantity field and no per-document copy count.
3. The request has **one total price** = sum of the selected document prices at submission time.
4. The request still has **one payment** and **one pickup appointment**.
5. The request still has **one admin-controlled status** (`Pending → Processing → Ready → Completed`), covering all documents in it.
6. The student free-text **notes field is removed** from the request form and schema. (Appointment notes, which record cancellation reasons, remain.)
7. Existing entry points (requests list, payments page, payment success page, appointment chooser) continue to lead into the stepper.
8. Payment channel caps are **unchanged**. No new over-cap UI, warnings, or cash-only modes. The existing `CHANNEL_MAX_AMOUNT` check in `startOnlinePayment` stays the only guard.
9. Every request gets a **human-readable pickup reference** in the form `OCC-YYYY-NNNN`, shown to the student and searchable by staff.

## Non-Goals

- Per-document status or partial-ready handling.
- Per-document payments or split payments.
- Multiple appointments per request; splitting an order across pickup dates.
- QR codes or printable pickup slips. The reference number is the only new pickup artifact.
- Changing Xendit channels, caps, webhooks, or session lifetime.
- Reworking the appointment rules, booking window, or availability calendar.
- Editing an already-submitted request's documents.

## Data Model

### `DocumentRequest`

Remove `documentTypeId`, `quantity`, and `notes`. Keep `totalPrice` as the stored sum of line prices.

```prisma
model DocumentRequest {
  id               String       @id @default(cuid())
  userId           String
  user             User         @relation(fields: [userId], references: [id], onDelete: Cascade)
  referenceNumber  String       @unique
  totalPrice       Int
  status           String       @default("Pending")
  declineReason    String?
  submitToken      String?      @unique

  createdAt        DateTime     @default(now())
  updatedAt        DateTime     @updatedAt

  items            DocumentRequestItem[]
  paymentId        String?      @unique
  payment          Payment?
  appointmentId    String?      @unique
  appointment      Appointment?

  @@index([userId])
  @@map("documentRequest")
}
```

### `DocumentRequestItem` (new)

```prisma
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
```

- `unitPrice` is a **snapshot** taken when the request is created. Later edits to `DocumentType.price` must not rewrite past orders.
- The unique constraint prevents the same document appearing twice in one request; the form and server both dedupe.
- `DocumentType.requests` is replaced by `requestItems DocumentRequestItem[]`.

### Why an item table instead of JSON

The app renders, filters, and emails document names in many places. A relation keeps the type name and price joins straightforward and lets the admin detail dialog list lines without parsing JSON. A JSON blob would push formatting into every consumer.

## Pickup Reference Number

Every request gets a stable, human-readable reference the student can show at the counter.

### Format

`OCC-{year}-{sequence}`, zero-padded to four digits:

- `OCC-2026-0001`, `OCC-2026-0042`
- The sequence resets each year, so the year prefix and sequence always agree.
- Past 9999 the pad grows naturally (`OCC-2026-10000`); no truncation.

### Storage and generation

```prisma
model RequestReferenceCounter {
  year       Int @id
  lastNumber Int

  @@map("requestReferenceCounter")
}
```

Generation runs inside the same `$transaction` as the request insert:

1. `year = new Date().getFullYear()` — server-local year, consistent with the booking rules' timezone assumption.
2. Increment the counter atomically with a single statement:
   ```ts
   const [counter] = await tx.$queryRaw<{ lastNumber: number }[]>`
     INSERT INTO "requestReferenceCounter" ("year", "lastNumber")
     VALUES (${year}, 1)
     ON CONFLICT ("year") DO UPDATE
     SET "lastNumber" = "requestReferenceCounter"."lastNumber" + 1
     RETURNING "lastNumber"
   `;
   ```
   Raw SQL is used instead of `upsert` because two concurrent first requests of a year would both attempt the create branch; `ON CONFLICT` handles that race.
3. `referenceNumber = formatRequestReference(year, counter.lastNumber)`.
4. Create the request with that string.

Because the counter increment shares the transaction, a failed insert (including the `submitToken` `P2002` replay path) rolls the number back, so the visible sequence stays gap-free for failures.

The counter row is locked for the remainder of each request-creation transaction, so concurrent submissions serialize briefly. That is acceptable at this volume and is why the increment must stay inside the transaction and must not be moved to a separate pre-step.

### Why not `autoincrement()`

A global autoincrement would not reset in January: the first request of 2027 would read `OCC-2027-0150`. A per-year counter keeps the displayed number meaningful and is a single atomic upsert.

### Display

- **Stepper:** the header shows the reference instead of the truncated request id; the Details step has a "Reference" row.
- **Requests list:** new Reference column.
- **Student appointments page:** each appointment card shows the reference; the appointment chooser also shows it.
- **Appointment booked view:** show the reference next to the date/session.
- **Payment success page:** show the reference under the amount.
- **Admin requests queue and detail:** show the reference; the queue search matches it.
- **Admin payments queue and detail:** show the request reference; the queue search matches it in addition to the payment reference.
- **Admin appointments list and detail:** show the request reference; the list search matches it.
- **No QR code** in this change; the reference is the pickup artifact.

## Student Flow

### New request form (`requests/new/NewRequestForm.tsx`)

- Replace the single document picker + quantity stepper + notes textarea with a **multi-select list of active document cards**.
- Each card shows name, description, price, and a checkbox. Selected cards get the existing primary border treatment.
- A summary area shows the selected document names and the running total.
- Submit is disabled until at least one document is selected; no upper limit is introduced.
- The submit payload sends **one `documentTypeId` entry per selected document** (`formData.append` in a loop, read with `getAll`).
- `submitToken` handling is unchanged: generated once per form instance, cleared after a successful response.

### Server action (`requests/actions.ts` → `createDocumentRequest`)

1. Require a session.
2. Read `documentTypeId` values with `formData.getAll("documentTypeId")`, coerce to strings, drop empties, and dedupe preserving order.
3. Reject an empty selection with `Select at least one document`.
4. Load the matching document types where `isActive = true`. If the loaded count differs from the requested count, fail with `One or more selected documents are no longer available`.
5. Compute `totalPrice` from the **database** prices, never from client input.
6. In one transaction: increment the year's reference counter, create the request with the formatted `referenceNumber` (no `documentTypeId`/`quantity`/`notes`), create the items with `unitPrice`, create the `Pending` payment for `totalPrice`, backfill the payment's `referenceNumber` with its id, and record the `CREATED` payment event.
7. After commit, send the request-received email (list of document names, total, reference).
8. Keep the `P2002` recovery: a replayed `submitToken` returns the request id the first attempt created. The counter increment rolls back with the failed transaction.

Validation errors surface through the existing toast path in `NewRequestForm`.

### Stepper (`requests/[id]/*`)

- `flow-types.ts`:
  - `request` gains `documents: { name: string; unitPrice: number }[]` and `referenceNumber: string`.
  - Remove `quantity` and `notes`; keep `totalPrice`, status, createdAt.
  - `request.documentSummary: string` is the compact label computed with `summarizeDocuments()` (helper below); it is a view field, not a database column.
- `flow-data.ts`: select `referenceNumber`; include `items: { select: { unitPrice: true, documentType: { select: { name: true } } } }` and map `documents` to `{ name, unitPrice }` from the **item's snapshotted `unitPrice`**. Use the request's stored `totalPrice` for the total; never re-derive it from `documentType.price`, which may have changed since the order was placed.
- `RequestFlow.tsx` header subtitle uses the summary and shows the reference in place of the truncated id; total is unchanged.
- `DetailsStep.tsx` renders a list of documents with each line's `unitPrice`, a Reference row, then the total and requested date. Quantity and Notes rows disappear.
- `PaymentStep.tsx`/`AppointmentStep.tsx` use the summary in their copy and confirmation text.
- Gating, deep-link clamping, cash selection, open-date loading, and rebooking are unchanged.

### Requests list (`requests/RequestsList.tsx`)

- Add a Reference column (`OCC-2026-0042`) near the document summary.
- Replace the Document cell content with a document summary (up to two names, then "+N more").
- Remove the Quantity column and the notes line under the document name.
- Keep Total Price, Status, Date, Payment, and the Next Step CTA.

### Payments

- `startOnlinePayment` description becomes the document summary (e.g. `"Transcript of Records + 1 more"`).
- Student payments list/detail and admin payments list/detail use the summary; list rows may show the item count.
- The payment success page copy (`₱{amount} for {documentName}`) uses the summary too, and shows the request reference.
- Amounts and transitions are unchanged.

### Student-side consumers

These files read `documentType`/`quantity` from a request today and must switch to `items` + the summary helper:

- `src/app/(student)/dashboard/requests/page.tsx` and `RequestsList.tsx`
- `src/app/(student)/dashboard/requests/[id]/flow-data.ts`, `flow-types.ts`, `RequestFlow.tsx`, `DetailsStep.tsx`, `PaymentStep.tsx`, `AppointmentStep.tsx`
- `src/app/(student)/dashboard/actions.ts` (dashboard activity items) and `dashboard/page.tsx`
- `src/app/(student)/dashboard/appointments/actions.ts`, `AppointmentsList.tsx`, `new/EligibleRequestChooser.tsx`
- `src/app/(student)/dashboard/payments/actions.ts`, `page.tsx`, `PaymentsList.tsx`
- `src/app/(student)/dashboard/payments/success/page.tsx`
- `src/components/dashboard/activity-feed.tsx` and `components/dashboard/upcoming-appointment.tsx`

## Admin

- `admin/requests/actions.ts`: replace `documentType` selects with `items` + `documentType`; select `referenceNumber`; derive the summary for notifications and status emails.
- `updateRequestStatus` / `rejectRequest` messages say e.g. `Your request for Transcript of Records + 1 more is ready for pickup.` The reference appears in the status email details and the request-received email, not in the short in-app notification body.
- `RequestsManager.tsx` and `RequestDetailDialog.tsx`:
  - Table shows the reference and the summary; Quantity column and notes disappear.
  - Search matches the reference in addition to student name/number.
  - Detail dialog lists every document with its unit price and the total, and shows the reference.
- `admin/activity.ts`, `admin/actions.ts`, and `admin/page.tsx` use the summary wherever they currently read `documentType.name`.
- Admin payments queue/detail use the summary and the request reference; the queue search matches `documentRequest.referenceNumber` as well as the existing payment reference.
- Admin appointments list/detail use the summary and the request reference; the list search matches the reference in addition to student name/number.
- Appointment admin list/detail and payment admin detail use the summary; the appointment detail lists the documents for the order and shows the request reference.

## Emails and Notifications

Reuse `src/lib/email.ts` and `src/components/emails/*`; do not add a second sender.

- `DocumentRequestEmailInput` drops `documentName` and `quantity`; gains `documentNames: string[]` and `referenceNumber: string`.
- `document-request-status.tsx` renders the names as a list (or "N documents"), pluralizes the intro, and shows the reference in its details.
- Subjects become count-aware, e.g.:
  - one document: `Your Transcript of Records is ready for pickup`
  - several: `Your 2 documents are ready for pickup`
- The Ready email action link changes from the old chooser URL to the stepper: `/dashboard/requests/{requestId}?step=appointment`.
- Payment paid/failed notifications and emails use the summary (`for Transcript of Records + 1 more`).
- Appointment booked/rescheduled/cancelled emails and notifications use the summary plus the request reference, so the student has it when they arrive.
- Request-received email lists every document, the total, and the reference.

## Shared Helper

New pure module `src/lib/request-documents.ts`:

```ts
export function summarizeDocuments(names: string[], max = 2): string;
export function documentCountLabel(count: number): string; // "1 document" | "3 documents"
```

Rules:

- `summarizeDocuments([])` → `"No documents"`.
- One name → the name.
- More than `max` → first `max` names joined with `", "`, then `" + N more"`.
- Default `max = 2` for table cells; callers can pass `1` for tighter spots.
- Used by student/admin lists, activity feeds, dashboards, appointment cards, flow data, payments, and email message bodies.

Unit tests cover zero, one, exactly `max`, over `max`, and custom `max`.

New pure module `src/lib/request-reference.ts`:

```ts
export function formatRequestReference(year: number, sequence: number): string;
```

`formatRequestReference(2026, 42)` → `"OCC-2026-0042"`; the sequence is padded to four digits and longer values are not truncated.

## Error Handling

| Case | Behaviour |
|---|---|
| No document selected | Server error `Select at least one document`; form also disables submit |
| Unknown or inactive document | `One or more selected documents are no longer available` |
| Duplicate ids in payload | Deduped server-side; unique index is the backstop |
| Replayed `submitToken` | Return the existing request id (unchanged) |
| More than 10 distinct documents | Server error `You can request up to 10 documents at once`; the form refuses an 11th selection |
| Reference counter drift (`P2002` on `referenceNumber`) | `Could not allocate a request reference. Please contact the registrar.` logged with `console.error`; no Prisma internals leak and no false promise that a retry will work (the counter increment rolls back with the transaction, so the counter must be repaired manually) |
| Unexpected `P2002` (item, payment, id) | Rethrown unchanged; only `submitToken` and `referenceNumber` targets are interpreted |
| Payment amount over channel cap | Existing `startOnlinePayment` error; no new UI |

## Migration and Database Reset

The database currently has 0 requests, 0 payments, and 0 appointments, so no backfill is needed.

1. **Reset (user-approved, before implementation):** run `npx prisma db push --force-reset` against the current schema. This wipes all users, profiles, and Better Auth accounts; the next sign-up starts fresh.
2. Add migration SQL `prisma/migrations/20261202090000_multi_document_requests/migration.sql` documenting the new item table, the per-year counter table, the `referenceNumber` column and unique index, and the dropped columns.
3. After the schema edit, run `npx prisma db push` then `npx prisma generate`. Do **not** run `prisma migrate dev` (this database is managed with `db push`).
4. Post-reset bootstrap for QA: sign up one account, set its `role` to `admin` (Prisma Studio or a one-off script), create document types, then open pickup dates.

## Testing

Unit tests:

- `src/lib/request-documents.test.ts` — summary and count label.
- `src/lib/request-reference.test.ts` — padding, year formatting, values beyond 9999.
- `src/app/(student)/dashboard/requests/actions.test.ts` (new) — empty selection, dedupe, inactive/missing document, total from DB prices, reference formatting, counter increment, replay recovery.
- Update existing fixtures in `admin/requests/actions.test.ts`, `admin/activity.test.ts`, `lib/payments.test.ts`, and `lib/email.test.ts`.

Verification:

- `npm test`
- `npx tsc --noEmit`
- `npm run lint`
- `npm run build`

Manual QA after reset:

1. Create 2–3 document types and open dates at `today + 7` and `today + 90`.
2. Submit one request containing two document types; confirm it gets `OCC-<year>-0001`, the stepper shows both documents, the reference, the total, and step 3 disabled. Submit a second request and confirm it gets `-0002`.
3. Pay by cash; confirm step 3 unlocks and one pickup books for the order.
4. Pay online; confirm the success page returns to the stepper and only one payment row exists.
5. Request list, payment list, admin request queue, admin payment queue, and appointment cards show the summary; the student and admin request views show the reference and admin search finds it.
6. Admin marks the request Ready; the status email lists both documents, shows the reference, and links to the stepper.
7. Reject an unpaid request, then separately refund a paid one; confirm each cancels the appointment and clears the link.
8. Cancel and rebook a pickup; confirm the same appointment row is reused and the confirmation shows the reference.
9. Edit a document type's price after an order exists; confirm the stepper still shows the original line `unitPrice` and the unchanged `totalPrice`.

## Risks

- **Wide surface area.** About 35 source files reference `documentType`; roughly a dozen are unaffected document-type admin pages. The request-facing set is enumerated under "Student-side consumers" and "Admin". TypeScript catches most of it, but list/dashboard/email copy must be checked manually.
- **Notes removal is destructive at the product level.** No student free-text field remains; the schema column is dropped. Approved explicitly.
- **One status for mixed documents.** An order is only Ready when all its documents are ready. Approved; per-item status is out of scope.
- **Reset wipes accounts.** Users must re-register; the seed creates profiles but not credential accounts, so seeded users cannot log in without signing up.
- **Summary truncation.** Tables show at most two names; full lists appear in details, emails, and the stepper. Keep the helper centralised so this stays consistent.
- **Reference year boundary.** The year comes from the server clock, so a request created just after midnight on January 1 in another timezone could carry the previous year's prefix. This matches the app's existing server-local timezone assumption. Verify `TZ` on the host during QA.
- **Counter growth.** `Int` is more than sufficient (2.1B/year); the display pads to four digits but does not cap at 9999.
- **Email links.** The Ready email must point at the new stepper; leaving the old chooser URL would still work but adds a click.
