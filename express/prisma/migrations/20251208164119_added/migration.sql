/*
  Warnings:

  - Added the required column `updatedAt` to the `StockReservationItem` table without a default value. This is not possible if the table is not empty.

*/
-- DropForeignKey
ALTER TABLE "StockReservationItem" DROP CONSTRAINT "StockReservationItem_reservationId_fkey";

-- AlterTable
ALTER TABLE "StockReservationItem" ADD COLUMN     "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
ADD COLUMN     "discount_at_time" DECIMAL(19,4) NOT NULL DEFAULT 0,
ADD COLUMN     "final_price" DECIMAL(19,4) NOT NULL DEFAULT 0,
ADD COLUMN     "price_at_time" DECIMAL(19,4) NOT NULL DEFAULT 0,
ADD COLUMN     "subtotal" DECIMAL(19,4) NOT NULL DEFAULT 0,
ADD COLUMN     "updatedAt" TIMESTAMP(3) NOT NULL;

-- CreateIndex
CREATE INDEX "StockReservationItem_reservationId_idx" ON "StockReservationItem"("reservationId");

-- AddForeignKey
ALTER TABLE "StockReservationItem" ADD CONSTRAINT "StockReservationItem_reservationId_fkey" FOREIGN KEY ("reservationId") REFERENCES "StockReservation"("id") ON DELETE CASCADE ON UPDATE CASCADE;
