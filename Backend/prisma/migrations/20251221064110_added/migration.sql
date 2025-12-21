/*
  Warnings:

  - A unique constraint covering the columns `[image]` on the table `CartItem` will be added. If there are existing duplicate values, this will fail.

*/
-- AlterTable
ALTER TABLE "CartItem" ADD COLUMN     "image" TEXT;

-- CreateIndex
CREATE UNIQUE INDEX "CartItem_image_key" ON "CartItem"("image");
