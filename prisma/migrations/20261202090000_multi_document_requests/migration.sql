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
