const prisma = require("../../config/database");
async function addToCart(req, res) {
  try {
    const { sku, quantity = 1 } = req.body;
    const user_id = req.user?.user_id;
    if(!user_id){
      return res.status(400).json({ error: "signin is required" })
    }
    console.log(req);

    if (!sku) {
      return res.status(400).json({ error: "SKU is required" });
    }

    let cart = null;
    cart = await prisma.cart.findUnique({ where: { cart_id: user_id } });

      if (!cart) {
        cart = await prisma.cart.create({ data: { cart_id: user_id } });
      }
    const variant = await prisma.productVariant.findUnique({
      where: { sku },
      include: { product: true },
    });

    if (!variant) {
      return res.status(404).json({ message: "Variant not found" });
    }

    // 3. Stock check
    if (variant.stock < quantity) {
      return res.status(400).json({ message: "Not enough stock" });
    }

    // 4. Price calculations
    const price = Number(variant.product.price);
    const discount = variant.product.discount_percentage
      ? (price * variant.product.discount_percentage) / 100
      : 0;

    const final_price = price - discount;

    // 5. Existing cart item?
    const existing = await prisma.cartItem.findFirst({
      where: { cart_id: cart.cart_id, sku },
    });

    if (existing) {
      const newQty = existing.quantity + quantity;
      if(newQty > variant.stock){
        return res.status(400).json({error:"stock quantity exceded"})
      }

      const updated = await prisma.cartItem.update({
        where: { cart_item_id: existing.cart_item_id },
        data: {
          quantity: newQty,
          subtotal: newQty * final_price,
          updated_at: new Date(),
        },
      });

      return res.json(updated);
    }

    // 6. Create new cart item
    const item = await prisma.cartItem.create({
      data: {
        cart_id: cart.cart_id,
        product_id: variant.product_id,
        variant_id: variant.variant_id,
        quantity,
        price_at_time: price,
        discount_at_time: discount,
        final_price,
        subtotal: final_price * quantity,
        sku,
      },
    });

    return res.json(item);

  } catch (err) {
    console.error(err);
    return res.status(500).json({ message: "Server error", error: err.message });
  }
}

async function getCart(req, res) {
  try {
    const userId = req.user?.user_id;

    // If no cart_token, return empty cart
    if (!userId) {
      return res.status(400).json({ error: "signin is required" })
    }
let cart = null;

cart = await prisma.cart.findUnique({
  where: { cart_id: userId },
  include: {
    items: {
      include: {
        product: {
          include: {
            images: true,
          },
        },
        variant: true,
      },
    },
  },
});

    // If cart not found, return empty cart
    if (!cart) {
      return res.json({
        user_id: null,
        items: [],
        total: 0,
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
        sku:item.product.sku,
        image: item.product.images[0]?.url || null,
        base_price: basePrice,
        discount_percentage: discountPercentage,
        discounted_price: discountedPrice,
        subtotal: discountedPrice * item.quantity,
        variant_id: item.variant_id,
        variant: item.variant,
        var_sku: item.sku,
      };
    });

    const total = formattedItems.reduce((sum, item) => sum + item.subtotal, 0);

    return res.json({
      cart_id: cart.cart_id,
      user_id: userId,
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
    const {sku } = req.body;
    const user_id = req.user?.user_id;
    if(!user_id){
      return res.status(400).json({message:"Sigin in required"})
    }
    if (!sku) {
      return res.status(400).json({ message: " sku is required" });
    }

    // Find the cart
    const cart = await prisma.cart.findUnique({
      where: { cart_id:user_id },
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
      sku,
    });
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: "Server error" });
  }
}

async function clearCart(req, res) {
  try {
    const user_id = req.user?.user_id;

    if (!user_id) {
      return res.status(400).json({ message: "cart_id is required" });
    }

    // Check if cart exists
    const cart = await prisma.cart.findUnique({
      where: { cart_id : user_id},
      include: { items: true },
    });

    if (!cart) {
      return res.status(404).json({ message: "Cart not found" });
    }

    if (cart.items.length === 0) {
      return res.json({ message: "Cart is already empty" });
    }

    // Delete all cart items
    await prisma.cartItem.deleteMany({
      where: { cart_id : user_id },
    });

    return res.json({
      message: "Cart cleared successfully",
    });
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: "Server error" });
  }
}

async function updateCartItemQuantity(req, res) {

  try {
    const {sku, quantity } = req.body;
    const user_id = req.user?.user_id
    if(!user_id){
      return res.status(400).json({message:"signin is required"})
    }
    if (!sku || !quantity) {
      return res.status(400).json({ message: "sku  AND quantity is required" });
    }

    if (!quantity || quantity < 1 || !Number.isInteger(quantity)) {
      return res
        .status(400)
        .json({ message: "Quantity must be a positive integer" });
    }
    // Find the cart item by cart_id and sku
    const cartItem = await prisma.cartItem.findFirst({
      where: { cart_id: user_id,sku: sku,},
      include:{ variant:true}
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
  include: {
    product: true,      // relation, OK
    variant: true       // includes all scalar fields like size, color, stock automatically
  },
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
    const user_id = req.user?.user_id;
    if(!user_id){
      return res.status(400).json({message:"Sign in required"})
    }


    // Fetch cart with items and product info
    const cart = await prisma.cart.findUnique({
      where: { cart_id :user_id},
      include: {
        items: {
          include: { product:{
            include:{
              images:true
            }
          } },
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
        image: item.product.images[0]?.url || null,
        base_price: basePrice,
        discount_percentage: discountPercentage,
        discounted_price: discountedPrice,
        subtotal: discountedPrice * item.quantity,
      };
    });

    const total = formattedItems.reduce((sum, item) => sum + item.subtotal, 0);

    // Step 4: Fetch contact info if user exists
    let contactInfo = null;
      contactInfo = await prisma.userProfile.findUnique({
        where: { profile_id: user_id },
      });
    
    console.log("user id" , cart.user_id  ,cart.cart_id);

    return res.json({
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
