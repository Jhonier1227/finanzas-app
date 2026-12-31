-- RedefineTables
PRAGMA defer_foreign_keys=ON;
PRAGMA foreign_keys=OFF;
CREATE TABLE "new_DeletionLog" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "userId" TEXT NOT NULL,
    "deletedAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "result" TEXT NOT NULL
);
INSERT INTO "new_DeletionLog" ("deletedAt", "id", "result", "userId") SELECT "deletedAt", "id", "result", "userId" FROM "DeletionLog";
DROP TABLE "DeletionLog";
ALTER TABLE "new_DeletionLog" RENAME TO "DeletionLog";
CREATE INDEX "DeletionLog_userId_idx" ON "DeletionLog"("userId");
PRAGMA foreign_keys=ON;
PRAGMA defer_foreign_keys=OFF;
