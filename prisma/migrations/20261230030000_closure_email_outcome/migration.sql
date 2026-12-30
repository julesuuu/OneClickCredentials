-- NULL for older events and cancellations that did not use batch email.
ALTER TABLE "appointmentCancellation" ADD COLUMN "closureEmail" TEXT;
