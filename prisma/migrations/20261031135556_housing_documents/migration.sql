-- CreateTable
CREATE TABLE "HousingDocument" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "userId" TEXT NOT NULL,
    "housingPaymentId" TEXT NOT NULL,
    "fileName" TEXT NOT NULL,
    "mimeType" TEXT NOT NULL,
    "size" INTEGER NOT NULL,
    "data" TEXT NOT NULL,
    "uploadedAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "HousingDocument_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User" ("id") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "HousingDocument_housingPaymentId_fkey" FOREIGN KEY ("housingPaymentId") REFERENCES "HousingPayment" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

-- CreateIndex
CREATE INDEX "HousingDocument_userId_idx" ON "HousingDocument"("userId");

-- CreateIndex
CREATE INDEX "HousingDocument_housingPaymentId_idx" ON "HousingDocument"("housingPaymentId");
