BEGIN;

ALTER TABLE "documentRequest" ADD COLUMN "revision" INTEGER NOT NULL DEFAULT 0;
ALTER TABLE "payment"
    ADD COLUMN "cashConfirmed" BOOLEAN NOT NULL DEFAULT false,
    ADD COLUMN "currentAttemptId" TEXT;

CREATE TYPE "CheckoutAttemptState" AS ENUM (
    'STARTING', 'ACTIVE', 'UNKNOWN', 'INACTIVE', 'COMPLETED'
);

CREATE TABLE "checkoutAttempt" (
    "id" TEXT PRIMARY KEY,
    "paymentId" TEXT NOT NULL REFERENCES "payment"("id") ON DELETE CASCADE ON UPDATE CASCADE,
    "revision" INTEGER NOT NULL,
    "channel" TEXT NOT NULL,
    "amount" INTEGER NOT NULL,
    "state" "CheckoutAttemptState" NOT NULL,
    "providerSessionId" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL
);

CREATE UNIQUE INDEX "checkoutAttempt_providerSessionId_key"
    ON "checkoutAttempt"("providerSessionId");
CREATE UNIQUE INDEX "checkoutAttempt_paymentId_id_key" ON "checkoutAttempt"("paymentId", "id");
CREATE UNIQUE INDEX "payment_id_currentAttemptId_key" ON "payment"("id", "currentAttemptId");

-- The payment method defaults to Cash, even before a student makes a choice.
UPDATE "payment" p SET "cashConfirmed" = true
WHERE p."channel" = 'CASH' OR EXISTS (
    SELECT 1 FROM "paymentEvent" e
    WHERE e."paymentId" = p."id" AND e."type" = 'METHOD_SELECTED'
      AND (e."metadata"->>'channel' = 'CASH' OR e."metadata"->>'method' = 'Cash')
);

-- Prefer the original checkout snapshot over later callbacks or payment fields.
-- Deduplicate within a payment; conflicting owners must fail the unique index.
-- Classify by payment state, not uniformly UNKNOWN: the current session
-- (providerSessionId = providerCheckoutId) is COMPLETED for Paid payments,
-- INACTIVE for Failed/Cancelled/Refunded or channel CASH payments (legacy
-- cash switches retained providerCheckoutId, and a permanently UNKNOWN cash
-- attempt would block staff cash mark-paid and student cancellation), and
-- UNKNOWN only for still-Pending online payments. Historical (non-current)
-- sessions are superseded and imported INACTIVE.
WITH sessions AS (
    SELECT e."paymentId",
           COALESCE(e."metadata"->>'paymentSessionId', e."metadata"->>'checkoutSessionId',
                    e."metadata"->>'sessionId') AS session_id,
           e."metadata"->>'channel' AS channel, e."amount", e."createdAt",
           CASE WHEN e."type" = 'CHECKOUT_STARTED' THEN 0 ELSE 1 END AS priority
    FROM "paymentEvent" e
    UNION ALL
    SELECT "id", "providerCheckoutId", NULL, "amount", "createdAt", 2
    FROM "payment"
)
INSERT INTO "checkoutAttempt" (
    "id", "paymentId", "revision", "channel", "amount", "state",
    "providerSessionId", "createdAt", "updatedAt"
)
SELECT DISTINCT ON (s."paymentId", s.session_id)
    'legacy:' || s.session_id, s."paymentId", 0,
    COALESCE(s.channel, CASE WHEN s.session_id = p."providerCheckoutId"
                            THEN NULLIF(p."channel", 'CASH') END, 'UNKNOWN'),
    COALESCE(s."amount", p."amount"),
    (CASE
        WHEN s.session_id IS DISTINCT FROM p."providerCheckoutId" THEN 'INACTIVE'
        WHEN p."status" = 'Paid' THEN 'COMPLETED'
        WHEN p."status" IN ('Failed', 'Cancelled', 'Refunded')
          OR p."channel" = 'CASH' THEN 'INACTIVE'
        ELSE 'UNKNOWN'
    END)::"CheckoutAttemptState",
    s.session_id, s."createdAt", CURRENT_TIMESTAMP
FROM sessions s JOIN "payment" p ON p."id" = s."paymentId"
WHERE NULLIF(s.session_id, '') IS NOT NULL
ORDER BY s."paymentId", s.session_id, s.priority, s."createdAt";

UPDATE "payment" p SET "currentAttemptId" = a."id"
FROM "checkoutAttempt" a
WHERE a."paymentId" = p."id" AND a."providerSessionId" = p."providerCheckoutId";

-- A payment can only point at its own attempt.
ALTER TABLE "payment" ADD CONSTRAINT "payment_id_currentAttemptId_fkey"
    FOREIGN KEY ("id", "currentAttemptId") REFERENCES "checkoutAttempt"("paymentId", "id")
    ON DELETE NO ACTION ON UPDATE NO ACTION;

COMMIT;
