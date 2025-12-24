const stripe = require("../../config/stripe")
const prisma = require("../../config/database");
const { finalizeReservation, releaseReservation, createReservationWithStock } = require("../../services/reservationService");

// Store active SSE connections
const activeConnections = new Map();

// SSE endpoint - Add this new function
async function streamPaymentStatus(req, res) {
  const { reservationId } = req.params;

  // Set SSE headers
  res.setHeader('Content-Type', 'text/event-stream');
  res.setHeader('Cache-Control', 'no-cache');
  res.setHeader('Connection', 'keep-alive');
  res.setHeader('Access-Control-Allow-Origin', '*'); // Adjust for production

  // Send initial connection message
  res.write(`data: ${JSON.stringify({ status: 'connected' })}\n\n`);

  // Store this connection
  activeConnections.set(reservationId, res);

  console.log(`[SSE] Client connected for reservation: ${reservationId}`);

  // Check if reservation already has a final status
  try {
    const reservation = await prisma.reservation.findUnique({
      where: { reservation_id: parseInt(reservationId) }
    });

    if (reservation) {
      if (reservation.status === 'COMPLETED') {
        res.write(`data: ${JSON.stringify({ status: 'succeeded' })}\n\n`);
        res.end();
        activeConnections.delete(reservationId);
        return;
      } else if (reservation.status === 'FAILED') {
        res.write(`data: ${JSON.stringify({ status: 'failed' })}\n\n`);
        res.end();
        activeConnections.delete(reservationId);
        return;
      } else if (reservation.status === 'CANCELLED') {
        res.write(`data: ${JSON.stringify({ status: 'cancelled' })}\n\n`);
        res.end();
        activeConnections.delete(reservationId);
        return;
      } else if (reservation.status === 'EXPIRED') {
        res.write(`data: ${JSON.stringify({ status: 'expired' })}\n\n`);
        res.end();
        activeConnections.delete(reservationId);
        return;
      }
      // If HELD, keep connection open and wait for webhook
    }
  } catch (error) {
    console.error('[SSE] Error checking reservation:', error);
  }

  // Remove connection when client disconnects
  req.on('close', () => {
    console.log(`[SSE] Client disconnected for reservation: ${reservationId}`);
    activeConnections.delete(reservationId);
  });
}

// Helper function to notify connected clients
function notifyClient(reservationId, data) {
  const client = activeConnections.get(String(reservationId));
  if (client) {
    console.log(`[SSE] Notifying client for reservation: ${reservationId}`, data);
    try {
      client.write(`data: ${JSON.stringify(data)}\n\n`);
      client.end();
      activeConnections.delete(String(reservationId));
    } catch (error) {
      console.error('[SSE] Error notifying client:', error);
      activeConnections.delete(String(reservationId));
    }
  } else {
    console.log(`[SSE] No active connection for reservation: ${reservationId}`);
  }
}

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
        const reservationId = paymentIntent.metadata?.reservationId;
        
        console.log(`[WEBHOOK] Payment succeeded: ${paymentIntent.id}`);
        const result = await finalizeReservation(paymentIntent.id);
        
        // Notify connected client via SSE
        if (reservationId) {
          notifyClient(reservationId, {
            status: 'succeeded', // Maps to COMPLETED
            paymentIntentId: paymentIntent.id,
            order_id:result.orderId
          });
        }
        break;
      }

      case "payment_intent.payment_failed": {
        const paymentIntent = event.data.object;
        const reservationId = paymentIntent.metadata?.reservationId;
        
        console.log(`[WEBHOOK] Payment failed: ${paymentIntent.id}`);
        
        if (reservationId) {
          await releaseReservation(parseInt(reservationId), "FAILED");
          
          // Notify connected client via SSE
          notifyClient(reservationId, {
            status: 'failed', // Maps to FAILED
            error: paymentIntent.last_payment_error?.message || 'Payment failed'
          });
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
    const { shippingAddress } = req.body;
    const userId = req.user?.user_id;

    // Validate inputs
    if (!userId) {
      return res.status(401).json({ error: "Unauthorized" });
    }
    if (!shippingAddress) {
      return res.status(400).json({ error: "Shipping address is required" });
    }

    // Fetch cart items
    const cartItems = await prisma.cartItem.findMany({
      where: { cart_id: userId },
    });

    if (!cartItems || cartItems.length === 0) {
      return res.status(400).json({ error: "Cart is empty" });
    }

    // Call service to create reservation & payment intent
    const result = await createReservationWithStock(
      userId,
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
  streamPaymentStatus, // Export the new SSE endpoint
};