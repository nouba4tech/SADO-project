-- Vérification d'identité des vendeurs, et code par e-mail avant chaque retrait.
ALTER TYPE "CodePurpose" ADD VALUE 'WITHDRAWAL';

CREATE TYPE "KycStatus" AS ENUM ('PENDING', 'APPROVED', 'REJECTED');
CREATE TYPE "KycDocument" AS ENUM ('PASSPORT', 'NATIONAL_ID', 'DRIVING_LICENCE');
CREATE TYPE "KycFileKind" AS ENUM ('FRONT', 'BACK', 'SELFIE', 'GESTURE');

CREATE TABLE "Kyc" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "status" "KycStatus" NOT NULL DEFAULT 'PENDING',
    "document" "KycDocument" NOT NULL,
    "country" TEXT NOT NULL,
    "fullName" TEXT NOT NULL,
    "birthDate" DATE NOT NULL,
    "expiresOn" DATE NOT NULL,
    "number" TEXT NOT NULL,
    "numberHash" TEXT NOT NULL,
    "gesture" TEXT NOT NULL,
    "attempts" INTEGER NOT NULL DEFAULT 1,
    "reason" TEXT,
    "submittedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "reviewedAt" TIMESTAMP(3),

    CONSTRAINT "Kyc_pkey" PRIMARY KEY ("id")
);
CREATE UNIQUE INDEX "Kyc_userId_key" ON "Kyc"("userId");
CREATE INDEX "Kyc_status_submittedAt_idx" ON "Kyc"("status", "submittedAt");
CREATE INDEX "Kyc_numberHash_idx" ON "Kyc"("numberHash");
ALTER TABLE "Kyc" ADD CONSTRAINT "Kyc_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

CREATE TABLE "KycFile" (
    "id" TEXT NOT NULL,
    "kycId" TEXT NOT NULL,
    "kind" "KycFileKind" NOT NULL,
    "data" BYTEA NOT NULL,

    CONSTRAINT "KycFile_pkey" PRIMARY KEY ("id")
);
CREATE UNIQUE INDEX "KycFile_kycId_kind_key" ON "KycFile"("kycId", "kind");
ALTER TABLE "KycFile" ADD CONSTRAINT "KycFile_kycId_fkey" FOREIGN KEY ("kycId") REFERENCES "Kyc"("id") ON DELETE CASCADE ON UPDATE CASCADE;
