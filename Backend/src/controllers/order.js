const prisma = require("../config/database")
const { Decimal } = require("@prisma/client/runtime/library");

async function createOrder(req, res) {
  try {
    const { cart_id, user_id, shippingAddress, paymentMethod } = req.body;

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
      return res.status(400).json({ message: "Cart not found or empty" });
    }

    // Batch fetch all variants
    const variantIds = cartItems.map(item => item.variant_id);
    const variants = await prisma.productVariant.findMany({
      where: { variant_id: { in: variantIds } }
    });
    const variantMap = Object.fromEntries(variants.map(v => [v.variant_id, v]));

    // Stock validation
    for (let item of cartItems) {
      const variant = variantMap[item.variant_id];
      if (!variant || item.quantity > variant.stock) {
        return res.status(400).json({
          message: `Item ${item.sku} is out of stock`,
          variant_id: item.variant_id,
          requested: item.quantity,
          available: variant?.stock || 0
        });
      }
    }

    // Calculate totals
    const subtotal = cartItems.reduce((sum, item) => sum + Number(item.price_at_time) * item.quantity, 0);
    const discountTotal = cartItems.reduce((sum, item) => sum + Number(item.discount_at_time) * item.quantity, 0);
    const total = subtotal - discountTotal;

    // Transaction: create order, order items, shipping, update stock, clear cart
    const order = await prisma.$transaction(async (tx) => {
      const createdOrder = await tx.order.create({
        data: {
          cart_id,
          user_id: user_id || null,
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
            }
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
                subtotal: item.subtotal
              }))
            }
          }
        },
        include: {
          items: true,
          shipping: true
        }
      });

      // Decrement stock
      for (let item of cartItems) {
        await tx.productVariant.update({
          where: { variant_id: item.variant_id },
          data: { stock: { decrement: item.quantity } }
        });
      }

      // Clear cart items
      await tx.cartItem.deleteMany({ where: { cart_id } });

      return createdOrder;
    });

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
        shipping: order.shipping
      }
    });

  } catch (err) {
    console.error("Order creation error:", err);
    return res.status(500).json({ message: "Failed to create order", error: err.message });
  }
}


// Get all orders with pagination and filters
async function getAllOrders(req, res) {
  try {
    const { 
      page = 1, 
      limit = 10, 
      status = null, 
      user_id = null 
    } = req.query;

    const skip = (page - 1) * limit;

    // Build filter
    const where = {};
    if (status) where.status = status;
    if (user_id) where.user_id = parseInt(user_id);

    // Get total count
    const total = await prisma.order.count({ where });

    // Fetch orders
    const orders = await prisma.order.findMany({
      where,
      skip: parseInt(skip),
      take: parseInt(limit),
      select: {
        order_id: true,
        cart_id: true,
        user_id: true,
        status: true,
        total_amount: true,
        payment_method: true,
        placed_at: true,
        updated_at: true,
        _count: {
          select: { items: true }
        }
      },
      orderBy: {
        placed_at: 'desc'
      }
    });

    return res.json({
      message: "Orders fetched successfully",
      data: orders,
      pagination: {
        total,
        page: parseInt(page),
        limit: parseInt(limit),
        pages: Math.ceil(total / limit)
      }
    });

  } catch (err) {
    console.error("Get all orders error:", err);
    res.status(500).json({ 
      message: "Failed to fetch orders",
      error: err.message 
    });
  }
}

// Get specific order with all details (items + shipping)
async function getOrderById(req, res) {
  try {
    const { order_id } = req.params;

    if (!order_id) {
      return res.status(400).json({ 
        message: "Order ID is required" 
      });
    }

    const order = await prisma.order.findUnique({
      where: { order_id: parseInt(order_id) },
      include: {
        items: {
          select: {
            order_item_id: true,
            product_id: true,
            variant_id: true,
            sku: true,
            quantity: true,
            price_at_time: true,
            discount_at_time: true,
            final_price: true,
            subtotal: true
          }
        },
        shipping: {
          select: {
            shipping_id: true,
            first_name: true,
            last_name: true,
            phone: true,
            email: true,
            address_line1: true,
            address_line2: true,
            city: true,
            postal_code: true,
            country: true
          }
        },
        // user: {
        //   select: {
        //     user_id: true,
        //     email: true,
        //     first_name: true,
        //     last_name: true
        //   }
        // }
      }
    });

    if (!order) {
      return res.status(404).json({ 
        message: "Order not found" 
      });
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
          updated_at: order.updated_at
        },
        customer: order.user || null,
        order_items: order.items,
        shipping_address: order.shipping
      }
    });

  } catch (err) {
    console.error("Get order by ID error:", err);
    res.status(500).json({ 
      message: "Failed to fetch order",
      error: err.message 
    });
  }
}

// // Get orders by user ID
// async function getOrdersByUserId(req, res) {
//   try {
//     const { userId } = req.params;
//     const { page = 1, limit = 10 } = req.query;

//     if (!userId) {
//       return res.status(400).json({ 
//         message: "User ID is required" 
//       });
//     }

//     const skip = (page - 1) * limit;

//     const total = await prisma.order.count({
//       where: { user_id: parseInt(userId) }
//     });

//     const orders = await prisma.order.findMany({
//       where: { user_id: parseInt(userId) },
//       skip: parseInt(skip),
//       take: parseInt(limit),
//       include: {
//         items: {
//           select: {
//             order_item_id: true,
//             sku: true,
//             quantity: true,
//             final_price: true,
//             subtotal: true
//           }
//         },
//         shipping: {
//           select: {
//             first_name: true,
//             last_name: true,
//             city: true
//           }
//         }
//       },
//       orderBy: {
//         placed_at: 'desc'
//       }
//     });

//     return res.json({
//       message: "User orders fetched successfully",
//       data: orders,
//       pagination: {
//         total,
//         page: parseInt(page),
//         limit: parseInt(limit),
//         pages: Math.ceil(total / limit)
//       }
//     });

//   } catch (err) {
//     console.error("Get orders by user ID error:", err);
//     res.status(500).json({ 
//       message: "Failed to fetch user orders",
//       error: err.message 
//     });
//   }
// }


module.exports = { createOrder,
  getAllOrders, 
  getOrderById, 
 };