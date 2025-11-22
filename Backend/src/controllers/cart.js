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

    // 2️ Fetch product and variant
    const variant = await prisma.productVariant.findUnique({
      where: { variant_id },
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
        },
      });
    }

    return res.json({ message: "Added to cart", cart_item: cartItem, cart_id: cart.cart_id });
  } catch (err) {
    console.error(err);
    return res.status(500).json({ error: "Server error" });
  }
};

module.exports = {addToCart}