-- CreateEnum
CREATE TYPE "ShiftType" AS ENUM ('FIXED', 'FLEXIBLE');

-- AlterTable
ALTER TABLE "PersonalBreakSettings" ADD COLUMN "shiftType" "ShiftType" NOT NULL DEFAULT 'FLEXIBLE',
ADD COLUMN "shiftDetails" TEXT;
