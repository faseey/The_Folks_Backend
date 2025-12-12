/*
  Warnings:

  - You are about to drop the column `user_id` on the `Cart` table. All the data in the column will be lost.

*/
-- DropForeignKey
ALTER TABLE "Cart" DROP CONSTRAINT "Cart_user_id_fkey";

-- AlterTable
ALTER TABLE "Cart" DROP COLUMN "user_id";

-- AddForeignKey
ALTER TABLE "Cart" ADD CONSTRAINT "Cart_cart_id_fkey" FOREIGN KEY ("cart_id") REFERENCES "User"("user_id") ON DELETE RESTRICT ON UPDATE CASCADE;
