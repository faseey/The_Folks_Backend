/*
  Warnings:

  - You are about to drop the column `name` on the `Size` table. All the data in the column will be lost.
  - A unique constraint covering the columns `[category_id,value]` on the table `Size` will be added. If there are existing duplicate values, this will fail.
  - Added the required column `updated_at` to the `Size` table without a default value. This is not possible if the table is not empty.
  - Added the required column `value` to the `Size` table without a default value. This is not possible if the table is not empty.

*/
-- DropForeignKey
ALTER TABLE "Size" DROP CONSTRAINT "Size_category_id_fkey";

-- AlterTable
ALTER TABLE "Product" ALTER COLUMN "updated_at" DROP DEFAULT;

-- AlterTable
ALTER TABLE "Size" DROP COLUMN "name",
ADD COLUMN     "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
ADD COLUMN     "display_label" TEXT,
ADD COLUMN     "sort_order" INTEGER,
ADD COLUMN     "updated_at" TIMESTAMP(3) NOT NULL,
ADD COLUMN     "value" TEXT NOT NULL;

-- CreateIndex
CREATE INDEX "ProductVariant_product_id_idx" ON "ProductVariant"("product_id");

-- CreateIndex
CREATE UNIQUE INDEX "Size_category_id_value_key" ON "Size"("category_id", "value");

-- AddForeignKey
ALTER TABLE "Size" ADD CONSTRAINT "Size_category_id_fkey" FOREIGN KEY ("category_id") REFERENCES "Category"("category_id") ON DELETE CASCADE ON UPDATE CASCADE;
