const prisma = require("../config/database")
const { Decimal } = require("@prisma/client/runtime/library");
async function createOrder(req, res) {
  try {
    const { cart_id, shippingAddress, paymentMethod } = req.body;
    const user_id = req.user?.user_id;

    if (!user_id) {
      return res.status(401).json({ message: "Unauthorized: User not logged in" });
    }

    if (!cart_id) {
      return res.status(400).json({ message: "Cart ID is required" });
    }

    if (!shippingAddress) {
      return res.status(400).json({ message: "Shipping address is required" });
    }

    const { first_name, last_name, phone, email, address_line1, address_line2, city, postal_code, country } = shippingAddress;
    if (!first_name || !last_name || !phone || !address_line1 || !city || !postal_code || !country) {
      return res.status(400).json({ message: "All shipping address fields are required" });
    }

    // Fetch cart items
    const cartItems = await prisma.cartItem.findMany({ where: { cart_id } });
    if (!cartItems || cartItems.length === 0) {
      return res.status(400).json({ message: "Cart is empty" });
    }
    const cart = await prisma.cart.findUnique({
  where: { cart_id },
});

if (!cart) {
  return res.status(404).json({ message: "Cart not found" });
}

     if (cart.user_id !== user_id) { 
     return res.status(403).json({ message: "You cannot order this cart" }); 
     }

    // Calculate totals
    const subtotal = cartItems.reduce((sum, item) => sum + Number(item.price_at_time) * item.quantity, 0);
    const discountTotal = cartItems.reduce((sum, item) => sum + Number(item.discount_at_time) * item.quantity, 0);
    const total = subtotal - discountTotal;

    // Transaction: atomic stock check + order creation
    const order = await prisma.$transaction(async (tx) => {

      // 1) Check and decrement stock atomically
      for (let item of cartItems) {
        const updated = await tx.productVariant.updateMany({
          where: { variant_id: item.variant_id, stock: { gte: item.quantity } },
          data: { stock: { decrement: item.quantity } },
        });

        if (updated.count === 0) {
          throw new Error(`Not enough stock for SKU ${item.sku}`);
        }
      }

      // 2) Create order
      const createdOrder = await tx.order.create({
        data: {
          cart_id,
          user_id,
          status: "pending",
          subtotal,
          discount_total: discountTotal,
          tax_total: 0,
          total_amount: total,
          payment_method: paymentMethod || "cash-on-delivery",
          shipping: {
            create: {
              first_name,
              last_name,
              phone,
              email,
              address_line1,
              address_line2: address_line2 || null,
              city,
              postal_code,
              country,
            },
          },
          items: {
            createMany: {
              data: cartItems.map(item => ({
                product_id: item.product_id,
                variant_id: item.variant_id,
                sku: item.sku,
                quantity: item.quantity,
                price_at_time: item.price_at_time,
                discount_at_time: item.discount_at_time,
                final_price: item.final_price,
                subtotal: item.subtotal,
              })),
            },
          },
        },
        include: {
          items: true,
          shipping: true,
        },
        
      },
    );

      // 3) Clear cart
      await tx.cartItem.deleteMany({ where: { cart_id } });

      return createdOrder;
    },
          {
        timeout: 30000, // 30 seconds in milliseconds
      }
  );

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
      },
    });

  } catch (err) {
    console.error("Order creation error:", err);
    return res.status(500).json({ message: "Failed to create order", error: err.message });
  }
}

async function getAllOrders(req, res) {
  try {
    let { page = 1, limit = 10, status = null } = req.query;

    // Validate and sanitize pagination
    page = Math.max(parseInt(page) || 1, 1);
    limit = Math.min(Math.max(parseInt(limit) || 10, 1), 100); // max 100 items per page
    const skip = (page - 1) * limit;

    // Build filter
    const where = {};
    if (status) where.status = status;

    // Get total count
    const total = await prisma.order.count({ where });

    // Fetch orders
    const orders = await prisma.order.findMany({
      where,
      skip,
      take: limit,
      select: {
        order_id: true,
        cart_id: true,
        user_id: true,
        status: true,
        total_amount: true,
        payment_method: true,
        placed_at: true,
        updated_at: true,
        _count: { select: { items: true } },
      },
      orderBy: { placed_at: "desc" },
    });

    return res.json({
      message: "Orders fetched successfully",
      data: orders,
      pagination: {
        total,
        page,
        limit,
        pages: Math.ceil(total / limit),
      },
    });
  } catch (err) {
    console.error("Get all orders error:", err);
    return res.status(500).json({
      message: "Failed to fetch orders",
      error: err.message,
    });
  }
}


// Get specific order with all details (items + shipping)
async function getOrderById(req, res) {
  console.log("this is being called")
  try {
    const { order_id } = req.params;
    const userId = req.user?.user_id; // logged-in user

    // Validate order_id
    const orderIdNum = parseInt(order_id);
    if (isNaN(orderIdNum) || orderIdNum <= 0) {
      return res.status(400).json({ message: "Invalid order ID" });
    }

    // Fetch order with items and shipping
    const order = await prisma.order.findUnique({
      where: { order_id: orderIdNum },
      include: {
        items: true,
        shipping: true,
        user: { select: { user_id: true, email: true, first_name: true, last_name: true } },
      },
    });

    if (!order) {
      return res.status(404).json({ message: "Order not found" });
    }

    // Ownership check: if normal user, ensure they own the order
    if (userId && order.user_id !== userId && req.user.role !== "admin") {
      return res.status(403).json({ message: "You do not have access to this order" });
    }

    return res.json({
      message: "Order details fetched successfully",
      data: {
        order_summary: {
          order_id: order.order_id,
          cart_id: order.cart_id,
          status: order.status,
          subtotal: order.subtotal,
          discount_total: order.discount_total,
          tax_total: order.tax_total,
          total_amount: order.total_amount,
          payment_method: order.payment_method,
          placed_at: order.placed_at,
          updated_at: order.updated_at,
        },
        customer: order.user || null,
        order_items: order.items,
        shipping_address: order.shipping,
      },
    });
  } catch (err) {
    console.error("Get order by ID error:", err);
    return res.status(500).json({ message: "Failed to fetch order", error: err.message });
  }
}
// Get orders for the logged-in user
async function getUserOrders(req, res) {
  console.log("hi there in get orders");
  try {
    const userId = req.user?.user_id;
    console.log(userId);
    const { page = 1, limit = 10 } = req.query;

    if (!userId) {
      return res.status(401).json({ message: "Unauthorized: User not logged in" });
    }

    const skip = (page - 1) * limit;

    const total = await prisma.order.count({
      where: { user_id: userId }
    });

    const orders = await prisma.order.findMany({
      where: { user_id: userId },
      skip: parseInt(skip),
      take: parseInt(limit),
      include: {
        items: {
          select: {
            order_item_id: true,
            sku: true,
            quantity: true,
            final_price: true,
            subtotal: true
          }
        },
        shipping: {
          select: {
            first_name: true,
            last_name: true,
            city: true
          }
        }
      },
      orderBy: {
        placed_at: 'desc'
      }
    });

    return res.json({
      message: "User orders fetched successfully",
      data: orders,
      pagination: {
        total,
        page: parseInt(page),
        limit: parseInt(limit),
        pages: Math.ceil(total / limit)
      }
    });

  } catch (err) {
    console.error("Get user orders error:", err);
    res.status(500).json({ 
      message: "Failed to fetch user orders",
      error: err.message 
    });
  }
}

async function cancelOrder(req, res) {
  try {
    const { order_id } = req.params;
    const user_id = req.user?.user_id;

    if (!order_id) {
      return res.status(400).json({ message: "Order ID is required" });
    }

    // Fetch order with items
    const order = await prisma.order.findUnique({
      where: { order_id: parseInt(order_id) },
      include: { items: true },
    });

    if (!order) {
      return res.status(404).json({ message: "Order not found" });
    }

    // Optional: verify ownership
    if (user_id && order.user_id !== user_id) {
      return res.status(403).json({ message: "You cannot cancel this order" });
    }

    // Only allow cancellation for pending COD orders
    if (order.status !== "pending" || order.payment_method !== "cash-on-delivery") {
      return res.status(400).json({ message: "Order cannot be cancelled" });
    }

    // Transaction: update status and restore stock
    const cancelledOrder = await prisma.$transaction(async (tx) => {
      // Update order status
      const updatedOrder = await tx.order.update({
        where: { order_id: order.order_id },
        data: { status: "cancelled" },
      });

      // Increment stock for each item
      for (let item of order.items) {
        await tx.productVariant.update({
          where: { variant_id: item.variant_id },
          data: { stock: { increment: item.quantity } },
        });
      }

      return updatedOrder;
    });

    return res.json({
      message: "Order cancelled successfully",
      order: {
        order_id: cancelledOrder.order_id,
        status: cancelledOrder.status,
      },
    });
  } catch (err) {
    console.error("Cancel order error:", err);
    return res.status(500).json({ message: "Failed to cancel order", error: err.message });
  }
}



module.exports = { createOrder,
  getAllOrders, 
  getOrderById, 
  cancelOrder,
  getUserOrders,
 };