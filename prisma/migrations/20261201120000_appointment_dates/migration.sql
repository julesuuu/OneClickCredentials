-- Pickup dates an admin has opened for booking.
CREATE TABLE "appointmentDate" (
    "id" TEXT NOT NULL,
    "date" TIMESTAMP(3) NOT NULL,
    "isOpen" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    CONSTRAINT "appointmentDate_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "appointmentDate_date_key" ON "appointmentDate"("date");

-- Existing bookings never set the reverse link, so the stepper and the requests
-- list would misreport them as unbooked.
UPDATE "documentRequest" dr
SET "appointmentId" = a."id"
FROM "appointment" a
WHERE a."documentRequestId" = dr."id"
  AND dr."appointmentId" IS NULL;
