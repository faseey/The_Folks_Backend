const prisma = require("../config/database");
const cloudinary = require("../config/cloudinary");
const multer = require("multer");
const path = require("path");


const storage = multer.diskStorage({
  destination: function (req, file, cb) {
    cb(null, path.resolve(`./public/uploads`));
  },
  filename: function (req, file, cb) {
    const fileName = `${Date.now()}-${file.originalname}`;
    cb(null, fileName);
  },
});

async function addProduct(req, res) {
  try {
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

    // Step 1: Create product entry
    const product = await prisma.product.create({
      data: {
        name,
        description,
        sku,
        price: parseFloat(price),
        discount_percentage: discount_percentage
          ? parseInt(discount_percentage)
          : null,
        gender,
        is_new_arrival: is_new_arrival === "true",
        category_id: parseInt(category_id),
      },
    });

    // Step 2: Validate images
    if (!req.files || req.files.length === 0) {
      return res
        .status(400)
        .json({ message: "At least one image is required" });
    }

    const uploadedImages = [];
        console.log("in step 2");
    // Upload each file to Cloudinary
    for (const file of req.files) {
      const uploadResult = await new Promise((resolve, reject) => {
        const stream = cloudinary.uploader.upload_stream(
          { folder: "products" },
          (error, result) => {
            if (error) reject(error);
            else resolve(result);
          }
        );
        stream.end(file.buffer); // Send the buffer
      });

      uploadedImages.push({
        product_id: product.product_id,
        url: uploadResult.secure_url,
      });
    }

    console.log("in step 3");
    // Step 3: Save image URLs in DB
    await prisma.productImage.createMany({
      data: uploadedImages,
    });

    return res.status(201).json({
      message: "Product created successfully",
      product,
      images: uploadedImages,
    });
  } catch (error) {
    console.error(error);

    return res.status(500).json({
      message: "Something went wrong",
      error: error.message,
    });
  }
}


// Get all Products
async function getAllProducts(req, res) {

  try {
    const products = await prisma.product.findMany({
      include: { images: true, category: true },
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
    console.log(sku);
    const product = await prisma.product.findUnique({
      where: { sku: sku },
      include: { images: true, category: true, productVariants: true },
    });
    if (!product) return res.status(404).json({ error: "Product not found" });
    res.json(product);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "Server error" });
  }
}

// Update Product
async function updateProduct(req, res) {
  try {
    const { id } = req.params;
    const data = req.body;

    const updatedProduct = await prisma.product.update({
      where: { product_id: parseInt(id) },
      data,
    });

    res.json(updatedProduct);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "Server error" });
  }
}

// Delete Product
async function deleteProduct(req, res) {
  try {
    const { id } = req.params;

    await prisma.product.delete({
      where: { product_id: parseInt(id) },
    });

    res.json({ message: "Product deleted successfully" });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "Server error" });
  }
}
// Example: fetch by gender
async function getProductsByGender(req, res) {
  const { gender } = req.params;
  const products = await prisma.product.findMany({
    where: { gender },
    include: { images: true, category: true },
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

module.exports = {
  getAllProducts,
  getProductById,
  updateProduct,
  deleteProduct,
  getProductsByGender,
  getProductsByCategory,
  addProduct,
};
