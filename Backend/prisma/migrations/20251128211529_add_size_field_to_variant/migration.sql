/*
  Warnings:

  - Added the required column `size` to the `ProductVariant` table without a default value. This is not possible if the table is not empty.

*/
-- AlterTable
-- Step 1: Add column as nullable
ALTER TABLE "ProductVariant" ADD COLUMN "size" TEXT;

-- Step 2: Populate with size values from Size table
UPDATE "ProductVariant" pv
SET "size" = s."value"
FROM "Size" s
WHERE pv."size_id" = s."size_id";

-- Step 3: Make it NOT NULL
ALTER TABLE "ProductVariant" ALTER COLUMN "size" SET NOT NULL;