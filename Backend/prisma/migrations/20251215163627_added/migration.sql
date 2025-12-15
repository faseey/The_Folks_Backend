/*
  Warnings:

  - Added the required column `shippingAddress` to the `StockReservation` table without a default value. This is not possible if the table is not empty.

*/
-- AlterTable
ALTER TABLE "StockReservation" ADD COLUMN     "shippingAddress" JSONB NOT NULL;
