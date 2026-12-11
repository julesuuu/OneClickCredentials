-- Immutable staff-attribution snapshot for impersonated document requests.
-- Nullable plain columns with no foreign key: existing rows stay null (no
-- past attribution is invented) and attribution survives actor deletion.
ALTER TABLE "documentRequest"
    ADD COLUMN "submittedByStaffId" TEXT,
    ADD COLUMN "submittedByStaffName" TEXT,
    ADD COLUMN "submittedByStaffRole" TEXT;
