/*
  Warnings:

  - The values [UNISEX] on the enum `Gender` will be removed. If these variants are still used in the database, this will fail.
  - You are about to drop the column `user_id` on the `UserProfile` table. All the data in the column will be lost.

*/
-- AlterEnum
BEGIN;
CREATE TYPE "Gender_new" AS ENUM ('MEN', 'WOMEN');
ALTER TABLE "Product" ALTER COLUMN "gender" TYPE "Gender_new" USING ("gender"::text::"Gender_new");
ALTER TYPE "Gender" RENAME TO "Gender_old";
ALTER TYPE "Gender_new" RENAME TO "Gender";
DROP TYPE "public"."Gender_old";
COMMIT;

-- DropForeignKey
ALTER TABLE "UserProfile" DROP CONSTRAINT "UserProfile_user_id_fkey";

-- DropIndex
DROP INDEX "UserProfile_user_id_key";

-- AlterTable
ALTER TABLE "UserProfile" DROP COLUMN "user_id";

-- AddForeignKey
ALTER TABLE "UserProfile" ADD CONSTRAINT "UserProfile_profile_id_fkey" FOREIGN KEY ("profile_id") REFERENCES "User"("user_id") ON DELETE RESTRICT ON UPDATE CASCADE;
