-- AlterTable
ALTER TABLE "GroupOrderSummary" ADD COLUMN     "completedAt" TIMESTAMP(3);

-- CreateIndex
CREATE INDEX "GroupOrderSummary_circleId_status_createdAt_idx" ON "GroupOrderSummary"("circleId", "status", "createdAt");
