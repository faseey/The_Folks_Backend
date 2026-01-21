const prisma = require("../config/database");
const stripe = require("../config/stripe");
//if user creates a sec reservation delete the previous first res.status == held  : expired
async function createReservationWithStock(userId, cartItems, shippingAddress) {
  try {
    console.log(`[RESERVATION] Creating reservation for user ${userId}`);

    const result = await prisma.$transaction(
      async (tx) => {
        // Step 1: Validate cart items exist
        if (!cartItems || cartItems.length === 0) {
          throw new Error("Cart is empty");
        }

        // Step 2: Check stock availability & validate items
        const stockCheckResults = [];
        for (const item of cartItems) {
          const variant = await tx.productVariant.findUnique({
            where: { variant_id: item.variant_id },
            select: { sku: true, stock: true, reservedStock: true },
          });

          if (!variant) {
            throw new Error(`Product variant ${item.variant_id} not found`);
          }

          const availableStock = variant.stock - variant.reservedStock;
          stockCheckResults.push({
            variant_id: item.variant_id,
            sku: variant.sku,
            requested: item.quantity,
            available: availableStock,
            has_enough: availableStock >= item.quantity,
          });

          if (availableStock < item.quantity) {
            throw new Error(
              `Insufficient stock for SKU ${variant.sku}. Requested: ${item.quantity}, Available: ${availableStock}`
            );
          }
        }

        // Step 3: Create StockReservation (HELD status)
        const expiresAt = new Date(Date.now() + 10 * 60 * 1000); // 10 minutes
        const reservation = await tx.stockReservation.create({
          data: {
            user_id: userId,
            status: "HELD",
            expiresAt,
            shippingAddress,
          },
        });

        console.log(
          `[RESERVATION] Created reservation ID ${reservation.id}, expires at ${expiresAt}`
        );

        // Step 4: Create ReservationItems & decrement stock + increment reservedStock
        for (const item of cartItems) {
          // Create reservation item WITH PRICING DATA
          await tx.stockReservationItem.create({
            data: {
              reservationId: reservation.id,
              variant_id: item.variant_id,
              qty: item.quantity,
              // CAPTURE PRICING AT RESERVATION TIME
              price_at_time: item.price_at_time,
              discount_at_time: item.discount_at_time,
              final_price: item.final_price,
              subtotal: item.subtotal,
            },
          });

          // Atomically decrement stock & increment reservedStock
          const updated = await tx.productVariant.updateMany({
            where: {
              variant_id: item.variant_id,
              stock: { gte: item.quantity }, // Ensure enough stock
            },
            data: {
              stock: { decrement: item.quantity },
              reservedStock: { increment: item.quantity },
            },
          });

          if (updated.count === 0) {
            throw new Error(
              `Stock check failed for variant ${item.variant_id}. Another user may have reserved this stock.`
            );
          }

          console.log(
            `[RESERVATION] Reserved ${item.quantity} units of variant ${item.variant_id}`
          );
        }

        // Step 5: Calculate totals
        const subtotal = cartItems.reduce(
          (sum, item) => sum + Number(item.price_at_time) * item.quantity,
          0
        );
        const discountTotal = cartItems.reduce(
          (sum, item) => sum + Number(item.discount_at_time) * item.quantity,
          0
        );
        const total = subtotal - discountTotal;
        const amountInCents = Math.round(total * 100);

        // Step 6: Create Stripe PaymentIntent
        const paymentIntent = await stripe.paymentIntents.create({
          amount: amountInCents,
          currency: "usd",
          metadata: {
            reservationId: reservation.id,
            userId: userId,
          },
          payment_method_types: ["card"],
        });

        console.log(
          `[PAYMENT] Created PaymentIntent ${paymentIntent.id} for reservation ${reservation.id}`
        );

        // Update reservation with paymentIntentId
        await tx.stockReservation.update({
          where: { id: reservation.id },
          data: { paymentIntentId: paymentIntent.id },
        });

        return {
          reservation: {
            id: reservation.id,
            expiresAt,
            status: "HELD",
          },
          paymentIntent: {
            clientSecret: paymentIntent.client_secret,
            amount: amountInCents,
            reservationId: reservation.id,
          },
          totals: {
            subtotal,
            discountTotal,
            total,
          },
          stockCheck: stockCheckResults,
        };
      },
      {
        timeout: 30000, // 30 seconds in milliseconds
      }
    );

    return result;
  } catch (err) {
    console.error(`[RESERVATION ERROR] ${err.message}`);
    throw err;
  }
}

/**
 * Finalize reservation on payment success
 * Creates Order + OrderItems, decrements reservedStock, clears cart
 * */
async function finalizeReservation(paymentIntentId) {
  try {
    console.log(
      `[FINALIZE] Processing successful payment for intent ${paymentIntentId}`
    );

    const result = await prisma.$transaction(
      async (tx) => {
        // Step 1: Find reservation with items and user
        const reservation = await tx.stockReservation.findUnique({
          where: { paymentIntentId },
          include: {
            items: {
              include: { variant: true },
            },
            user: true,
          },
        });

        if (!reservation) {
          throw new Error(
            `Reservation not found for payment intent ${paymentIntentId}`
          );
        }

        if (reservation.status !== "HELD") {
          throw new Error(
            `Reservation ${reservation.id} is not in HELD status. Current status: ${reservation.status}`
          );
        }

        // Step 2: Use reserved items with pricing data
        const reservedItems = reservation.items;

        // Calculate totals using stored pricing (captured at reservation time)
        const subtotal = reservedItems.reduce(
          (sum, item) => sum + Number(item.price_at_time) * item.qty,
          0
        );

        const discountTotal = reservedItems.reduce(
          (sum, item) => sum + Number(item.discount_at_time) * item.qty,
          0
        );

        const total = subtotal - discountTotal;

        // Validate totals aren't NaN
        if (isNaN(subtotal) || isNaN(discountTotal) || isNaN(total)) {
          throw new Error(
            `Invalid price calculation. Subtotal: ${subtotal}, Discount: ${discountTotal}, Total: ${total}`
          );
        }

        console.log("[FINALIZE] Calculated totals:", {
          subtotal,
          discountTotal,
          total,
        });
        console.log("RESERVED ITEM RAW VALUES", reservedItems);
        const {
          first_name,
          last_name,
          phone,
          email,
          address_line1,
          address_line2,
          city,
          postal_code,
          country,
        } = reservation.shippingAddress;

        // Step 3: Create Order with order items
        const order = await tx.order.create({
          data: {
            user_id: reservation.user_id,
            status: "confirmed",
            subtotal,
            discount_total: discountTotal,
            tax_total: 0,
            total_amount: total,
            payment_method: "stripe",
            shipping: {
              create: {
                first_name,
                last_name,
                phone,
                email,
                address_line1,
                address_line2: address_line2 || " N/A",
                city,
                postal_code,
                country,
              },
            },
            items: {
              createMany: {
                data: reservedItems.map((item) => ({
                  product_id: item.variant?.product_id,
                  variant_id: item.variant_id,
                  sku: item.variant?.sku,
                  quantity: item.qty,
                  price_at_time: Number(item.price_at_time),
                  discount_at_time: Number(item.discount_at_time),
                  final_price: Number(item.final_price),
                  subtotal: Number(item.subtotal),
                })),
              },
            },
          },
          include: { items: true },
        });

        console.log(
          `[ORDER] Created order ${order.order_id} from reservation ${reservation.id}`
        );

        // Step 4: Decrement reservedStock only (stock already decremented during reservation)
        for (const resItem of reservedItems) {
          await tx.productVariant.update({
            where: { variant_id: resItem.variant_id },
            data: {
              reservedStock: { decrement: resItem.qty },
            },
          });
          console.log(
            `[FINALIZE] Decremented reservedStock for variant ${resItem.variant_id} by ${resItem.qty}`
          );
        }

        // Step 5: Mark reservation as COMPLETED
        await prisma.stockReservation.update({
          where: { id: reservation.id },
          data: { status: "COMPLETED" },
        });

        console.log(
          `[FINALIZE SUCCESS] Order ${order.order_id} created, reservation ${reservation.id} completed`
        );
        // Step 6: Clear the User's Cart
        await tx.cartItem.deleteMany({
          where: { cart_id: reservation.user_id },
        });
        console.log(`[FINALIZE] Cleared cart for user ${reservation.user_id}`);

        return {
          orderId: order.order_id,
          reservationId: reservation.id,
          status: "COMPLETED",
          amount: total,
        };
      },
      {
        timeout: 15000, // 15 second timeout instead of default 5s
      }
    );

    return result;
  } catch (err) {
    console.error(`[FINALIZE ERROR] ${err.message}`);
    throw err;
  }
}

/**
 * Release reservation on payment failure or expiration
 * Increments stock back, decrements reservedStock
 */
async function releaseReservation(reservationId, reason = "FAILED") {
  try {
    console.log(
      `[RELEASE] Releasing reservation ${reservationId} (reason: ${reason})`
    );

    const result = await prisma.$transaction(async (tx) => {
      const reservation = await tx.stockReservation.findUnique({
        where: { id: reservationId },
        include: { items: true },
      });

      if (!reservation) {
        throw new Error(`Reservation ${reservationId} not found`);
      }

      // Release stock for each item
      for (const item of reservation.items) {
        await tx.productVariant.update({
          where: { variant_id: item.variant_id },
          data: {
            stock: { increment: item.qty }, // Return to available
            reservedStock: { decrement: item.qty }, // Release from reserved
          },
        });
        console.log(
          `[RELEASE] Released ${item.qty} units of variant ${item.variant_id}`
        );
      }

      // Mark reservation as FAILED or EXPIRED
      const status = reason === "EXPIRED" ? "EXPIRED" : "FAILED";
      await tx.stockReservation.update({
        where: { id: reservationId },
        data: { status },
      });

      console.log(`[RELEASE] Reservation ${reservationId} marked as ${status}`);

      return {
        reservationId,
        status,
        itemsReleased: reservation.items.length,
      };
    });

    return result;
  } catch (err) {
    console.error(`[RELEASE ERROR] ${err.message}`);
    throw err;
  }
}

/**
 * Process expired reservations (Cron job)
 * Find all HELD reservations past expiresAt and release them
 */

module.exports = {
  createReservationWithStock,
  finalizeReservation,
  releaseReservation,
};
