const prisma = require("../../config/database");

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
  try {
    const { order_id } = req.params;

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
      },
    });

    if (!order) {
      return res.status(404).json({ message: "Order not found" });
    }

    if (req.user.role !== "admin") {
      return res
        .status(403)
        .json({ message: "You do not have access to this order" });
    }

    return res.json({
      message: "Order details fetched successfully",
      data: {
        order_summary: {
          order_id: order.order_id,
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
    return res
      .status(500)
      .json({ message: "Failed to fetch order", error: err.message });
  }
}
async function updateStatus(req, res) {
  try {
    const { status, order_id } = req.params;
    const user = req.user.role;
    if (req.user.role !== "admin") {
      return res
        .status(403)
        .json({ message: "You do not have access to update the status" });
    }
    const orderId = parseInt(order_id)
    const existingOrder = await prisma.order.findUnique({ where: { order_id:orderId } });
if (!existingOrder) {
  return res.status(404).json({ message: "Order not found" });
}

    const allowedStatuses = ["pending", "completed", "cancelled", "failed","confirmed"];
    if (!allowedStatuses.includes(status)) {
      return res.status(400).json({ message: "Invalid status" });
    }
    const updatedOrder = await prisma.order.update({
      where: {order_id: orderId },
      data: { status },
    });

    return res.json({ message: "status updated successfully", updatedOrder });
  } catch (error) {
    console.error(error);
    return res.status(500).json({ error: "server error" });
  }
}
module.exports = { getAllOrders, getOrderById , updateStatus };
