/*
  Warnings:

  - You are about to drop the column `image` on the `CartItem` table. All the data in the column will be lost.

*/
-- DropIndex
DROP INDEX "CartItem_image_key";

-- AlterTable
ALTER TABLE "CartItem" DROP COLUMN "image";
