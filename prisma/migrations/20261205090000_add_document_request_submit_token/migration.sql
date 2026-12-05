ALTER TABLE "documentRequest" ADD COLUMN IF NOT EXISTS "submitToken" TEXT;

CREATE UNIQUE INDEX IF NOT EXISTS "documentRequest_submitToken_key"
    ON "documentRequest" ("submitToken");
