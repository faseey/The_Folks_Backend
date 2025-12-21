/*
  Warnings:

  - Made the column `description` on table `Product` required. This step will fail if there are existing NULL values in that column.

*/
-- AlterTable
ALTER TABLE "Product" ADD COLUMN     "size_group_id" INTEGER,
ALTER COLUMN "description" SET NOT NULL;
