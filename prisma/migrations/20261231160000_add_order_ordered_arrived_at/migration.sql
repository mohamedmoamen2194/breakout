-- AlterTable
ALTER TABLE "GroupOrderSummary" ADD COLUMN "orderedAt" TIMESTAMP(3);
ALTER TABLE "GroupOrderSummary" ADD COLUMN "arrivedAt" TIMESTAMP(3);

-- Backfill existing confirmed orders that are already past their 5-minute edit window
UPDATE "GroupOrderSummary"
SET
  "orderedAt" = COALESCE("completedAt", "createdAt"),
  "arrivedAt" = COALESCE("completedAt", "createdAt")
WHERE
  "status" = 'CONFIRMED'
  AND ("completedAt" IS NULL OR "completedAt" < NOW() - INTERVAL '5 minutes');
