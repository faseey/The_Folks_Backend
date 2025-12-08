const stripe = require("../config/stripe")
const prisma = require("../config/database");
const { finalizeReservation, releaseReservation ,createReservationWithStock} = require("../services/reservationService");

// async function paymentWebhook(req, res) {
//   const sig = req.headers["stripe-signature"];
//   let event;

//   try {
//     event = stripe.webhooks.constructEvent(req.body, sig, process.env.STRIPE_WEBHOOK_SECRET);
//   } catch (err) {
//     console.log("Webhook signature verification failed:", err.message);
//     return res.status(400).send(`Webhook Error: ${err.message}`);
//   }

//   try {
//     switch (event.type) {
//       case "payment_intent.succeeded":
//         const paymentIntent = event.data.object;
//         await finalizeReservation(paymentIntent.metadata.reservationId);
//         break;

//       case "payment_intent.payment_failed":
//         const failedIntent = event.data.object;
//         await releaseReservation(failedIntent.metadata.reservationId);
//         break;

//       default:
//         console.log(`Unhandled event type ${event.type}`);
//     }
//   } catch (err) {
//     console.error("Error processing reservation:", err);
//     return res.status(500).send("Internal Server Error");
//   }

//   res.json({ received: true });
// }
async function handleWebhook(req, res) {
  const sig = req.headers["stripe-signature"];

  try {
    // Construct event from raw body
    const event = stripe.webhooks.constructEvent(
      req.body,
      sig,
      process.env.STRIPE_WEBHOOK_SECRET
    );

    console.log(`[WEBHOOK] Received event: ${event.type}`);

    switch (event.type) {
      case "payment_intent.succeeded": {
        const paymentIntent = event.data.object;
        console.log(`[WEBHOOK] Payment succeeded: ${paymentIntent.id}`);
        await finalizeReservation(paymentIntent.id);
        break;
      }

      case "payment_intent.payment_failed": {
        const paymentIntent = event.data.object;
        console.log(`[WEBHOOK] Payment failed: ${paymentIntent.id}`);
        const reservationId = paymentIntent.metadata?.reservationId;
        if (reservationId) {
          await releaseReservation(parseInt(reservationId), "FAILED");
        }
        break;
      }

      default:
        console.log(`[WEBHOOK] Unhandled event type: ${event.type}`);
    }

    return res.json({ received: true });
  } catch (err) {
    console.error(`[WEBHOOK ERROR] ${err.message}`);
    return res.status(400).json({ error: `Webhook Error: ${err.message}` });
  }
}


async function createPaymentIntent(req, res) {
  console.log("in payment intent")
  try {
    const { cart_id, shippingAddress } = req.body;
    const userId = req.user?.user_id;

    // Validate inputs
    if (!userId) {
      return res.status(401).json({ error: "Unauthorized" });
    }
    if (!cart_id) {
      return res.status(400).json({ error: "Cart ID is required" });
    }
    if (!shippingAddress) {
      return res.status(400).json({ error: "Shipping address is required" });
    }

    // Fetch cart items
    const cartItems = await prisma.cartItem.findMany({
      where: { cart_id: cart_id},
    });

    if (!cartItems || cartItems.length === 0) {
      return res.status(400).json({ error: "Cart is empty" });
    }

    // Verify cart ownership
    const cart = await prisma.cart.findUnique({
      where: { cart_id: cart_id },
    });
    console.log(cart.user_id , userId);
    if (cart.user_id !== userId) {
      return res.status(403).json({ error: "You cannot checkout this cart , cart id doesnt belong to this user" });
    }

    // Call service to create reservation & payment intent
    const result = await createReservationWithStock(
      userId,
      cart_id,
      cartItems,
      shippingAddress
    );

    return res.status(201).json({
      success: true,
      clientSecret: result.paymentIntent.clientSecret,
      reservationId: result.paymentIntent.reservationId,
      amount: result.paymentIntent.amount,
      totals: result.totals,
      expiresAt: result.reservation.expiresAt,
    });
  } catch (err) {
    console.error(`[API ERROR] createPaymentIntent: ${err.message}`);

    // Handle specific error types
    if (err.message.includes("Insufficient stock")) {
      return res.status(409).json({
        error: "Out of stock",
        message: err.message,
      });
    }

    return res.status(500).json({
      error: "Failed to create payment intent",
      message: err.message,
    });
  }
}



module.exports = {
  createPaymentIntent,
  handleWebhook,
};
