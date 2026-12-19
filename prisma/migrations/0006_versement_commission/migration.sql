-- Versements automatiques de la commission SADO vers le compte marchand.
CREATE TABLE "MerchantPayout" (
    "id" TEXT NOT NULL,
    "amount" INTEGER NOT NULL,
    "fee" INTEGER,
    "status" "TransactionStatus" NOT NULL DEFAULT 'PENDING',
    "externalId" TEXT,
    "lastError" TEXT,
    "lastTryAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "processedAt" TIMESTAMP(3),

    CONSTRAINT "MerchantPayout_pkey" PRIMARY KEY ("id")
);
CREATE UNIQUE INDEX "MerchantPayout_externalId_key" ON "MerchantPayout"("externalId");
CREATE INDEX "MerchantPayout_createdAt_idx" ON "MerchantPayout"("createdAt");
