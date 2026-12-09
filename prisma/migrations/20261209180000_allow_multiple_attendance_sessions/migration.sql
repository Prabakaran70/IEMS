ALTER TABLE "attendances" DROP CONSTRAINT IF EXISTS "attendances_userId_date_key";

DROP INDEX IF EXISTS "attendances_userId_date_key";

CREATE INDEX IF NOT EXISTS "attendances_userId_date_idx"
ON "attendances"("userId", "date");
