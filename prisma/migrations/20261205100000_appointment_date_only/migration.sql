-- Normalize AppointmentDate and Appointment date columns to PostgreSQL DATE
-- so pickup dates never depend on the server or browser timezone.

WITH ranked AS (
  SELECT
    "id",
    ROW_NUMBER() OVER (
      PARTITION BY ("date" AT TIME ZONE 'UTC' AT TIME ZONE 'Asia/Manila')::date
      ORDER BY "updatedAt" DESC, "createdAt" DESC, "id" DESC
    ) AS "rn"
  FROM "appointmentDate"
)
DELETE FROM "appointmentDate"
WHERE "id" IN (SELECT "id" FROM ranked WHERE "rn" > 1);

ALTER TABLE "appointmentDate"
  ALTER COLUMN "date" TYPE DATE
  USING ("date" AT TIME ZONE 'UTC' AT TIME ZONE 'Asia/Manila')::date;

ALTER TABLE "appointment"
  ALTER COLUMN "date" TYPE DATE
  USING ("date" AT TIME ZONE 'UTC' AT TIME ZONE 'Asia/Manila')::date;
