-- AlterTable
ALTER TABLE "User" ADD COLUMN "dataPolicyAcceptedAt" DATETIME;
ALTER TABLE "User" ADD COLUMN "dataPolicyVersion" TEXT;

-- CreateTable
CREATE TABLE "DeletionLog" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "userId" TEXT NOT NULL,
    "deletedAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "result" TEXT NOT NULL,
    CONSTRAINT "DeletionLog_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

-- CreateIndex
CREATE INDEX "DeletionLog_userId_idx" ON "DeletionLog"("userId");
