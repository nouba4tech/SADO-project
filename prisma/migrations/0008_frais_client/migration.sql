-- Frais Mobile Money payés par l'acheteur, en plus du prix.
ALTER TABLE "Order" ADD COLUMN "paymentFee" INTEGER NOT NULL DEFAULT 0;
