/*
  Warnings:

  - You are about to drop the column `category_id` on the `Size` table. All the data in the column will be lost.
  - A unique constraint covering the columns `[size_group_id,value]` on the table `Size` will be added. If there are existing duplicate values, this will fail.
  - Added the required column `size_group_id` to the `Category` table without a default value. This is not possible if the table is not empty.
  - Added the required column `size_group_id` to the `Size` table without a default value. This is not possible if the table is not empty.

*/
-- DropForeignKey
ALTER TABLE "Size" DROP CONSTRAINT "Size_category_id_fkey";

-- DropIndex
DROP INDEX "Size_category_id_value_key";

-- AlterTable
ALTER TABLE "Category" ADD COLUMN     "size_group_id" INTEGER NOT NULL;

-- AlterTable
ALTER TABLE "Size" DROP COLUMN "category_id",
ADD COLUMN     "size_group_id" INTEGER NOT NULL;

-- CreateTable
CREATE TABLE "SizeGroup" (
    "size_group_id" SERIAL NOT NULL,
    "name" TEXT NOT NULL,
    "description" TEXT,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "SizeGroup_pkey" PRIMARY KEY ("size_group_id")
);

-- CreateIndex
CREATE UNIQUE INDEX "SizeGroup_name_key" ON "SizeGroup"("name");

-- CreateIndex
CREATE INDEX "ProductVariant_size_id_idx" ON "ProductVariant"("size_id");

-- CreateIndex
CREATE UNIQUE INDEX "Size_size_group_id_value_key" ON "Size"("size_group_id", "value");

-- AddForeignKey
ALTER TABLE "Category" ADD CONSTRAINT "Category_size_group_id_fkey" FOREIGN KEY ("size_group_id") REFERENCES "SizeGroup"("size_group_id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Size" ADD CONSTRAINT "Size_size_group_id_fkey" FOREIGN KEY ("size_group_id") REFERENCES "SizeGroup"("size_group_id") ON DELETE CASCADE ON UPDATE CASCADE;
