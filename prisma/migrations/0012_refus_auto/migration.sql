-- Refus automatique des dossiers d'identité (colonne ajoutée seulement).
ALTER TABLE "Kyc" ADD COLUMN "autoRejected" BOOLEAN NOT NULL DEFAULT false;
