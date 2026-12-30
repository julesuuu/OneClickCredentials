BEGIN;
ALTER TABLE "payment" ADD COLUMN "reviewRequired" BOOLEAN NOT NULL DEFAULT false;

-- No previous resolution event exists. Preserve the financial status and history.
UPDATE "payment" p SET "reviewRequired" = true
WHERE EXISTS (
  SELECT 1 FROM "paymentEvent" e WHERE e."paymentId" = p.id
    AND e.type IN ('CHECKOUT_REVIEW', 'AMOUNT_MISMATCH')
);

ALTER TABLE "documentRequest" DROP CONSTRAINT "documentRequest_userId_fkey",
  ADD CONSTRAINT "documentRequest_userId_fkey" FOREIGN KEY ("userId")
  REFERENCES "user"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "upload" DROP CONSTRAINT "upload_studentProfileId_fkey",
  ADD CONSTRAINT "upload_studentProfileId_fkey" FOREIGN KEY ("studentProfileId")
  REFERENCES "studentProfile"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
COMMIT;
