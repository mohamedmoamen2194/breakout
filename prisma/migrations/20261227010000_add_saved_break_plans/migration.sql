-- CreateTable
CREATE TABLE "SavedBreakPlan" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "slots" JSONB NOT NULL,
    "alwaysKeep" BOOLEAN NOT NULL DEFAULT false,
    "lastAutoAppliedDayKey" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "SavedBreakPlan_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "SavedBreakPlan_userId_createdAt_idx" ON "SavedBreakPlan"("userId", "createdAt");

-- AddForeignKey
ALTER TABLE "SavedBreakPlan" ADD CONSTRAINT "SavedBreakPlan_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;
