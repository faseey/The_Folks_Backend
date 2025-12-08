/*
  Warnings:

  - A unique constraint covering the columns `[paymentIntentId]` on the table `StockReservation` will be added. If there are existing duplicate values, this will fail.

*/
-- CreateIndex
CREATE UNIQUE INDEX "StockReservation_paymentIntentId_key" ON "StockReservation"("paymentIntentId");
