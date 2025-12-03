const prisma = require("../config/database");
//extra
//Concurrency: Multiple requests may result in duplicate cart items; consider Prisma transactions.
async function addToCart(req, res) {
  try {
    const { sku, quantity = 1, cart_id: cart_token } = req.body;
    const user_id = req.user.user_id;

    if (!sku) {
      return res.status(400).json({ error: "sku is required" });
    }

    let cart;

    if (user_id) {
      // Logged-in user
      if (cart_token) {
        // Merge guest cart with logged-in user
        cart = await prisma.cart.findUnique({ where: { cart_id: cart_token } });
        if (cart && cart.user_id !== user_id) {
          cart = await prisma.cart.update({
            where: { cart_id: cart_token },
            data: { user_id }, // attach guest cart to current user
          });
        }
      }

      // If no cart yet, find or create one for user
      if (!cart) {
        cart = await prisma.cart.findFirst({ where: { user_id } });
      }

      if (!cart) {
        cart = await prisma.cart.create({ data: { user_id } });
      }
    } else {
      // Guest user
      if (cart_token) {
        cart = await prisma.cart.findUnique({ where: { cart_id: cart_token } });
      }

      if (!cart) {
        cart = await prisma.cart.create({ data: { user_id: null } });
      }
    }

    // 2️ Fetch product and variant
    const variant = await prisma.productVariant.findUnique({
      where: { sku }, // only SKU needed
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

    // 4 Check if cart already has this variant
    let cartItem = await prisma.cartItem.findFirst({
      where: { cart_id: cart.cart_id, sku },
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

    return res.json({
      message: "Added to cart",
      cart_item: cartItem,
      cart_id: cart.cart_id,
    });
  } catch (err) {
    console.error(err);
    return res.status(500).json({ error: "Server error" });
  }
}

async function getCart(req, res) {
  try {
    const { cart_id: cart_token } = req.body;
    const userId = req.user?.user_id; // Assuming you have user info in req.user

    // If no cart_token, return empty cart
    if (!cart_token) {
      return res.json({
        cart_id: null,
        user_id: null,
        items: [],
        total: 0,
      });
    }

    // Fetch the guest cart
    let cart = await prisma.cart.findUnique({
      where: { cart_id: cart_token },
      include: {
        items: {
          include: {
            product: { include: { images: true } },
            variant: true,
          },
        },
      },
    });

    // If cart not found, return empty cart with the token
    if (!cart) {
      return res.json({
        cart_id: cart_token,
        user_id: null,
        items: [],
        total: 0,
      });
    }

    // If user is logged in and cart.user_id is null (guest cart)
    if (userId && !cart.user_id) {
      // Check if the user has an existing cart
      const existingUserCart = await prisma.cart.findFirst({
        where: { user_id: userId },
      });

      // Delete existing cart if it exists
      if (existingUserCart) {
        await prisma.cartItem.deleteMany({
          where: { cart_id: existingUserCart.cart_id },
        });
        await prisma.cart.delete({
          where: { cart_id: existingUserCart.cart_id },
        });
      }

      // Attach guest cart to logged-in user
      cart = await prisma.cart.update({
        where: { cart_id: cart_token },
        data: { user_id: userId },
        include: {
          items: {
            include: { product: { include: { images: true } }, variant: true },
          },
        },
      });
    }

    const formattedItems = cart.items.map((item) => {
      const basePrice = Number(item.product.price);
      const discountPercentage = item.product.discount_percentage || 0;
      const discountedPrice =
        basePrice - (basePrice * discountPercentage) / 100;

      return {
        cart_item_id: item.cart_item_id,
        quantity: item.quantity,
        product_id: item.product_id,
        name: item.product.name,
        image: item.product.images[0]?.url || null,
        base_price: basePrice,
        discount_percentage: discountPercentage,
        discounted_price: discountedPrice,
        subtotal: discountedPrice * item.quantity,
        variant_id: item.variant_id,
        variant: item.variant,
        sku: item.sku,
      };
    });

    const total = formattedItems.reduce((sum, item) => sum + item.subtotal, 0);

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
}

async function removeCartItem(req, res) {
  try {
    const { cart_id, sku } = req.body;

    if (!cart_id || !sku) {
      return res.status(400).json({ message: "cart_id and sku are required" });
    }

    // Find the cart
    const cart = await prisma.cart.findUnique({
      where: { cart_id },
      include: { items: true },
    });

    if (!cart) {
      return res.status(404).json({ message: "Cart not found" });
    }

    // Find the cart item by SKU
    const cartItem = cart.items.find((item) => item.sku === sku);

    if (!cartItem) {
      return res.status(404).json({ message: "Cart item not found" });
    }

    // Delete the cart item
    await prisma.cartItem.delete({
      where: { cart_item_id: cartItem.cart_item_id },
    });

    return res.json({
      message: "Item removed from cart",
      cart_id,
      sku,
    });
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: "Server error" });
  }
}

async function clearCart(req, res) {
  try {
    const { cart_id } = req.body;

    if (!cart_id) {
      return res.status(400).json({ message: "cart_id is required" });
    }

    // Check if cart exists
    const cart = await prisma.cart.findUnique({
      where: { cart_id },
      include: { items: true },
    });

    if (!cart) {
      return res.status(404).json({ message: "Cart not found" });
    }

    if (cart.items.length === 0) {
      return res.json({ message: "Cart is already empty", cart_id });
    }

    // Delete all cart items
    await prisma.cartItem.deleteMany({
      where: { cart_id },
    });

    return res.json({
      message: "Cart cleared successfully",
      cart_id,
    });
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: "Server error" });
  }
}

async function updateCartItemQuantity(req, res) {
  try {
    const { cart_id, sku, quantity } = req.body;

    if (!cart_id || !sku) {
      return res.status(400).json({ message: "cart_id and sku are required" });
    }

    if (!quantity || quantity < 1 || !Number.isInteger(quantity)) {
      return res
        .status(400)
        .json({ message: "Quantity must be a positive integer" });
    }

    // Find the cart item by cart_id and sku
    const cartItem = await prisma.cartItem.findFirst({
      where: { cart_id, sku },
      include: { variant: true, product: true },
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
      where: { cart_item_id: cartItem.cart_item_id },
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

async function checkoutCart(req, res) {
  try {
    const { cart_id } = req.body;
    const userId = req.user?.user_id; // optional

    if (!cart_id) {
      return res.status(400).json({ message: "cart_id is required" });
    }

    // Fetch cart with items and product info
    const cart = await prisma.cart.findUnique({
      where: { cart_id },
      include: {
        items: {
          include: { product: true },
        },
      },
    });

    if (!cart) {
      return res.status(404).json({ message: "Cart not found" });
    }

    if (cart.items.length === 0) {
      return res.status(400).json({ message: "Cart is empty" });
    }

    // Step 1: Fetch stock for all SKUs in a single query
    const skus = cart.items.map((item) => item.sku);

    const variantsStock = await prisma.productVariant.findMany({
      where: { sku: { in: skus } },
      select: { sku: true, stock: true, variant_id: true },
    });

    const stockMap = variantsStock.reduce((acc, v) => {
      acc[v.sku] = { stock: v.stock, variant_id: v.variant_id };
      return acc;
    }, {});

    // Step 2: Identify out-of-stock items
    const outOfStock = cart.items.filter(
      (item) => item.quantity > (stockMap[item.sku]?.stock || 0)
    );

    if (outOfStock.length > 0) {
      return res.status(400).json({
        message: "Some items are out of stock",
        items: outOfStock.map((item) => ({
          sku: item.sku,
          requested_quantity: item.quantity,
          available_stock: stockMap[item.sku]?.stock || 0,
          product_name: item.product.name,
        })),
      });
    }

    // Step 3: Calculate subtotal and total
    const formattedItems = cart.items.map((item) => {
      const basePrice = Number(item.product.price);
      const discountPercentage = item.product.discount_percentage || 0;
      const discountedPrice =
        basePrice - (basePrice * discountPercentage) / 100;

      return {
        cart_item_id: item.cart_item_id,
        product_id: item.product_id,
        variant_id: stockMap[item.sku].variant_id,
        quantity: item.quantity,
        sku: item.sku,
        base_price: basePrice,
        discount_percentage: discountPercentage,
        discounted_price: discountedPrice,
        subtotal: discountedPrice * item.quantity,
      };
    });

    const total = formattedItems.reduce((sum, item) => sum + item.subtotal, 0);

    // Step 4: Fetch contact info if user exists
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
  removeCartItem,
  updateCartItemQuantity,
  clearCart,
  checkoutCart,
};
