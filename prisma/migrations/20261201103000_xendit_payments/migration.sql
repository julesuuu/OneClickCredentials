-- Renames keep existing PayMongo identifiers readable on historical rows.
ALTER TABLE "payment" RENAME COLUMN "checkoutSessionId" TO "providerCheckoutId";
ALTER TABLE "payment" RENAME COLUMN "paymongoPaymentId" TO "providerPaymentId";
ALTER TABLE "payment" DROP COLUMN "paymentIntentId";
ALTER TABLE "payment" ADD COLUMN "provider" TEXT;
ALTER TABLE "payment" ADD COLUMN "channel" TEXT;

-- Mark legacy rows with the provider that issued their session.
UPDATE "payment" SET "provider" = 'paymongo'
WHERE "providerCheckoutId" LIKE 'cs\_%' ESCAPE '\';

-- PayMongo sessions are no longer payable through the app.
UPDATE "payment"
SET "status" = 'Failed',
    "failureReason" = 'Payment provider changed — please try again'
WHERE "status" = 'Pending'
  AND "providerCheckoutId" IS NOT NULL;

-- Cash was previously inferred from `method`; make it explicit.
UPDATE "payment" SET "channel" = 'CASH'
WHERE "method" = 'Cash' AND "providerCheckoutId" IS NULL;
