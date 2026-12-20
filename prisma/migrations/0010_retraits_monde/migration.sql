-- Retraits des vendeurs dans leur pays et leur devise.
ALTER TABLE "PayoutMethod" ADD COLUMN "country" TEXT NOT NULL DEFAULT 'TD';
ALTER TABLE "Withdrawal"
  ADD COLUMN "country" TEXT NOT NULL DEFAULT 'TD',
  ADD COLUMN "currency" TEXT NOT NULL DEFAULT 'XAF',
  ADD COLUMN "sent" INTEGER NOT NULL DEFAULT 0;
UPDATE "Withdrawal" SET "sent" = "amount";
