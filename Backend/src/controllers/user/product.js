const prisma = require("../../config/database");

// Get all Products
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

module.exports = {
  getAllProducts,
  getProductById,
  getProductsByGender,
  getProductsByCategory,
};
