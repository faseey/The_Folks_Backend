/*
  Warnings:

  - Made the column `totalstock` on table `ProductVariant` required. This step will fail if there are existing NULL values in that column.

*/
-- AlterTable
ALTER TABLE "ProductVariant" ALTER COLUMN "totalstock" SET NOT NULL;
