/*
  Warnings:

  - A unique constraint covering the columns `[profile_id]` on the table `UserProfile` will be added. If there are existing duplicate values, this will fail.

*/
-- AlterTable
ALTER TABLE "UserProfile" ALTER COLUMN "profile_id" DROP DEFAULT;
DROP SEQUENCE "UserProfile_profile_id_seq";

-- CreateIndex
CREATE UNIQUE INDEX "UserProfile_profile_id_key" ON "UserProfile"("profile_id");
