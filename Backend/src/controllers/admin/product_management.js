const prisma = require("../../config/database");
const cloudinary = require("../../config/cloudinary");


async function addProduct(req, res) {
  console.log("Body:", req.body);
console.log("File:", req.file);
console.log("Files:", req.files);
console.log("All keys in req:", Object.keys(req));
  console.log("Creating product", req.body);
  console.log("File received:", req.file); // Changed from req.files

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
      
      // Validate stock is a positive number
      if (parseInt(variant.stock) < 0) {
        return res.status(400).json({ 
          message: `Variant at index ${i} has invalid stock value` 
        });
      }
    }

    // Validate image (single file)
    if (!req.file) {
      return res.status(400).json({ 
        message: "At least one image is required" 
      });
    }

    // Start transaction
    const result = await prisma.$transaction(async (tx) => {
      // Step 1: Create product entry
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

      // Step 2: Upload single image to Cloudinary
      const uploadResult = await new Promise((resolve, reject) => {
        const stream = cloudinary.uploader.upload_stream(
          { folder: "products" },
          (error, result) => {
            if (error) reject(error);
            else resolve(result);
          }
        );
        stream.end(req.file.buffer); // Use req.file instead of req.files
      });

      const uploadedImages = [{
        product_id: product.product_id,
        url: uploadResult.secure_url,
      }];

      // Step 3: Save image URL in DB
      await tx.productImage.createMany({
        data: uploadedImages,
      });

      // Step 4: Create product variants
      const variantData = variants.map((variant) => {
        const stock = parseInt(variant.stock);
        
        // Generate variant SKU: {productSKU}-{color}-{sizeId}
        const variantSku = `${sku}-${variant.color.toUpperCase()}-${variant.size_id}`;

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

      const createdVariants = await tx.productVariant.createMany({
        data: variantData,
      });

      // Return the complete data
      return {
        product,
        images: uploadedImages,
        variantsCreated: createdVariants.count,
      };
    });

    return res.status(201).json({
      message: "Product created successfully with variants",
      data: result,
    });

  } catch (error) {
    console.error("Error creating product:", error);

    // Handle specific Prisma errors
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
    const { product_id } = req.params; // or req.body
    const { variants } = req.body;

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
        existingVariants.map(v => `${v.size_id}-${v.color.toLowerCase()}`)
      );

      // Check if any new variant already exists
      const duplicates = [];
      for (const variant of variants) {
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

      // Step 3: Create new variants
      const variantData = variants.map((variant) => {
        const stock = parseInt(variant.stock);
        
        // Generate variant SKU: {productSKU}-{color}-{sizeId}
        const variantSku = `${product.sku}-${variant.color.toUpperCase()}-${variant.size_id}`;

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

    if (error.message.startsWith("DUPLICATE_VARIANTS:")) {
      const duplicates = JSON.parse(error.message.split(":")[1]);
      return res.status(409).json({
        message: "Duplicate variant combinations detected",
        error: "Some variants with the same size and color already exist",
        duplicates,
      });
    }

    // Handle Prisma errors
    if (error.code === "P2002") {
      return res.status(409).json({
        message: "Duplicate entry detected",
        error: "Variant SKU already exists",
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

// Update Product
async function updateProduct(req, res) {
  try {
    const { id } = req.params;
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

    // Check if product exists
    const existingProduct = await prisma.product.findUnique({
      where: { product_id: parseInt(id) },
    });

    if (!existingProduct) {
      return res.status(404).json({ 
        message: "Product not found" 
      });
    }

    // Build update data object (only include provided fields)
    const updateData = {};
    if (name !== undefined) updateData.name = name;
    if (description !== undefined) updateData.description = description;
    if (sku !== undefined) updateData.sku = sku;
    if (price !== undefined) updateData.price = parseFloat(price);
    if (discount_percentage !== undefined) {
      updateData.discount_percentage = discount_percentage ? parseInt(discount_percentage) : null;
    }
    if (gender !== undefined) updateData.gender = gender;
    if (category_id !== undefined) updateData.category_id = parseInt(category_id);
    if (is_new_arrival !== undefined) {
      updateData.is_new_arrival = is_new_arrival === "true" || is_new_arrival === true;
    }

    const updatedProduct = await prisma.product.update({
      where: { product_id: parseInt(id) },
      data: updateData,
      include: {
        category: true,
        images: true,
        productVariants: {
          include: {
            size_relation: true,
          },
        },
      },
    });

    return res.json({
      message: "Product updated successfully",
      product: updatedProduct,
    });

  } catch (error) {
    console.error("Error updating product:", error);

    if (error.code === "P2002") {
      return res.status(409).json({
        message: "Duplicate entry",
        error: "SKU already exists",
      });
    }

    if (error.code === "P2003") {
      return res.status(400).json({
        message: "Invalid reference",
        error: "Category ID does not exist",
      });
    }

    return res.status(500).json({
      message: "Server error",
      error: error.message,
    });
  }
}

// Delete Product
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

// ==================== VARIANT CONTROLLERS ====================

// Update Product Variant
async function updateProductVariant(req, res) {
  try {
    const { variant_id } = req.params;
    const { size_id, color, stock } = req.body;

    // Check if variant exists
    const existingVariant = await prisma.productVariant.findUnique({
      where: { variant_id: parseInt(variant_id) },
      include: {
        product: true,
      },
    });

    if (!existingVariant) {
      return res.status(404).json({ 
        message: "Variant not found" 
      });
    }

    // Build update data
    const updateData = {};
    
    if (size_id !== undefined) {
      updateData.size_id = parseInt(size_id);
    }
    
    if (color !== undefined) {
      updateData.color = color;
    }
    
    if (stock !== undefined) {
      const newStock = parseInt(stock);
      if (newStock < 0) {
        return res.status(400).json({
          message: "Invalid stock value",
          error: "Stock cannot be negative",
        });
      }
      
      // Calculate the difference to adjust totalstock
      const stockDifference = newStock - existingVariant.stock;
      
      updateData.stock = newStock;
      updateData.totalstock = existingVariant.totalstock + stockDifference;
    }

    // If size_id or color changed, regenerate SKU
    if (size_id !== undefined || color !== undefined) {
      const newSizeId = size_id !== undefined ? parseInt(size_id) : existingVariant.size_id;
      const newColor = color !== undefined ? color : existingVariant.color;
      
      updateData.sku = `${existingVariant.product.sku}-${newColor.toUpperCase()}-${newSizeId}`;
    }

    const updatedVariant = await prisma.productVariant.update({
      where: { variant_id: parseInt(variant_id) },
      data: updateData,
      include: {
        product: true,
        size_relation: true,
      },
    });

    return res.json({
      message: "Variant updated successfully",
      variant: updatedVariant,
    });

  } catch (error) {
    console.error("Error updating variant:", error);

    if (error.code === "P2002") {
      return res.status(409).json({
        message: "Duplicate entry",
        error: "Variant with this combination already exists",
      });
    }

    if (error.code === "P2003") {
      return res.status(400).json({
        message: "Invalid reference",
        error: "Size ID does not exist",
      });
    }

    return res.status(500).json({
      message: "Server error",
      error: error.message,
    });
  }
}

// Delete Product Variant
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

// Get All Variants for a Product
async function getProductVariants(req, res) {
  try {
    const { product_id } = req.params;

    // Check if product exists
    const product = await prisma.product.findUnique({
      where: { product_id: parseInt(product_id) },
    });

    if (!product) {
      return res.status(404).json({ 
        message: "Product not found" 
      });
    }

    const variants = await prisma.productVariant.findMany({
      where: { product_id: parseInt(product_id) },
      include: {
        size_relation: true,
      },
      orderBy: [
        { color: 'asc' },
        { size_id: 'asc' },
      ],
    });

    return res.json({
      message: "Variants retrieved successfully",
      productId: parseInt(product_id),
      count: variants.length,
      variants,
    });

  } catch (error) {
    console.error("Error fetching variants:", error);
    return res.status(500).json({
      message: "Server error",
      error: error.message,
    });
  }
}
// Example: fetch by gender
async function getProductsByGender(req, res) {
  const { gender } = req.params;
  const products = await prisma.product.findMany({
    where: { gender },
    include: { images: true },
  });
  res.json(products);
}

async function getProductsByCategory(req, res) {
  try {
    const { name, gender } = req.params;

    // Find the category by name
    const category = await prisma.category.findUnique({
      where: { name: name }, // no parseInt needed
    });

    if (!category) {
      return res.status(404).json({ error: "Category not found" });
    }

    // Fetch all products in that category
    const products = await prisma.product.findMany({
      where: { category_id: category.category_id, gender: gender },
      include: {
        images: true,
        productVariants: false,
        category: false,
      },
    });

    res.json(products);
  } catch (error) {
    console.error(error);
    res.status(500).json({ error: "Something went wrong" });
  }
}
//pagination must be used
async function getAllProducts(req, res) {

  try {
    const products = await prisma.product.findMany({
      include: { images: true},
    });
    res.json(products);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "Server error" });
  }
}

// Get single Product
async function getProductById(req, res) {
  try {
    const { sku } = req.params;
    const product = await prisma.product.findUnique({
      where: { sku: sku },
      include: { images: true, category: true, productVariants: {
        include:{
          size_relation:true
        }
      } },
    });
    if (!product) return res.status(404).json({ error: "Product not found" });
    res.json(product);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "Server error" });
  }
}

module.exports = {
addProduct,
  updateProductVariant,
  deleteProductVariant,
  getAllProducts,
  getProductById,
  updateProduct,
  deleteProduct,
  getProductsByGender,
  getProductsByCategory,
  addVariantsToProduct
};
