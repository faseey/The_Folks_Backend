/*
  Warnings:

  - You are about to drop the column `pantSize` on the `ProductVariant` table. All the data in the column will be lost.
  - You are about to drop the column `shirtSize` on the `ProductVariant` table. All the data in the column will be lost.
  - You are about to drop the column `shoeSize` on the `ProductVariant` table. All the data in the column will be lost.
  - You are about to alter the column `stock` on the `ProductVariant` table. The data in that column could be lost. The data in that column will be cast from `Integer` to `SmallInt`.
  - A unique constraint covering the columns `[sku]` on the table `Product` will be added. If there are existing duplicate values, this will fail.
  - A unique constraint covering the columns `[sku]` on the table `ProductVariant` will be added. If there are existing duplicate values, this will fail.
  - A unique constraint covering the columns `[product_id,size_id,color]` on the table `ProductVariant` will be added. If there are existing duplicate values, this will fail.
  - Added the required column `sku` to the `Product` table without a default value. This is not possible if the table is not empty.
  - Added the required column `size_id` to the `ProductVariant` table without a default value. This is not possible if the table is not empty.
  - Added the required column `sku` to the `ProductVariant` table without a default value. This is not possible if the table is not empty.

*/
-- DropIndex
DROP INDEX "ProductVariant_product_id_shirtSize_pantSize_shoeSize_color_key";

-- AlterTable
ALTER TABLE "Category" ADD COLUMN     "discount_percentage" INTEGER;

-- AlterTable
ALTER TABLE "Product" ADD COLUMN     "sku" TEXT NOT NULL;

-- AlterTable
ALTER TABLE "ProductVariant" DROP COLUMN "pantSize",
DROP COLUMN "shirtSize",
DROP COLUMN "shoeSize",
ADD COLUMN     "size_id" INTEGER NOT NULL,
ADD COLUMN     "sku" TEXT NOT NULL,
ALTER COLUMN "stock" SET DEFAULT 0,
ALTER COLUMN "stock" SET DATA TYPE SMALLINT;

-- DropEnum
DROP TYPE "PantSize";

-- DropEnum
DROP TYPE "ShirtSize";

-- DropEnum
DROP TYPE "ShoeSize";

-- CreateTable
CREATE TABLE "Size" (
    "size_id" SERIAL NOT NULL,
    "name" TEXT NOT NULL,
    "category_id" INTEGER NOT NULL,

    CONSTRAINT "Size_pkey" PRIMARY KEY ("size_id")
);

-- CreateIndex
CREATE UNIQUE INDEX "Product_sku_key" ON "Product"("sku");

-- CreateIndex
CREATE UNIQUE INDEX "ProductVariant_sku_key" ON "ProductVariant"("sku");

-- CreateIndex
CREATE UNIQUE INDEX "ProductVariant_product_id_size_id_color_key" ON "ProductVariant"("product_id", "size_id", "color");

-- AddForeignKey
ALTER TABLE "ProductVariant" ADD CONSTRAINT "ProductVariant_size_id_fkey" FOREIGN KEY ("size_id") REFERENCES "Size"("size_id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Size" ADD CONSTRAINT "Size_category_id_fkey" FOREIGN KEY ("category_id") REFERENCES "Category"("category_id") ON DELETE RESTRICT ON UPDATE CASCADE;
