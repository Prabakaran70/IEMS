-- Non-destructive migration: add MANAGER and STAFF enum values and per-user roleLevel column
ALTER TYPE "RoleLevel" ADD VALUE IF NOT EXISTS 'MANAGER';
ALTER TYPE "RoleLevel" ADD VALUE IF NOT EXISTS 'STAFF';

ALTER TABLE "users" ADD COLUMN IF NOT EXISTS "roleLevel" "RoleLevel";

-- Backfill existing users from their current designation roleLevel
UPDATE "users" AS u
SET "roleLevel" = d."roleLevel"
FROM "designations" AS d
WHERE u."designationId" = d."id"
  AND u."roleLevel" IS NULL;
