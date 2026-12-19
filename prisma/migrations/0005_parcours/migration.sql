-- AlterTable
ALTER TABLE "Store" ADD COLUMN     "facebookPixel" TEXT,
ADD COLUMN     "googleAnalytics" TEXT,
ADD COLUMN     "oldSlugs" TEXT[] DEFAULT ARRAY[]::TEXT[],
ADD COLUMN     "template" TEXT NOT NULL DEFAULT 'classique',
ADD COLUMN     "tiktokPixel" TEXT;

-- AlterTable
ALTER TABLE "Product" ADD COLUMN     "upsellId" TEXT;

-- AddForeignKey
ALTER TABLE "Product" ADD CONSTRAINT "Product_upsellId_fkey" FOREIGN KEY ("upsellId") REFERENCES "Product"("id") ON DELETE SET NULL ON UPDATE CASCADE;

