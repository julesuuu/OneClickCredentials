ALTER TABLE "studentProfile"
  ADD COLUMN "firstName" TEXT,
  ADD COLUMN "middleName" TEXT,
  ADD COLUMN "lastName" TEXT,
  ADD COLUMN "nickname" TEXT,
  ADD COLUMN "citizenship" TEXT,
  ADD COLUMN "civilStatus" TEXT,
  ADD COLUMN "address" TEXT,
  ADD COLUMN "contactEmail" TEXT,
  ALTER COLUMN "lrn" DROP NOT NULL;
