
const prisma = require("../src/config/database")

async function main() {
  console.log("🌱 Starting database seed...");

  // Clear existing data
  await prisma.cartItem.deleteMany();
  await prisma.cart.deleteMany();
  await prisma.productVariant.deleteMany();
  await prisma.productImage.deleteMany();
  await prisma.product.deleteMany();
  await prisma.size.deleteMany();
  await prisma.category.deleteMany();
  await prisma.user.deleteMany();

  // ==================== USERS ====================
  const user1 = await prisma.user.create({
    data: {
      email: "john@example.com",
      username: "john_doe",
      password_hash: "hashed_password_123",
      role: "customer",
      is_active: true,
    },
  });

  const user2 = await prisma.user.create({
    data: {
      email: "jane@example.com",
      username: "jane_smith",
      password_hash: "hashed_password_456",
      role: "customer",
      is_active: true,
    },
  });

  console.log("✅ Users created");

  // ==================== CATEGORIES ====================
  const shirtsCategory = await prisma.category.create({
    data: {
      name: "Shirts",
      discount_percentage: 10,
    },
  });

  const jeansCategory = await prisma.category.create({
    data: {
      name: "Jeans",
      discount_percentage: 15,
    },
  });

  const shoesCategory = await prisma.category.create({
    data: {
      name: "Shoes",
      discount_percentage: 8,
    },
  });

  console.log("✅ Categories created");

  // ==================== SIZES FOR SHIRTS ====================
  await prisma.size.createMany({
    data: [
      {
        value: "XS",
        sort_order: 1,
        display_label: "Extra Small",
        category_id: shirtsCategory.category_id,
      },
      {
        value: "S",
        sort_order: 2,
        display_label: "Small",
        category_id: shirtsCategory.category_id,
      },
      {
        value: "M",
        sort_order: 3,
        display_label: "Medium",
        category_id: shirtsCategory.category_id,
      },
      {
        value: "L",
        sort_order: 4,
        display_label: "Large",
        category_id: shirtsCategory.category_id,
      },
      {
        value: "XL",
        sort_order: 5,
        display_label: "Extra Large",
        category_id: shirtsCategory.category_id,
      },
      {
        value: "XXL",
        sort_order: 6,
        display_label: "Double Extra Large",
        category_id: shirtsCategory.category_id,
      },
    ],
  });

  // ==================== SIZES FOR JEANS ====================
  await prisma.size.createMany({
    data: [
      {
        value: "W28_L30",
        sort_order: 1,
        display_label: "28 × 30",
        category_id: jeansCategory.category_id,
      },
      {
        value: "W30_L32",
        sort_order: 2,
        display_label: "30 × 32",
        category_id: jeansCategory.category_id,
      },
      {
        value: "W32_L34",
        sort_order: 3,
        display_label: "32 × 34",
        category_id: jeansCategory.category_id,
      },
      {
        value: "W34_L36",
        sort_order: 4,
        display_label: "34 × 36",
        category_id: jeansCategory.category_id,
      },
    ],
  });

  // ==================== SIZES FOR SHOES ====================
  await prisma.size.createMany({
    data: [
      {
        value: "35",
        sort_order: 1,
        display_label: "EU 35",
        category_id: shoesCategory.category_id,
      },
      {
        value: "36",
        sort_order: 2,
        display_label: "EU 36",
        category_id: shoesCategory.category_id,
      },
      {
        value: "37",
        sort_order: 3,
        display_label: "EU 37",
        category_id: shoesCategory.category_id,
      },
      {
        value: "38",
        sort_order: 4,
        display_label: "EU 38",
        category_id: shoesCategory.category_id,
      },
      {
        value: "39",
        sort_order: 5,
        display_label: "EU 39",
        category_id: shoesCategory.category_id,
      },
      {
        value: "40",
        sort_order: 6,
        display_label: "EU 40",
        category_id: shoesCategory.category_id,
      },
      {
        value: "41",
        sort_order: 7,
        display_label: "EU 41",
        category_id: shoesCategory.category_id,
      },
      {
        value: "42",
        sort_order: 8,
        display_label: "EU 42",
        category_id: shoesCategory.category_id,
      },
    ],
  });

  console.log("✅ Sizes created");

  // ==================== PRODUCTS ====================
  // Shirt Product
  const shirtProduct = await prisma.product.create({
    data: {
      name: "Classic Cotton Shirt",
      description: "Premium quality cotton shirt perfect for everyday wear",
      sku: "SHIRT-001",
      price: "49.99",
      discount_percentage: 10,
      gender: "MEN",
      is_new_arrival: true,
      category_id: shirtsCategory.category_id,
      images: {
        create: [
          {
            url: "https://via.placeholder.com/300?text=Shirt+Front",
          },
          {
            url: "https://via.placeholder.com/300?text=Shirt+Back",
          },
        ],
      },
    },
  });

  // Jeans Product
  const jeansProduct = await prisma.product.create({
    data: {
      name: "Blue Denim Jeans",
      description: "Classic blue denim jeans with comfortable fit",
      sku: "JEANS-001",
      price: "79.99",
      discount_percentage: 15,
      gender: "UNISEX",
      is_new_arrival: false,
      category_id: jeansCategory.category_id,
      images: {
        create: [
          {
            url: "https://via.placeholder.com/300?text=Jeans+Front",
          },
        ],
      },
    },
  });

  // Shoe Product
  const shoeProduct = await prisma.product.create({
    data: {
      name: "Running Shoes",
      description: "Comfortable running shoes with great support",
      sku: "SHOE-001",
      price: "129.99",
      discount_percentage: 8,
      gender: "UNISEX",
      is_new_arrival: true,
      category_id: shoesCategory.category_id,
      images: {
        create: [
          {
            url: "https://via.placeholder.com/300?text=Shoes+Side",
          },
          {
            url: "https://via.placeholder.com/300?text=Shoes+Top",
          },
        ],
      },
    },
  });

  console.log("✅ Products created");

  // ==================== PRODUCT VARIANTS ====================
  // Shirt Variants (Colors: White, Blue, Black | Sizes: M, L, XL)
  await prisma.productVariant.createMany({
    data: [
      {
        sku: "SHIRT-001-M-WHITE",
        product_id: shirtProduct.product_id,
        size_id: 3, // M
        color: "White",
        stock: 50,
      },
      {
        sku: "SHIRT-001-M-BLUE",
        product_id: shirtProduct.product_id,
        size_id: 3, // M
        color: "Blue",
        stock: 45,
      },
      {
        sku: "SHIRT-001-M-BLACK",
        product_id: shirtProduct.product_id,
        size_id: 3, // M
        color: "Black",
        stock: 40,
      },
      {
        sku: "SHIRT-001-L-WHITE",
        product_id: shirtProduct.product_id,
        size_id: 4, // L
        color: "White",
        stock: 55,
      },
      {
        sku: "SHIRT-001-L-BLUE",
        product_id: shirtProduct.product_id,
        size_id: 4, // L
        color: "Blue",
        stock: 50,
      },
      {
        sku: "SHIRT-001-XL-BLACK",
        product_id: shirtProduct.product_id,
        size_id: 5, // XL
        color: "Black",
        stock: 35,
      },
    ],
  });

  // Jeans Variants (Colors: Light Blue, Dark Blue, Black | Sizes: W30_L32, W32_L34)
  await prisma.productVariant.createMany({
    data: [
      {
        sku: "JEANS-001-W30L32-LIGHT",
        product_id: jeansProduct.product_id,
        size_id: 7, // W30_L32
        color: "Light Blue",
        stock: 60,
      },
      {
        sku: "JEANS-001-W30L32-DARK",
        product_id: jeansProduct.product_id,
        size_id: 7, // W30_L32
        color: "Dark Blue",
        stock: 55,
      },
      {
        sku: "JEANS-001-W32L34-LIGHT",
        product_id: jeansProduct.product_id,
        size_id: 8, // W32_L34
        color: "Light Blue",
        stock: 50,
      },
      {
        sku: "JEANS-001-W32L34-BLACK",
        product_id: jeansProduct.product_id,
        size_id: 8, // W32_L34
        color: "Black",
        stock: 45,
      },
    ],
  });

  // Shoe Variants (Colors: Black, White, Grey | Sizes: EU 40, EU 41, EU 42)
  await prisma.productVariant.createMany({
    data: [
      {
        sku: "SHOE-001-40-BLACK",
        product_id: shoeProduct.product_id,
        size_id: 12, // EU 40
        color: "Black",
        stock: 80,
      },
      {
        sku: "SHOE-001-40-WHITE",
        product_id: shoeProduct.product_id,
        size_id: 12, // EU 40
        color: "White",
        stock: 75,
      },
      {
        sku: "SHOE-001-41-BLACK",
        product_id: shoeProduct.product_id,
        size_id: 13, // EU 41
        color: "Black",
        stock: 70,
      },
      {
        sku: "SHOE-001-41-GREY",
        product_id: shoeProduct.product_id,
        size_id: 13, // EU 41
        color: "Grey",
        stock: 65,
      },
      {
        sku: "SHOE-001-42-WHITE",
        product_id: shoeProduct.product_id,
        size_id: 14, // EU 42
        color: "White",
        stock: 60,
      },
    ],
  });

  console.log("✅ Product variants created");

  // ==================== CARTS ====================
  const cart1 = await prisma.cart.create({
    data: {
      user_id: user1.user_id,
    },
  });

  const cart2 = await prisma.cart.create({
    data: {
      user_id: user2.user_id,
    },
  });

  console.log("✅ Carts created");

  // ==================== CART ITEMS ====================
  await prisma.cartItem.createMany({
    data: [
      {
        cart_id: cart1.cart_id,
        product_id: shirtProduct.product_id,
        variant_id: 1, // SHIRT-001-M-WHITE
        quantity: 2,
        price_at_time: "49.99",
        discount_at_time: "4.99",
        final_price: "45.00",
        subtotal: "90.00",
      },
      {
        cart_id: cart1.cart_id,
        product_id: shoeProduct.product_id,
        variant_id: 12, // SHOE-001-40-BLACK
        quantity: 1,
        price_at_time: "129.99",
        discount_at_time: "10.40",
        final_price: "119.59",
        subtotal: "119.59",
      },
      {
        cart_id: cart2.cart_id,
        product_id: jeansProduct.product_id,
        variant_id: 7, // JEANS-001-W30L32-LIGHT
        quantity: 1,
        price_at_time: "79.99",
        discount_at_time: "12.00",
        final_price: "67.99",
        subtotal: "67.99",
      },
    ],
  });

  console.log("✅ Cart items created");

  console.log("🎉 Database seeded successfully!");
}

main()
  .catch((e) => {
    console.error("❌ Seeding failed:", e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });