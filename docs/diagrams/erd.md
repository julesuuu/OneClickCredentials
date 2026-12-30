# OneClickCredentials — Entity Relationship Diagram

Source of truth: `prisma/schema.prisma` (19 models + 2 enums). Types below are
Prisma types verbatim, not Postgres physical types. A DB-introspection export
(e.g. the downloaded `erd.svg`) will differ in places — see
"Differences from a DB-introspection export" below.

```mermaid
erDiagram
    %% ──────────────────────────────────────────────
    %% AUTH / BETTER-AUTH TABLES
    %% ──────────────────────────────────────────────
    User {
        String id PK
        String name
        String email UK
        Boolean emailVerified "default false"
        String image "optional"
        DateTime createdAt "default now()"
        DateTime updatedAt
        String role "optional"
        Boolean banned "optional default false"
        String banReason "optional"
        DateTime banExpires "optional"
        Boolean twoFactorEnabled "optional default false"
    }

    Session {
        String id PK
        DateTime expiresAt
        String token UK
        DateTime createdAt "default now()"
        DateTime updatedAt
        String ipAddress "optional"
        String userAgent "optional"
        String userId FK
        String impersonatedBy "optional plain column no FK"
    }

    Account {
        String id PK
        String accountId
        String providerId
        String userId FK
        String accessToken "optional"
        String refreshToken "optional"
        String idToken "optional"
        DateTime accessTokenExpiresAt "optional"
        DateTime refreshTokenExpiresAt "optional"
        String scope "optional"
        String password "optional"
        DateTime createdAt "default now()"
        DateTime updatedAt
    }

    Verification {
        String id PK
        String identifier
        String value
        DateTime expiresAt
        DateTime createdAt "default now()"
        DateTime updatedAt
    }

    TwoFactor {
        String id PK
        String secret
        String backupCodes
        String userId FK
        Boolean verified "optional default true"
        Int failedVerificationCount "optional default 0"
        DateTime lockedUntil "optional"
    }

    RateLimit {
        String id PK
        String key UK
        Int count
        BigInt lastRequest
    }

    %% ──────────────────────────────────────────────
    %% STUDENT
    %% ──────────────────────────────────────────────
    StudentProfile {
        String id PK
        String userId FK "unique 1:1"
        String fullName
        String firstName "optional"
        String middleName "optional"
        String lastName "optional"
        String nickname "optional"
        String citizenship "optional"
        String civilStatus "optional"
        String address "optional"
        String contactEmail "optional"
        String gender
        DateTime birthDate
        String phoneNumber
        String lrn UK "optional"
        String studentNumber
        String course
        String yearLevel
        Boolean isProfileComplete "default false"
        Boolean isVerified "default false"
        String declineReason "optional"
        DateTime createdAt "default now()"
        DateTime updatedAt
    }

    Upload {
        String id PK
        String name
        String url
        String fileKey "optional"
        String fileType
        Int fileSize
        String category "default other"
        DateTime createdAt "default now()"
        String studentProfileId FK "optional"
    }

    Notification {
        String id PK
        String studentProfileId FK
        String title
        String message
        String type
        Boolean isRead "default false"
        String relatedEntityId "optional plain column no FK"
        String relatedEntityType "optional"
        DateTime createdAt "default now()"
        DateTime updatedAt
    }

    %% ──────────────────────────────────────────────
    %% DOCUMENT REQUESTS
    %% ──────────────────────────────────────────────
    DocumentType {
        String id PK
        String name
        String description "optional"
        Int price
        Boolean isActive "default true"
        DateTime createdAt "default now()"
        DateTime updatedAt
    }

    DocumentRequest {
        String id PK
        String userId FK
        String referenceNumber UK
        Int totalPrice
        Int revision "default 0"
        String status "default Pending"
        String declineReason "optional"
        String submitToken UK "optional"
        String submittedByStaffId "optional snapshot no FK"
        String submittedByStaffName "optional"
        String submittedByStaffRole "optional"
        DateTime createdAt "default now()"
        DateTime updatedAt
        String paymentId UK "optional plain column not FK"
        String appointmentId UK "optional plain column not FK"
    }

    DocumentRequestItem {
        String id PK
        String documentRequestId FK "unique pair with documentTypeId"
        String documentTypeId FK "unique pair with documentRequestId"
        Int unitPrice
    }

    RequestReferenceCounter {
        Int year PK
        Int lastNumber
    }

    %% ──────────────────────────────────────────────
    %% PAYMENTS
    %% ──────────────────────────────────────────────
    Payment {
        String id PK
        String documentRequestId FK "unique 1:1"
        String method "default Cash"
        Boolean cashConfirmed "default false"
        Boolean reviewRequired "default false"
        String currentAttemptId FK "optional compound FK"
        String referenceNumber "optional"
        Int amount
        String status "default Pending"
        String provider "optional"
        String channel "optional"
        String providerCheckoutId UK "optional"
        String providerPaymentId UK "optional"
        String paymentMethodType "optional"
        DateTime paidAt "optional"
        String failureReason "optional"
        DateTime createdAt "default now()"
        DateTime updatedAt
    }

    CheckoutAttempt {
        String id PK
        String paymentId FK "unique pair with id"
        Int revision
        String channel
        Int amount
        CheckoutAttemptState state
        String providerSessionId UK "optional"
        DateTime createdAt "default now()"
        DateTime updatedAt
    }

    PaymentEvent {
        String id PK
        String paymentId FK
        String type
        String fromStatus "optional"
        String toStatus "optional"
        Int amount "optional"
        String actorType
        String actorUserId "optional plain column no FK"
        String actorName "optional"
        String source
        String message "optional"
        Json metadata "optional"
        String externalEventId UK "optional"
        DateTime createdAt "default now()"
    }

    %% ──────────────────────────────────────────────
    %% APPOINTMENTS
    %% ──────────────────────────────────────────────
    Appointment {
        String id PK
        String documentRequestId FK "unique 1:1"
        DateTime date "@db.Date date only"
        String timeSlot
        String status "default Scheduled"
        String notes "optional"
        DateTime createdAt "default now()"
        DateTime updatedAt
        DateTime cancellationHistorySince "legacy tracking cutoff"
    }

    AppointmentCancellation {
        Int id PK
        String appointmentId FK
        String documentRequestId
        DateTime date "@db.Date original pickup"
        String timeSlot
        DateTime cancelledAt
        AppointmentCancellationSource source
        String closureEmail "optional submission result"
        String reason "optional"
        String actorUserId
        String effectiveUserId "only during impersonation"
        String actorRole
        String actorName
    }

    AppointmentDate {
        String id PK
        DateTime date UK "@db.Date date only"
        Boolean isOpen "default true"
        DateTime createdAt "default now()"
        DateTime updatedAt
    }

    %% ──────────────────────────────────────────────
    %% RELATIONSHIPS — AUTH
    %% ──────────────────────────────────────────────
    User ||--o{ Session : "has"
    User ||--o{ Account : "has"
    User ||--o{ TwoFactor : "has"

    %% ──────────────────────────────────────────────
    %% RELATIONSHIPS — CORE
    %% ──────────────────────────────────────────────
    User ||--|| StudentProfile : "has"
    User ||--o{ DocumentRequest : "makes"
    StudentProfile ||--o{ Upload : "has files"
    StudentProfile ||--o{ Notification : "receives"
    DocumentRequest ||--o{ DocumentRequestItem : "contains"
    DocumentType ||--o{ DocumentRequestItem : "is itemised as"
    DocumentRequest ||--o| Payment : "has optional"
    DocumentRequest ||--o| Appointment : "has optional"
    Appointment ||--o{ AppointmentCancellation : "has history"
    Payment ||--o{ CheckoutAttempt : "has attempts"
    Payment ||--o| CheckoutAttempt : "current attempt"
    Payment ||--o{ PaymentEvent : "has events"
```

## Relationship summary

```
User (1) ──── (1) StudentProfile          StudentProfile.userId @unique
User (1) ──── (N) Session, Account, TwoFactor, DocumentRequest

StudentProfile (1) ──── (N) Upload        Upload.studentProfileId nullable
StudentProfile (1) ──── (N) Notification

DocumentRequest (1) ──── (N) DocumentRequestItem
DocumentType    (1) ──── (N) DocumentRequestItem
    @@unique([documentRequestId, documentTypeId]) — one row per type per request

DocumentRequest (1) ──── (0..1) Payment   Payment.documentRequestId @unique
DocumentRequest (1) ──── (0..1) Appointment
                                      Appointment.documentRequestId @unique

Payment (1) ──── (N) CheckoutAttempt      CheckoutAttempt.paymentId
Payment (1) ──── (0..1) CheckoutAttempt   current attempt, see note below
Payment (1) ──── (N) PaymentEvent

No relations: Verification, RateLimit, RequestReferenceCounter, AppointmentDate
```

## Key design notes

- **`DocumentRequest.paymentId` / `appointmentId` are not FKs.** They are plain
  nullable `@unique` columns on `documentRequest`. The actual FKs live on the
  other side: `Payment.documentRequestId` and `Appointment.documentRequestId`,
  both `@unique` (hence the 1:1 relations above).
- **Current checkout attempt is a compound FK.** `Payment.currentAttemptId`
  together with `Payment.id` references `CheckoutAttempt.(paymentId, id)`,
  backed by `@@unique([id, currentAttemptId])` on `Payment` and
  `@@unique([paymentId, id])` on `CheckoutAttempt`, with
  `ON DELETE/UPDATE NO ACTION` for this pair.
- **Items, not a direct type on the request.** `DocumentRequest` has no
  `documentTypeId`/`quantity`; `DocumentRequestItem.unitPrice` is a price
  snapshot taken at request time.
- **Money is `Int`** (`price`, `totalPrice`, `amount`, `unitPrice`) — no decimal
  column. Unit interpretation is application-level.
- **Statuses are plain `String`s** with defaults (`Pending`, `Scheduled`, …),
  not DB enums/constraints — lifecycles are enforced in application code. The
  one real enum is `CheckoutAttemptState`
  (`STARTING | ACTIVE | UNKNOWN | INACTIVE | COMPLETED`), used only by
  `CheckoutAttempt.state`.
- **Snapshot / no-FK columns by design:** `DocumentRequest.submittedByStaff*`
  (impersonation attribution survives actor deletion), `Session.impersonatedBy`,
  `PaymentEvent.actorUserId`, and `Notification.relatedEntityId/Type`
  (polymorphic pointer, no FK).
- **Account retention:** a linked request prevents user deletion. A linked
  upload prevents profile deletion, including deletion through the account.
- **`Upload` belongs only to `StudentProfile`** (nullable). There is no
  `Upload.paymentId` — receipt uploads were retired
  (`20261223000000_remove_payment_uploads`).
- **App-generated string IDs:** most `@id String` fields (auth tables have no
  `@default`; `StudentProfile`, `DocumentType`, `DocumentRequest`, `Payment`,
  `CheckoutAttempt`, `PaymentEvent`, `Notification`, `Appointment`,
  `AppointmentDate`, `Upload` use `@default(cuid())`).
  Exceptions: `RequestReferenceCounter.year Int @id`, `RateLimit.lastRequest
  BigInt`.
- **`@db.Date` only where shown:** `Appointment.date`, `AppointmentCancellation.date` and
  `AppointmentDate.date`. Every other `DateTime` is a full timestamp.
  `TwoFactor` has no timestamp columns.

## Differences from a DB-introspection export

A live-DB export (such as the downloaded `erd.svg`, 72 MB React-Flow SVG) is
useful for layout, but it is not the schema:

- It includes `_prisma_migrations` — a Prisma bookkeeping table, not a model.
- It renders Postgres physical types (`timestamp(3) without time zone`,
  `text`, `jsonb`, `character varying(36)`, …) instead of Prisma types
  (`DateTime`, `String`, `Json`, …).
- It collapses `CheckoutAttempt.state` to `text`; the schema and migration
  define the `CheckoutAttemptState` enum.
- Key/constraint badges there reflect DB indexes/FKs only, so plain unique
  columns that are not FKs (e.g. `DocumentRequest.paymentId`) and the compound
  `currentAttemptId` FK are easy to misread. This file follows the schema.
