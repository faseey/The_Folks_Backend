const prisma = require("../config/database");

async function addToCart(req, res) {

    
  try { 
    const { user_id, product_id, variant_id, quantity = 1 } = req.body;
        if (!product_id || !variant_id) {
      return res.status(400).json({ error: "Product and variant are required" });
    }

    // Find or create cart
    let cart;
    if (user_id) {
      cart = await prisma.cart.findFirst({ where: { user_id } });
    }

    if (!cart) {
      cart = await prisma.cart.create({
        data: { user_id: user_id ?? null }, // guest cart if user_id is null
      });
    }

    console.log(variant_id, "variant");
    console.log(product_id, "product");
    // 2️ Fetch product and variant
    const variant = await prisma.productVariant.findUnique({
      where: { variant_id , product_id  },
      include: { product: true },
    });

    if (!variant) return res.status(404).json({ error: "Variant not found" });
    if (variant.stock < quantity)
      return res.status(400).json({ error: "Not enough stock" });

    //  Calculate price
    const price_at_time = variant.product.price;
    const discount_at_time = variant.product.discount_percentage
      ? (price_at_time * variant.product.discount_percentage) / 100
      : 0;
    const final_price = price_at_time - discount_at_time;
    const subtotal = final_price * quantity;

    // 4️⃣ Check if cart already has this variant
    let cartItem = await prisma.cartItem.findFirst({
      where: { cart_id: cart.cart_id, variant_id },
    });

    if (cartItem) {
      // Update quantity & subtotal
      cartItem = await prisma.cartItem.update({
        where: { cart_item_id: cartItem.cart_item_id },
        data: {
          quantity: cartItem.quantity + quantity,
          subtotal: (cartItem.quantity + quantity) * final_price,
          updated_at: new Date(),
        },
      });
    } else {
      // Create new cart item
      cartItem = await prisma.cartItem.create({
        data: {
          cart_id: cart.cart_id,
          product_id: variant.product_id,
          variant_id: variant.variant_id,
          quantity,
          price_at_time,
          discount_at_time,
          final_price,
          subtotal,
          sku: variant.sku,
        },
      });
    }

    return res.json({ message: "Added to cart", cart_item: cartItem, cart_id: cart.cart_id });
  } catch (err) {
    console.error(err);
    return res.status(500).json({ error: "Server error" });
  }
};


async function getCart(req, res){
  try {
    const cartId = parseInt(req.params.cartId);

    if (!cartId) {
      return res.status(400).json({ message: "cartId required" });
    }

    const cart = await prisma.cart.findUnique({
      where: { cart_id: cartId },
      include: {
        items: {
          include: {
            product: {
              include: { images: true },
            },
            variant: true,
          },
        },
      },
    });

    if (!cart) {
      return res.status(404).json({ message: "Cart not found" });
    }

    // ---------- Format Response ----------
    const formattedItems = cart.items.map((item) => {
      const basePrice = Number(item.product.price);
      const discountPercentage = item.product.discount_percentage || 0;
      const discountedPrice = basePrice - (basePrice * discountPercentage) / 100;

      return {
        cart_item_id: item.cart_item_id,
        quantity: item.quantity,

        // product info
        product_id: item.product_id,
        name: item.product.name,
        image: item.product.images[0]?.url || null,

        // prices
        base_price: basePrice,
        discount_percentage: discountPercentage,
        discounted_price: discountedPrice,
        subtotal: discountedPrice * item.quantity,

        // variant info
        variant_id: item.variant_id,
        variant: item.variant,
      };
    });

    const total = formattedItems.reduce(
      (sum, item) => sum + item.subtotal,
      0
    );

    return res.json({
      cart_id: cart.cart_id,
      user_id: cart.user_id,
      items: formattedItems,
      total,
    });

  } catch (err) {
    console.error(err);
    res.status(500).json({ message: "Server error" });
  }
};

async function removeCartItem(req, res)  {
  try {
    const cartItemId = parseInt(req.params.cartItemId);

    if (!cartItemId) {
      return res.status(400).json({ message: "cartItemId is required" });
    }

    // Check if item exists
    const cartItem = await prisma.cartItem.findUnique({
      where: { cart_item_id: cartItemId },
    });

    if (!cartItem) {
      return res.status(404).json({ message: "Cart item not found" });
    }

    // Delete item
    await prisma.cartItem.delete({
      where: { cart_item_id: cartItemId },
    });

    return res.json({
      message: "Item removed from cart",
      removed_item_id: cartItemId
    });

  } catch (err) {
    console.error(err);
    res.status(500).json({ message: "Server error" });
  }
};
async function clearCart  (req, res) {
  try {
    const cartId = parseInt(req.params.cartId);

    if (!cartId) {
      return res.status(400).json({ message: "cartId is required" });
    }

    // Check if cart exists
    const cart = await prisma.cart.findUnique({
      where: { cart_id: cartId },
      include: { items: true },
    });

    if (!cart) {
      return res.status(404).json({ message: "Cart not found" });
    }

    if (cart.items.length === 0) {
      return res.json({ message: "Cart is already empty" });
    }

    // Delete all cart items in one query
    await prisma.cartItem.deleteMany({
      where: { cart_id: cartId },
    });

    return res.json({
      message: "Cart cleared successfully",
      cart_id: cartId,
    });

  } catch (err) {
    console.error(err);
    res.status(500).json({ message: "Server error" });
  }
};
async function getCart(req, res) {
  try {
    const cartId = parseInt(req.params.cartId);

    if (!cartId) {
      return res.status(400).json({ message: "cartId required" });
    }

    const cart = await prisma.cart.findUnique({
      where: { cart_id: cartId },
      include: {
        items: {
          include: {
            product: {
              include: { images: true },
            },
            variant: {
              include: { size: true },
            },
          },
        },
      },
    });

    if (!cart) {
      return res.status(404).json({ message: "Cart not found" });
    }

    // Format response - use stored prices instead of recalculating
    const formattedItems = cart.items.map((item) => {
      return {
        cart_item_id: item.cart_item_id,
        quantity: item.quantity,

        // product info
        product_id: item.product_id,
        name: item.product.name,
        image: item.product.images[0]?.url || null,

        // prices (use stored values)
        price_at_time: parseFloat(item.price_at_time),
        discount_at_time: parseFloat(item.discount_at_time),
        final_price: parseFloat(item.final_price),
        subtotal: parseFloat(item.subtotal),

        // variant info
        variant_id: item.variant_id,
        size: item.variant.size?.display_label || item.variant.size?.value,
        color: item.variant.color,
      };
    });

    const total = formattedItems.reduce(
      (sum, item) => sum + item.subtotal,
      0
    );

    return res.json({
      cart_id: cart.cart_id,
      user_id: cart.user_id,
      items_count: formattedItems.length,
      items: formattedItems,
      total: parseFloat(total.toFixed(2)),
    });
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: "Server error" });
  }
}

// GET /cart/user/:userId (NEW)
async function getUserCart(req, res) {
  try {
    const userId = parseInt(req.params.userId);

    if (!userId) {
      return res.status(400).json({ message: "userId required" });
    }

    let cart = await prisma.cart.findFirst({
      where: { user_id: userId },
      include: {
        items: {
          include: {
            product: {
              include: { images: true },
            },
            variant: {
              include: { size: true },
            },
          },
        },
      },
    });

    // If no cart exists for user, create one
    if (!cart) {
      cart = await prisma.cart.create({
        data: { user_id: userId },
        include: { items: true },
      });
    }

    // Format response
    const formattedItems = cart.items.map((item) => {
      return {
        cart_item_id: item.cart_item_id,
        quantity: item.quantity,
        product_id: item.product_id,
        name: item.product.name,
        image: item.product.images[0]?.url || null,
        price_at_time: parseFloat(item.price_at_time),
        discount_at_time: parseFloat(item.discount_at_time),
        final_price: parseFloat(item.final_price),
        subtotal: parseFloat(item.subtotal),
        variant_id: item.variant_id,
        size: item.variant.size?.display_label || item.variant.size?.value,
        color: item.variant.color,
      };
    });

    const total = formattedItems.reduce(
      (sum, item) => sum + item.subtotal,
      0
    );

    return res.json({
      cart_id: cart.cart_id,
      user_id: cart.user_id,
      items_count: formattedItems.length,
      items: formattedItems,
      total: parseFloat(total.toFixed(2)),
    });
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: "Server error" });
  }
}

// PUT /cart/item/:cartItemId (NEW - Update quantity)
async function updateCartItemQuantity(req, res) {
  try {
    const cartItemId = parseInt(req.params.cartItemId);
    const { quantity } = req.body;

    if (!cartItemId) {
      return res.status(400).json({ message: "cartItemId is required" });
    }

    if (!quantity || quantity < 1 || !Number.isInteger(quantity)) {
      return res.status(400).json({ message: "Quantity must be a positive integer" });
    }

    // Get cart item with variant info
    const cartItem = await prisma.cartItem.findUnique({
      where: { cart_item_id: cartItemId },
      include: { variant: true },
    });

    if (!cartItem) {
      return res.status(404).json({ message: "Cart item not found" });
    }

    // Check stock
    if (cartItem.variant.stock < quantity) {
      return res.status(400).json({
        error: `Not enough stock. Available: ${cartItem.variant.stock}`,
      });
    }

    // Update quantity
    const updatedItem = await prisma.cartItem.update({
      where: { cart_item_id: cartItemId },
      data: {
        quantity,
        subtotal: quantity * parseFloat(cartItem.final_price),
        updated_at: new Date(),
      },
      include: { product: true, variant: { include: { size: true } } },
    });

    return res.json({
      message: "Quantity updated",
      cart_item: updatedItem,
    });
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: "Server error" });
  }
}

// DELETE /cart/item/:cartItemId
async function removeCartItem(req, res) {
  try {
    const cartItemId = parseInt(req.params.cartItemId);

    if (!cartItemId) {
      return res.status(400).json({ message: "cartItemId is required" });
    }

    const cartItem = await prisma.cartItem.findUnique({
      where: { cart_item_id: cartItemId },
    });

    if (!cartItem) {
      return res.status(404).json({ message: "Cart item not found" });
    }

    await prisma.cartItem.delete({
      where: { cart_item_id: cartItemId },
    });

    return res.json({
      message: "Item removed from cart",
      removed_item_id: cartItemId,
    });
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: "Server error" });
  }
}

// DELETE /cart/:cartId/clear
async function clearCart(req, res) {
  try {
    const cartId = parseInt(req.params.cartId);

    if (!cartId) {
      return res.status(400).json({ message: "cartId is required" });
    }

    const cart = await prisma.cart.findUnique({
      where: { cart_id: cartId },
      include: { items: true },
    });

    if (!cart) {
      return res.status(404).json({ message: "Cart not found" });
    }

    if (cart.items.length === 0) {
      return res.json({ message: "Cart is already empty" });
    }

    await prisma.cartItem.deleteMany({
      where: { cart_id: cartId },
    });

    return res.json({
      message: "Cart cleared successfully",
      cart_id: cartId,
    });
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: "Server error" });
  }
}


async function checkoutCart(req, res) {
  try {
    const { cartId } = req.params;
    const cart = await prisma.cart.findUnique({
      where: { cart_id: parseInt(cartId) },
      include: {
        items: {
          include: {
            product: true,
            variant: true,
          },
        },
      },
    });

    if (!cart) {
      return res.status(404).json({ message: "Cart not found" });
    }

    // Step 1: Check stock for all items
    const outOfStock = cart.items.filter(
      (item) => item.quantity > item.variant.stock
    );

    if (outOfStock.length > 0) {
      return res.status(400).json({
        message: "Some items are out of stock",
        items: outOfStock.map((item) => ({
          product_id: item.product_id,
          variant_id: item.variant_id,
          requested_quantity: item.quantity,
          available_stock: item.variant.stock,
          product_name: item.product.name,
        })),
      });
    }

    // Step 2: All items in stock → calculate subtotal and total
    const formattedItems = cart.items.map((item) => {
      const basePrice = Number(item.product.price);
      const discountPercentage = item.product.discount_percentage || 0;
      const discountedPrice = basePrice - (basePrice * discountPercentage) / 100;

      return {
        cart_item_id: item.cart_item_id,
        product_id: item.product_id,
        variant_id: item.variant_id,
        quantity: item.quantity,
        base_price: basePrice,
        discount_percentage: discountPercentage,
        discounted_price: discountedPrice,
        subtotal: discountedPrice * item.quantity,
        variant: item.variant,
      };
    });

    const total = formattedItems.reduce((sum, item) => sum + item.subtotal, 0);

    // Step 3: Fetch contact info if user exists
    let contactInfo = null;
    if (cart.user_id) {
      contactInfo = await prisma.userProfile.findUnique({
        where: { user_id: cart.user_id },
      });
    }

    return res.json({
      cart_id: cart.cart_id,
      user_id: cart.user_id,
      items: formattedItems,
      total,
      contact_info: contactInfo || null,
    });
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: "Server error" });
  }
}


module.exports = {
  addToCart,
  getCart,
  getUserCart,
  removeCartItem,
  updateCartItemQuantity,
  clearCart,
  checkoutCart,
};