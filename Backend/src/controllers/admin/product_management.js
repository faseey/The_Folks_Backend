const prisma = require("../../config/database");
const cloudinary = require("../../config/cloudinary");

async function addProduct(req, res) {
  console.log("Body:", req.body);
  console.log("Files:", req.files);
  console.log("All keys in req:", Object.keys(req));

  try {
    // Parse variants from string to JSON (required for multipart/form-data)
    let variants;
    try {
      variants = typeof req.body.variants === 'string'
        ? JSON.parse(req.body.variants)
        : req.body.variants;
    } catch (parseError) {
      return res.status(400).json({
        message: "Invalid variants format",
        error: "Variants must be a valid JSON array"
      });
    }

    const {
      name,
      description,
      sku,
      price,
      discount_percentage,
      gender,
      category_id,
      is_new_arrival,
    } = req.body;

    // Validate required fields
    if (!name || !sku || !price || !gender || !category_id) {
      return res.status(400).json({ message: "Missing required fields" });
    }

    // Validate variants
    if (!variants || !Array.isArray(variants) || variants.length === 0) {
      return res.status(400).json({
        message: "At least one product variant is required"
      });
    }

    // Validate each variant has required fields
    for (let i = 0; i < variants.length; i++) {
      const variant = variants[i];
      if (!variant.size_id || !variant.color || variant.stock === undefined) {
        return res.status(400).json({
          message: `Variant at index ${i} is missing required fields (size_id, color, stock)`
        });
      }

      if (parseInt(variant.stock) < 0) {
        return res.status(400).json({
          message: `Variant at index ${i} has invalid stock value`
        });
      }
    }

    // Validate images
    if (!req.files || req.files.length === 0) {
      return res.status(400).json({
        message: "At least one image is required"
      });
    }

    // Start transaction
    const result = await prisma.$transaction(async (tx) => {
      // Step 1: Create product
      const product = await tx.product.create({
        data: {
          name,
          description,
          sku,
          price: parseFloat(price),
          discount_percentage: discount_percentage
            ? parseInt(discount_percentage)
            : null,
          gender,
          is_new_arrival: is_new_arrival === "true" || is_new_arrival === true,
          category_id: parseInt(category_id),
        },
      });

      // Step 2: Upload all images to Cloudinary
      const uploadedImages = [];
      for (const file of req.files) {
        const uploadResult = await new Promise((resolve, reject) => {
          const stream = cloudinary.uploader.upload_stream(
            { folder: "products" },
            (error, result) => {
              if (error) reject(error);
              else resolve(result);
            }
          );
          stream.end(file.buffer);
        });

        uploadedImages.push({
          product_id: product.product_id,
          url: uploadResult.secure_url,
        });
      }

      // Step 3: Save images in DB
      await tx.productImage.createMany({
        data: uploadedImages,
      });

      // Step 4: Create product variants with proper SKU generation
      const variantDataPromises = variants.map(async (variant) => {
        const stock = parseInt(variant.stock);
        
        // Fetch size name for consistent SKU generation
        const sizeData = await tx.size.findUnique({
          where: { size_id: parseInt(variant.size_id) },
        });

        if (!sizeData) {
          throw new Error(`Invalid size_id: ${variant.size_id}`);
        }

        const variantSku = `${sku}-${variant.color.toUpperCase()}-${sizeData.name}`;

        return {
          sku: variantSku,
          product_id: product.product_id,
          size_id: parseInt(variant.size_id),
          color: variant.color,
          stock: stock,
          totalstock: stock,
          reservedStock: 0,
        };
      });

      const variantData = await Promise.all(variantDataPromises);

      const createdVariants = await tx.productVariant.createMany({
        data: variantData,
      });

      return {
        product,
        images: uploadedImages,
        variantsCreated: createdVariants.count,
      };
    }
  ,
          {
        timeout: 30000, // 30 seconds in milliseconds
      });

    return res.status(201).json({
      message: "Product created successfully with variants",
      data: result,
    });

  } catch (error) {
    console.error("Error creating product:", error);

    if (error.code === "P2002") {
      return res.status(409).json({
        message: "Duplicate entry detected",
        error: "SKU or variant combination already exists",
      });
    }

    if (error.code === "P2003") {
      return res.status(400).json({
        message: "Invalid reference",
        error: "Category ID or Size ID does not exist",
      });
    }

    return res.status(500).json({
      message: "Something went wrong",
      error: error.message,
    });
  }
}

async function addVariantsToProduct(req, res) {
  try {
    const { product_id, variants } = req.body;
    console.log(variants, variants);
    
    // Validate product_id
    if (!product_id) {
      return res.status(400).json({ 
        message: "Product ID is required" 
      });
    }

    // Validate variants
    if (!variants || !Array.isArray(variants) || variants.length === 0) {
      return res.status(400).json({ 
        message: "At least one variant is required" 
      });
    }

    // Validate each variant has required fields
    for (let i = 0; i < variants.length; i++) {
      const variant = variants[i];
      if (!variant.size_id || !variant.color || variant.stock === undefined) {
        return res.status(400).json({ 
          message: `Variant at index ${i} is missing required fields (size_id, color, stock)` 
        });
      }
      
      // Validate stock is a positive number
      if (parseInt(variant.stock) < 0) {
        return res.status(400).json({ 
          message: `Variant at index ${i} has invalid stock value` 
        });
      }
    }

    // Start transaction
    const result = await prisma.$transaction(async (tx) => {
      // Step 1: Check if product exists
      const product = await tx.product.findUnique({
        where: { product_id: parseInt(product_id) },
        select: { product_id: true, sku: true, name: true },
      });

      if (!product) {
        throw new Error("PRODUCT_NOT_FOUND");
      }

      // Step 2: Check for duplicate variants (same product_id, size_id, color)
      const existingVariants = await tx.productVariant.findMany({
        where: {
          product_id: parseInt(product_id),
        },
        select: {
          size_id: true,
          color: true,
        },
      });

      // Create a Set of existing variant combinations for quick lookup
      const existingCombinations = new Set(
        existingVariants
          .filter(v => v.color)
          .map(v => `${v.size_id}-${v.color.toLowerCase()}`)
      );

      // Check if any new variant already exists for this product
      const duplicates = [];
      for (const variant of variants) {
        if (!variant.color) {
          throw new Error("MISSING_COLOR");
        }
        
        const combination = `${variant.size_id}-${variant.color.toLowerCase()}`;
        if (existingCombinations.has(combination)) {
          duplicates.push({ 
            size_id: variant.size_id, 
            color: variant.color 
          });
        }
      }

      if (duplicates.length > 0) {
        throw new Error(`DUPLICATE_VARIANTS:${JSON.stringify(duplicates)}`);
      }

      // Step 3: Create new variants with proper SKU generation and GLOBAL SKU check
      const variantDataPromises = variants.map(async (variant) => {
        const stock = parseInt(variant.stock);
        
        // Fetch size name for consistent SKU generation
        const sizeData = await tx.size.findUnique({
          where: { size_id: parseInt(variant.size_id) },
        });

        if (!sizeData) {
          throw new Error(`Invalid size_id: ${variant.size_id}`);
        }

        const variantSku = `${product.sku}-${variant.color.toUpperCase()}-${sizeData.value}`;

        // ✅ NEW: Check if this SKU already exists GLOBALLY in the database
        const existingSku = await tx.productVariant.findUnique({
          where: { sku: variantSku },
          select: { 
            sku: true, 
            product_id: true,
            product: {
              select: { name: true }
            }
          },
        });

        if (existingSku) {
          throw new Error(`SKU_EXISTS:${variantSku}:${existingSku.product.name}`);
        }

        return {
          sku: variantSku,
          product_id: product.product_id,
          size_id: parseInt(variant.size_id),
          color: variant.color,
          stock: stock,
          totalstock: stock,
          reservedStock: 0,
        };
      });

      const variantData = await Promise.all(variantDataPromises);

      const createdVariants = await tx.productVariant.createMany({
        data: variantData,
      });

      // Step 4: Fetch the newly created variants to return complete data
      const newVariants = await tx.productVariant.findMany({
        where: {
          product_id: product.product_id,
          sku: {
            in: variantData.map(v => v.sku)
          }
        },
        include: {
          size_relation: true,
        },
      });

      return {
        product,
        variantsAdded: createdVariants.count,
        variants: newVariants,
      };
    }, {
      timeout: 30000,
    });

    return res.status(201).json({
      message: "Variants added successfully",
      data: result,
    });

  } catch (error) {
    console.error("Error adding variants:", error);

    // Handle custom errors
    if (error.message === "PRODUCT_NOT_FOUND") {
      return res.status(404).json({
        message: "Product not found",
        error: "The specified product does not exist",
      });
    }

    if (error.message === "MISSING_COLOR") {
      return res.status(400).json({
        message: "Variant color is required",
        error: "All variants must have a color value"
      });
    }

    if (error.message.startsWith("DUPLICATE_VARIANTS:")) {
      const duplicates = JSON.parse(error.message.split(":")[1]);
      return res.status(409).json({
        message: "Duplicate variant combinations detected",
        error: "Some variants with the same size and color already exist for this product",
        duplicates,
      });
    }

    if (error.message.startsWith("SKU_EXISTS:")) {
      const parts = error.message.split(":");
      const sku = parts[1];
      const productName = parts[2];
      return res.status(409).json({
        message: "SKU already exists",
        error: `A variant with SKU '${sku}' already exists in product: '${productName}'`,
        sku: sku,
      });
    }

    if (error.message.startsWith("Invalid size_id:")) {
      return res.status(400).json({
        message: "Invalid size ID",
        error: error.message,
      });
    }

    // Handle Prisma errors
    if (error.code === "P2002") {
      return res.status(409).json({
        message: "Duplicate entry detected",
        error: "Variant SKU already exists (this shouldn't happen if validation passed)",
      });
    }

    if (error.code === "P2003") {
      return res.status(400).json({
        message: "Invalid reference",
        error: "Size ID does not exist",
      });
    }

    return res.status(500).json({
      message: "Something went wrong",
      error: error.message,
    });
  }
}

async function updateProduct(req, res) {
  try {
    const { id } = req.params;
    const { name, description, sku } = req.body;
    const productId = parseInt(id);

    const product = await prisma.product.findUnique({
      where: { product_id: productId },
    });

    if (!product) {
      return res.status(404).json({ message: "Product not found" });
    }

    const updateData = {};

    // Always allowed
    if (name !== undefined) updateData.name = name;
    if (description !== undefined) updateData.description = description;

    // SKU change rules
    if (sku !== undefined) {
      const orderExists = await prisma.orderItem.findFirst({
        where: { product_id: productId },
        select: { order_item_id: true },
      });

      if (orderExists) {
        return res.status(400).json({
          message: "SKU cannot be changed after orders exist",
        });
      }
      updateData.sku = sku;
    }

    // Check if there's anything to update
    if (Object.keys(updateData).length === 0) {
      return res.status(400).json({
        message: "No valid fields to update",
      });
    }

    const updatedProduct = await prisma.product.update({
      where: { product_id: productId },
      data: updateData,
    });

    return res.json({
      message: "Product updated successfully",
      product: updatedProduct,
    });
  } catch (error) {
    console.error(error);
    return res.status(500).json({
      message: "Server error",
      error: error.message,
    });
  }
}

async function updateProductVariant(req, res) {
  try {
    const { id } = req.params;
    const { size_id, color, stock } = req.body;
    const variantId = parseInt(id);

    const variant = await prisma.productVariant.findUnique({
      where: { variant_id: variantId },
      include: { product: true },
    });

    if (!variant) {
      return res.status(404).json({ message: "Variant not found" });
    }

    // Check if this variant was ordered
    const orderExists = await prisma.orderItem.findFirst({
      where: { variant_id: variantId },
      select: { order_item_id: true },
    });

    // Identity fields check (must be done before building updateData)
    if ((size_id !== undefined || color !== undefined) && orderExists) {
      return res.status(400).json({
        message: "Variant size/color cannot be changed after orders exist",
      });
    }

    const updateData = {};

    // Stock management logic
    if (stock !== undefined) {
      const newStock = parseInt(stock);
      
      // Validate stock is non-negative
      if (newStock < 0) {
        return res.status(400).json({ 
          message: "Stock cannot be negative" 
        });
      }

      const currentStock = variant.stock;
      const stockDifference = newStock - currentStock;
      
      // If stock increased, increment totalstock by the same amount
      if (stockDifference > 0) {
        updateData.totalstock = variant.totalstock + stockDifference;
      }
      // If stock decreased or stayed same, totalstock doesn't change
      
      updateData.stock = newStock;
    }

    // Identity fields
    if (size_id !== undefined) {
      updateData.size_id = parseInt(size_id);
    }
    if (color !== undefined) {
      updateData.color = color;
    }

    // Regenerate SKU only if identity changes
    if (size_id !== undefined || color !== undefined) {
      const finalSizeId = size_id ?? variant.size_id;
      const finalColor = color ?? variant.color;
      
      // Fetch the size name for SKU generation
      const sizeData = await prisma.size.findUnique({
        where: { size_id: finalSizeId },
      });

      if (!sizeData) {
        return res.status(400).json({ message: "Invalid size_id" });
      }

      updateData.sku = `${variant.product.sku}-${finalColor.toUpperCase()}-${sizeData.value}`;
    }

    // Check if there's anything to update
    if (Object.keys(updateData).length === 0) {
      return res.status(400).json({
        message: "No valid fields to update",
      });
    }

    const updatedVariant = await prisma.productVariant.update({
      where: { variant_id: variantId },
      data: updateData,
    });

    return res.json({
      message: "Variant updated successfully",
      variant: updatedVariant,
    });
  } catch (error) {
    console.error(error);
    return res.status(500).json({
      message: "Server error",
      error: error.message,
    });
  }
}

async function deleteProduct(req, res) {
  try {
    const { id } = req.params;

    // Check if product exists
    const product = await prisma.product.findUnique({
      where: { product_id: parseInt(id) },
      include: {
        productVariants: true,
      },
    });

    if (!product) {
      return res.status(404).json({ 
        message: "Product not found" 
      });
    }

    // Check if product has variants
    if (product.productVariants && product.productVariants.length > 0) {
      return res.status(400).json({
        message: "Cannot delete product",
        error: "Product has variants. Please delete all variants first.",
        variantCount: product.productVariants.length,
      });
    }

    // Delete the product (images will be cascade deleted)
    await prisma.product.delete({
      where: { product_id: parseInt(id) },
    });

    return res.json({ 
      message: "Product deleted successfully" 
    });

  } catch (error) {
    console.error("Error deleting product:", error);

    if (error.code === "P2003") {
      return res.status(400).json({
        message: "Cannot delete product",
        error: "Product is referenced by other records",
      });
    }

    return res.status(500).json({
      message: "Server error",
      error: error.message,
    });
  }
}

async function deleteProductVariant(req, res) {
  try {
    const { variant_id } = req.params;

    // Check if variant exists
    const variant = await prisma.productVariant.findUnique({
      where: { variant_id: parseInt(variant_id) },
      include: {
        cartItems: true,
        stockresitems: true,
      },
    });

    if (!variant) {
      return res.status(404).json({ 
        message: "Variant not found" 
      });
    }

    // Check if variant has cart items
    if (variant.cartItems && variant.cartItems.length > 0) {
      return res.status(400).json({
        message: "Cannot delete variant",
        error: "Variant is in customer carts",
        cartItemsCount: variant.cartItems.length,
      });
    }

    // Check if variant has stock reservations
    if (variant.stockresitems && variant.stockresitems.length > 0) {
      return res.status(400).json({
        message: "Cannot delete variant",
        error: "Variant has pending stock reservations",
        reservationsCount: variant.stockresitems.length,
      });
    }

    // Delete the variant
    await prisma.productVariant.delete({
      where: { variant_id: parseInt(variant_id) },
    });

    return res.json({ 
      message: "Variant deleted successfully" 
    });

  } catch (error) {
    console.error("Error deleting variant:", error);

    if (error.code === "P2003") {
      return res.status(400).json({
        message: "Cannot delete variant",
        error: "Variant is referenced by other records",
      });
    }

    return res.status(500).json({
      message: "Server error",
      error: error.message,
    });
  }
}
async function getProducts(req, res) {
  try {
    const { category, gender, page = 1, limit = 50 } = req.query;

    // Build the where clause dynamically
    const where = {};

    // Add gender filter if provided
    if (gender) {
      // Validate gender value
      const validGenders = ['MEN', 'WOMEN',];
      if (!validGenders.includes(gender.toLowerCase())) {
        return res.status(400).json({
          message: "Invalid gender value",
          error: "Gender must be one of: male, female, unisex"
        });
      }
      where.gender = gender.toLowerCase();
    }

    // Add category filter if provided
    if (category) {
      // Find the category by name
      const categoryData = await prisma.category.findUnique({
        where: { name: category },
      });

      if (!categoryData) {
        return res.status(404).json({ 
          message: "Category not found",
          error: `No category found with name: ${category}`
        });
      }

      where.category_id = categoryData.category_id;
    }

    // Calculate pagination
    const pageNumber = parseInt(page);
    const limitNumber = parseInt(limit);
    const skip = (pageNumber - 1) * limitNumber;

    // Fetch products with pagination
    const [products, totalCount] = await Promise.all([
      prisma.product.findMany({
        where,
        include: {
          images: true,
          category: true,
          productVariants: {
            include: {
              size_relation: true,
            },
          },
        },
        skip,
        take: limitNumber,
        orderBy: {
          created_at: 'desc', // or whatever field you want to sort by
        },
      }),
      prisma.product.count({ where }),
    ]);

    // Calculate pagination metadata
    const totalPages = Math.ceil(totalCount / limitNumber);
    const hasNextPage = pageNumber < totalPages;
    const hasPrevPage = pageNumber > 1;

    return res.json({
      message: "Products retrieved successfully",
      filters: {
        category: category || null,
        gender: gender || null,
      },
      pagination: {
        currentPage: pageNumber,
        totalPages,
        totalProducts: totalCount,
        productsPerPage: limitNumber,
        hasNextPage,
        hasPrevPage,
      },
      products,
    });

  } catch (error) {
    console.error("Error fetching products:", error);
    return res.status(500).json({
      message: "Server error",
      error: error.message,
    });
  }
}
module.exports = {
  addProduct,
  addVariantsToProduct,
  updateProduct,
  updateProductVariant,
  deleteProduct,
  deleteProductVariant,
  getProducts
};