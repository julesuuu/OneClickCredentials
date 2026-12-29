BEGIN;

CREATE TYPE "AppointmentCancellationSource" AS ENUM (
  'STUDENT', 'REGISTRAR', 'DATE_CLOSURE', 'REQUEST_REJECTION', 'PAYMENT_REFUND'
);

CREATE TABLE "appointmentCancellation" (
    "id" SERIAL PRIMARY KEY,
    "appointmentId" TEXT NOT NULL REFERENCES "appointment"("id") ON DELETE CASCADE ON UPDATE CASCADE,
    "documentRequestId" TEXT NOT NULL,
    "date" DATE NOT NULL,
    "timeSlot" TEXT NOT NULL,
    "cancelledAt" TIMESTAMPTZ(3) NOT NULL DEFAULT statement_timestamp(),
    "source" "AppointmentCancellationSource" NOT NULL,
    "reason" TEXT,
    "actorUserId" TEXT NOT NULL,
    "actorRole" TEXT NOT NULL,
    "actorName" TEXT NOT NULL
);

CREATE INDEX "appointmentCancellation_appointmentId_cancelledAt_id_idx"
    ON "appointmentCancellation"("appointmentId", "cancelledAt", "id");
CREATE INDEX "appointmentCancellation_date_timeSlot_idx"
    ON "appointmentCancellation"("date", "timeSlot");

-- Mark existing rows at migration time. New bookings have a complete history.
-- Previous dates, actors and cancellations cannot be recovered from mutable notes.
ALTER TABLE "appointment"
    ADD COLUMN "cancellationHistorySince" TIMESTAMPTZ(3) DEFAULT CURRENT_TIMESTAMP;
ALTER TABLE "appointment" ALTER COLUMN "cancellationHistorySince" DROP DEFAULT;

COMMIT;
