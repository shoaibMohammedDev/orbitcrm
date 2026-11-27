-- AlterEnum
-- ADD VALUE IF NOT EXISTS makes the enum extension idempotent when this migration is reapplied.
ALTER TYPE "WorkspaceRole" ADD VALUE IF NOT EXISTS 'SALES_MANAGER';
ALTER TYPE "WorkspaceRole" ADD VALUE IF NOT EXISTS 'SALES_REP';
ALTER TYPE "WorkspaceRole" ADD VALUE IF NOT EXISTS 'VIEWER';

-- CreateEnum
CREATE TYPE "InvitationStatus" AS ENUM ('PENDING', 'ACCEPTED', 'REJECTED', 'CANCELED');

-- AlterTable
ALTER TABLE "workspaces" ADD COLUMN "logoUrl" TEXT,
ADD COLUMN "description" TEXT;