const prisma = require("../config/database")
const { Decimal } = require("@prisma/client/runtime/library");

async function createOrder(req, res) {
  try {
    const { 
      cart_id, 
      user_id, 
      shippingAddress,
      paymentMethod
    } = req.body;

    // Step 1: Validate required fields
    if (!cart_id) {
      return res.status(400).json({ 
        message: "Cart ID is required" 
      });
    }

    // Step 1.5: Fetch cart items from database (don't trust frontend)
    const cartItems = await prisma.cartItem.findMany({
      where: { cart_id: cart_id }
    });

    if (!cartItems || cartItems.length === 0) {
      return res.status(400).json({ 
        message: "Cart not found or is empty" 
      });
    }

    if (!shippingAddress) {
      return res.status(400).json({ 
        message: "Shipping address is required" 
      });
    }

    const { first_name, last_name, phone, email, address_line1, address_line2, city, postal_code, country } = shippingAddress;

    if (!first_name || !last_name || !phone || !address_line1 || !city || !postal_code || !country) {
      return res.status(400).json({ 
        message: "All shipping address fields are required" 
      });
    }

    // Step 2: Verify stock one more time (security check)
    for (let item of cartItems) {
      const variant = await prisma.productVariant.findUnique({
        where: { variant_id: item.variant_id }
      });

      if (!variant || item.quantity > variant.stock) {
        return res.status(400).json({
          message: `Item ${item.sku} is out of stock`,
          variant_id: item.variant_id,
          requested: item.quantity,
          available: variant?.stock || 0
        });
      }
    }

    // Step 3: Calculate totals from cartItems (all data already there)
    const subtotal = cartItems.reduce((sum, item) => {
      return sum + Number(item.price_at_time) * item.quantity;
    }, 0);

    const discountTotal = cartItems.reduce((sum, item) => {
      return sum + Number(item.discount_at_time) * item.quantity;
    }, 0);

    const total = subtotal - discountTotal;

    // Step 4: Create Order
    const order = await prisma.order.create({
      data: {
        cart_id: cart_id,
        user_id: user_id || null,
        status: "pending",
        subtotal: subtotal,
        discount_total: discountTotal,
        tax_total: 0,
        total_amount: total,
        payment_method: paymentMethod || "cash-on-delivery",
        
        // Create shipping address
        shipping: {
          create: {
            first_name: first_name,
            last_name: last_name,
            phone: phone,
            email: email,
            address_line1: address_line1,
            address_line2: address_line2 || null,
            city: city,
            postal_code: postal_code,
            country: country,
          }
        },

        // Create order items
        items: {
          createMany: {
            data: cartItems.map((item) => ({
              product_id: item.product_id,
              variant_id: item.variant_id,
              sku: item.sku,
              quantity: item.quantity,
              price_at_time: item.price_at_time,
              discount_at_time: item.discount_at_time,
              final_price: item.final_price,
              subtotal: item.subtotal,
            }))
          }
        }
      },
      include: {
        items: true,
        shipping: true,
      }
    });

    // Step 5: Update inventory (decrease stock)
    for (let item of cartItems) {
      await prisma.productVariant.update({
        where: { variant_id: item.variant_id },
        data: {
          stock: {
            decrement: item.quantity
          }
        }
      });
    }

    // Step 6: Clear cart items
    await prisma.cartItem.deleteMany({
      where: { cart_id: cart_id }
    });

    // Step 7: Return success response
    return res.status(201).json({
      message: "Order created successfully",
      order: {
        order_id: order.order_id,
        cart_id: order.cart_id,
        user_id: order.user_id,
        status: order.status,
        total_amount: order.total_amount,
        payment_method: order.payment_method,
        placed_at: order.placed_at,
        items: order.items,
        shipping: order.shipping,
      }
    });

  } catch (err) {
    console.error("Order creation error:", err);
    res.status(500).json({ 
      message: "Failed to create order",
      error: err.message 
    });
  }
}

module.exports = { createOrder };
module.exports = { createOrder };