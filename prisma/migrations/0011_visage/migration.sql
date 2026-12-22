-- Reconnaissance faciale automatique des dossiers d'identité (colonnes ajoutées seulement).
ALTER TABLE "Kyc" ADD COLUMN "faceCheck" TEXT;
ALTER TABLE "Kyc" ADD COLUMN "faceScore" DOUBLE PRECISION;
ALTER TABLE "Kyc" ADD COLUMN "faceGestureScore" DOUBLE PRECISION;
ALTER TABLE "Kyc" ADD COLUMN "faceCheckedAt" TIMESTAMP(3);
ALTER TABLE "Kyc" ADD COLUMN "autoApproved" BOOLEAN NOT NULL DEFAULT false;
