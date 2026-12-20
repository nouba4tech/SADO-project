-- Paiements dans tous les pays : prestataire, pays et devise de chaque paiement.
ALTER TABLE "Payment"
  ADD COLUMN "gateway" TEXT NOT NULL DEFAULT 'MONERAILS',
  ADD COLUMN "country" TEXT NOT NULL DEFAULT 'TD',
  ADD COLUMN "currency" TEXT NOT NULL DEFAULT 'XAF',
  ADD COLUMN "amountFcfa" INTEGER NOT NULL DEFAULT 0;
UPDATE "Payment" SET "amountFcfa" = "amount";
